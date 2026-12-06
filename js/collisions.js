/**
 * Azimuth Needle Inclinometer - Phase 9 (Part 1): Collision Detection
 * Detects cargo/load hull collisions against the existing left and right
 * route boundaries using both hull vertices and hull-edge intersections.
 */

// Vessel hull dimensions in virtual world units (matching drawLoad in js/load.js)
const VESSEL_BOW_LENGTH = 15;
const VESSEL_STERN_LENGTH = 14;
const VESSEL_HALF_BEAM = 7.5;
const BOUNDARY_CONTACT_TOLERANCE = 2.0;
const LOCAL_SEARCH_WINDOW = 28; // Centerline samples checked around current progress

// Reusable collision state
const collisionState = {
  isColliding: false,
  collidedSide: "none", // "left" | "right" | "none"
  contactPoint: null, // { x, y } on boundary when colliding
  minClearance: 14.5,
  collisionCount: 0,
  wasColliding: false,
};

/**
 * Resets collision state to clear defaults.
 */
function initCollisions() {
  collisionState.isColliding = false;
  collisionState.collidedSide = "none";
  collisionState.contactPoint = null;
  collisionState.minClearance = 14.5;
  collisionState.collisionCount = 0;
  collisionState.wasColliding = false;
}

/**
 * Computes squared distance and closest point from point P(px, py) to segment AB.
 *
 * @returns {{distSq: number, x: number, y: number}}
 */
function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;

  let t = 0;
  if (lenSq > 0.000001) {
    t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }

  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;

  return {
    distSq: dx * dx + dy * dy,
    x: cx,
    y: cy,
  };
}

/**
 * Tests whether line segment AB intersects line segment CD and returns the
 * intersection point when they cross.
 *
 * @returns {{intersects: boolean, x: number, y: number}}
 */
function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;

  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 0.000001) {
    return { intersects: false, x: 0, y: 0 };
  }

  const qpx = cx - ax;
  const qpy = cy - ay;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      intersects: true,
      x: ax + t * rX,
      y: ay + t * rY,
    };
  }

  return { intersects: false, x: 0, y: 0 };
}

/**
 * Computes the ordered world-space hull footprint polygon of the cargo vessel,
 * accounting for position, tangent rotation, and lateral tipping drift.
 *
 * @param {Object} load - Current loadState.
 * @param {number} [lateralOffset=0] - Lateral shift perpendicular to heading.
 * @returns {Array<{x: number, y: number}>} Ordered hull perimeter vertices.
 */
function getVesselFootprintPoints(load, lateralOffset = 0) {
  const safeOffset = Number.isFinite(lateralOffset) ? lateralOffset : 0;
  const cos = Math.cos(load.rotation);
  const sin = Math.sin(load.rotation);
  // Left normal relative to travel direction: (-sin, cos)
  const nx = -sin;
  const ny = cos;

  const centerX = load.x + nx * safeOffset;
  const centerY = load.y + ny * safeOffset;

  // Ordered clockwise around the vessel hull so consecutive pairs form hull edges
  const localPoints = [
    { lx: VESSEL_BOW_LENGTH, ly: 0 }, // Bow tip
    { lx: 7, ly: VESSEL_HALF_BEAM }, // Bow port
    { lx: -VESSEL_STERN_LENGTH, ly: VESSEL_HALF_BEAM * 0.65 }, // Stern port
    { lx: -VESSEL_STERN_LENGTH, ly: -VESSEL_HALF_BEAM * 0.65 }, // Stern starboard
    { lx: 7, ly: -VESSEL_HALF_BEAM }, // Bow starboard
  ];

  const worldPoints = [];
  for (let i = 0; i < localPoints.length; i++) {
    const lp = localPoints[i];
    worldPoints.push({
      x: centerX + lp.lx * cos - lp.ly * sin,
      y: centerY + lp.lx * sin + lp.ly * cos,
    });
  }
  return worldPoints;
}

/**
 * Validates that route geometry contains usable centerline and boundary arrays.
 *
 * @param {Object} route - Route geometry object.
 * @returns {boolean} True when route geometry is valid for collision checks.
 */
function isValidRouteGeometry(route) {
  return Boolean(
    route &&
      Array.isArray(route.centerline) &&
      Array.isArray(route.leftBoundary) &&
      Array.isArray(route.rightBoundary) &&
      route.centerline.length >= 2 &&
      route.leftBoundary.length === route.centerline.length &&
      route.rightBoundary.length === route.centerline.length &&
      Number.isFinite(route.halfWidth) &&
      route.halfWidth > 0
  );
}

/**
 * Checks the cargo vessel's oriented hull vertices and hull edges against a
 * local window of the left and right route boundary polylines.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {Object} load - Current loadState.
 * @param {number} [lateralOffset=0] - Lateral tipping drift in world units.
 */
function checkRouteBoundaryCollision(route, load, lateralOffset = 0) {
  if (
    !isValidRouteGeometry(route) ||
    !load ||
    !Number.isFinite(load.x) ||
    !Number.isFinite(load.y) ||
    !Number.isFinite(load.rotation)
  ) {
    collisionState.isColliding = false;
    collisionState.collidedSide = "none";
    collisionState.contactPoint = null;
    return;
  }

  const safeOffset = Number.isFinite(lateralOffset) ? lateralOffset : 0;
  const safeProgress = Number.isFinite(load.progress)
    ? Math.max(0, Math.min(1, load.progress))
    : 0;

  let activeRoute = route;
  let activeProgress = safeProgress;
  const br = route.branchRoute;
  if (
    br &&
    safeProgress > br.startProgress &&
    safeProgress < br.endProgress
  ) {
    const span = Math.max(0.0001, br.endProgress - br.startProgress);
    if (
      load.branchChoice === "center" &&
      isValidRouteGeometry(route.centerBranch)
    ) {
      activeRoute = route.centerBranch;
      activeProgress = Math.max(0, Math.min(1, (safeProgress - br.startProgress) / span));
    } else if (
      load.branchChoice === "starboard" &&
      isValidRouteGeometry(route.starboardBranch)
    ) {
      activeRoute = route.starboardBranch;
      activeProgress = Math.max(0, Math.min(1, (safeProgress - br.startProgress) / span));
    }
  }

  const totalPts = activeRoute.centerline.length;
  const approxIdx = Math.round(activeProgress * (totalPts - 1));
  const startIdx = Math.max(0, approxIdx - LOCAL_SEARCH_WINDOW);
  const endIdx = Math.min(totalPts - 2, approxIdx + LOCAL_SEARCH_WINDOW);

  const footprint = getVesselFootprintPoints(load, safeOffset);

  let minLeftDistSq = Infinity;
  let minRightDistSq = Infinity;
  let bestLeftPt = null;
  let bestRightPt = null;
  let leftEdgeHitPt = null;
  let rightEdgeHitPt = null;

  // 1. Check hull vertices against local boundary segments
  for (let p = 0; p < footprint.length; p++) {
    const fp = footprint[p];

    for (let i = startIdx; i <= endIdx; i++) {
      const la = activeRoute.leftBoundary[i];
      const lb = activeRoute.leftBoundary[i + 1];
      const leftHit = closestPointOnSegment(fp.x, fp.y, la.x, la.y, lb.x, lb.y);
      if (leftHit.distSq < minLeftDistSq) {
        minLeftDistSq = leftHit.distSq;
        bestLeftPt = { x: leftHit.x, y: leftHit.y };
      }

      const ra = activeRoute.rightBoundary[i];
      const rb = activeRoute.rightBoundary[i + 1];
      const rightHit = closestPointOnSegment(fp.x, fp.y, ra.x, ra.y, rb.x, rb.y);
      if (rightHit.distSq < minRightDistSq) {
        minRightDistSq = rightHit.distSq;
        bestRightPt = { x: rightHit.x, y: rightHit.y };
      }
    }
  }

  // 2. Check hull edges for direct intersection with local boundary segments
  for (let e = 0; e < footprint.length; e++) {
    const h1 = footprint[e];
    const h2 = footprint[(e + 1) % footprint.length];

    for (let i = startIdx; i <= endIdx; i++) {
      if (!leftEdgeHitPt) {
        const la = activeRoute.leftBoundary[i];
        const lb = activeRoute.leftBoundary[i + 1];
        const hitL = segmentsIntersect(h1.x, h1.y, h2.x, h2.y, la.x, la.y, lb.x, lb.y);
        if (hitL.intersects) {
          leftEdgeHitPt = { x: hitL.x, y: hitL.y };
        }
      }

      if (!rightEdgeHitPt) {
        const ra = activeRoute.rightBoundary[i];
        const rb = activeRoute.rightBoundary[i + 1];
        const hitR = segmentsIntersect(h1.x, h1.y, h2.x, h2.y, ra.x, ra.y, rb.x, rb.y);
        if (hitR.intersects) {
          rightEdgeHitPt = { x: hitR.x, y: hitR.y };
        }
      }
    }
  }

  const minLeftDist = Math.sqrt(minLeftDistSq);
  const minRightDist = Math.sqrt(minRightDistSq);
  const minClearance = Math.min(minLeftDist, minRightDist);

  // Also check if lateral drift pushed the hull center beyond the safe channel
  const centerCrossed =
    Math.abs(safeOffset) + VESSEL_HALF_BEAM >=
    route.halfWidth - BOUNDARY_CONTACT_TOLERANCE;

  const leftContact = Boolean(leftEdgeHitPt) || minLeftDist <= BOUNDARY_CONTACT_TOLERANCE;
  const rightContact = Boolean(rightEdgeHitPt) || minRightDist <= BOUNDARY_CONTACT_TOLERANCE;
  const isColliding = leftContact || rightContact || centerCrossed;

  collisionState.minClearance = minClearance;
  collisionState.isColliding = isColliding;

  if (isColliding) {
    if (leftContact && (!rightContact || minLeftDist <= minRightDist)) {
      collisionState.collidedSide = "left";
      collisionState.contactPoint = leftEdgeHitPt || bestLeftPt;
    } else {
      collisionState.collidedSide = "right";
      collisionState.contactPoint = rightEdgeHitPt || bestRightPt;
    }

    if (!collisionState.wasColliding) {
      collisionState.collisionCount += 1;
    }
  } else {
    collisionState.collidedSide = "none";
    collisionState.contactPoint = null;
  }

  collisionState.wasColliding = isColliding;
}

/**
 * Draws the boundary collision contact pulse on the Route Screen (in safe-area space).
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawCollisionMarkers(ctx, time) {
  if (!collisionState.isColliding || !collisionState.contactPoint) {
    return;
  }

  const pt = collisionState.contactPoint;
  const pulse = 0.5 + 0.5 * Math.sin(time * 10);

  ctx.save();
  const glow = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, 18 + pulse * 6);
  glow.addColorStop(0, "rgba(248, 113, 113, 0.75)");
  glow.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#f87171";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 6 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#fef2f2";
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
