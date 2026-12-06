/**
 * Azimuth Needle Inclinometer - Phase 8: Load Movement & Path Following
 * Implements the nautical cargo/load object, smooth spline-based path following
 * along ROUTE_GEOMETRY, acceleration/deceleration physics, and movement HUD feedback.
 */

const LOAD_MAX_SPEED = 115; // Maximum speed in virtual units per second
const LOAD_ACCELERATION = 240; // Acceleration rate in units/sec^2
const LOAD_DECELERATION = 300; // Deceleration rate when movement keys are released
const LANE_SWITCH_SPEED = 75; // Smooth lateral lane transition speed (units/sec)

// Reusable load state
const loadState = {
  x: 0,
  y: 0,
  distance: 0,
  progress: 0,
  speed: 0,
  direction: 1, // 1 = forward, -1 = backward
  rotation: 0, // Tangent heading in radians
  laneChoice: 0, // -1 = Port (Q), +1 = Starboard (E), 0 = Center
  laneOffset: 0, // Current smoothed lateral lane offset
  targetLaneOffset: 0,
  branchChoice: "port", // "port" (Q) | "center" (C) | "starboard" (E)
  branchLocked: false, // True while cargo is committed inside a branch
  laneBranchFlashTimer: 0, // Brief highlight timer when Q/C/E changes lane/branch
  status: "STOPPED", // "MOVING" | "STOPPED"
  activeInput: 0, // 1 = W held, -1 = S held, 0 = none
};

/**
 * Returns true if the active level has a branching route and the cargo is
 * currently inside the forked section (where branch switching is locked).
 *
 * @param {number} progress - Normalized route progress in [0, 1].
 * @returns {boolean}
 */
function isCargoInsideBranch(progress) {
  if (
    typeof currentLevelConfig === "undefined" ||
    !currentLevelConfig.branchRoute
  ) {
    return false;
  }
  const br =
    typeof ROUTE_GEOMETRY !== "undefined" && ROUTE_GEOMETRY.branchRoute
      ? ROUTE_GEOMETRY.branchRoute
      : currentLevelConfig.branchRoute;
  return progress > br.startProgress + 0.012 && progress < br.endProgress - 0.012;
}

/**
 * Sets the desired branch ("port", "center", or "starboard") for branching-route
 * levels when the cargo is outside the committed fork section.
 *
 * @param {number|string} side - -1/"port", 0/"center", or +1/"starboard".
 */
function setBranchChoice(side) {
  if (
    typeof currentLevelConfig === "undefined" ||
    !currentLevelConfig.branchRoute
  ) {
    return;
  }
  if (isCargoInsideBranch(loadState.progress)) {
    return;
  }
  if (side === "center" || side === 0) {
    if (Array.isArray(currentLevelConfig.branchRoute.centerControlPoints)) {
      loadState.branchChoice = "center";
      loadState.laneBranchFlashTimer = 0.55;
      if (typeof playAudioSfx === "function") {
        playAudioSfx("branch");
      }
    }
    return;
  }
  loadState.branchChoice = side === "port" || side < 0 ? "port" : "starboard";
  loadState.laneBranchFlashTimer = 0.55;
  if (typeof playAudioSfx === "function") {
    playAudioSfx("branch");
  }
}

/**
 * Sets the desired split-lane choice (-1 Port, +1 Starboard) for split-lane levels.
 *
 * @param {number} side - -1 for Port (Q) or +1 for Starboard (E).
 */
function setLaneChoice(side) {
  if (
    typeof currentLevelConfig === "undefined" ||
    !currentLevelConfig.splitLane
  ) {
    return;
  }
  loadState.laneChoice = side < 0 ? -1 : 1;
  loadState.laneBranchFlashTimer = 0.55;
  if (typeof playAudioSfx === "function") {
    playAudioSfx("branch");
  }
}

/**
 * Samples position and unit tangent along the route centerline at a given
 * arc-length distance using linear interpolation between dense centerline points.
 *
 * @param {Object} route - Precomputed route geometry (ROUTE_GEOMETRY).
 * @param {number} targetDistance - Distance along the route from START.
 * @returns {{x: number, y: number, tx: number, ty: number, distance: number}}
 */
function sampleRouteAtDistance(route, targetDistance) {
  const pts = route.centerline;
  if (!pts || pts.length === 0) {
    return { x: 0, y: 0, tx: 1, ty: 0, distance: 0 };
  }

  const clampedDist = Math.max(0, Math.min(route.totalLength, targetDistance));

  if (clampedDist <= 0) {
    const p = pts[0];
    return { x: p.x, y: p.y, tx: p.tx, ty: p.ty, distance: 0 };
  }

  if (clampedDist >= route.totalLength) {
    const p = pts[pts.length - 1];
    return { x: p.x, y: p.y, tx: p.tx, ty: p.ty, distance: route.totalLength };
  }

  // Locate segment containing clampedDist
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (clampedDist >= a.distance && clampedDist <= b.distance) {
      const span = b.distance - a.distance;
      const t = span > 0 ? (clampedDist - a.distance) / span : 0;

      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const rawTx = a.tx + (b.tx - a.tx) * t;
      const rawTy = a.ty + (b.ty - a.ty) * t;
      const len = Math.hypot(rawTx, rawTy) || 1;

      return {
        x,
        y,
        tx: rawTx / len,
        ty: rawTy / len,
        distance: clampedDist,
      };
    }
  }

  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, tx: last.tx, ty: last.ty, distance: route.totalLength };
}

/**
 * Samples position and unit tangent at normalized progress [0, 1], routing
 * onto the Starboard branch geometry when selected inside a forked section.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {number} progress - Normalized route progress in [0, 1].
 * @param {string} [branchChoice="port"] - "port" or "starboard".
 * @returns {{x: number, y: number, tx: number, ty: number, distance: number}}
 */
function sampleRouteForBranch(route, progress, branchChoice = "port") {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const br = route && route.branchRoute ? route.branchRoute : null;
  if (
    br &&
    clampedProgress > br.startProgress &&
    clampedProgress < br.endProgress
  ) {
    const span = Math.max(0.0001, br.endProgress - br.startProgress);
    const localProgress = (clampedProgress - br.startProgress) / span;
    if (
      branchChoice === "center" &&
      route.centerBranch &&
      route.centerBranch.totalLength > 0
    ) {
      return sampleRouteAtDistance(
        route.centerBranch,
        localProgress * route.centerBranch.totalLength
      );
    }
    if (
      branchChoice === "starboard" &&
      route.starboardBranch &&
      route.starboardBranch.totalLength > 0
    ) {
      return sampleRouteAtDistance(
        route.starboardBranch,
        localProgress * route.starboardBranch.totalLength
      );
    }
  }
  return sampleRouteAtDistance(route, clampedProgress * route.totalLength);
}

/**
 * Initializes the cargo load at the START point of the route geometry.
 *
 * @param {Object} route - Precomputed route geometry.
 */
function initLoad(route) {
  if (!route || !route.startPoint) {
    return;
  }

  loadState.distance = 0;
  loadState.progress = 0;
  loadState.speed = 0;
  loadState.direction = 1;
  loadState.laneChoice = 0;
  loadState.laneOffset = 0;
  loadState.targetLaneOffset = 0;
  loadState.branchChoice = "port";
  loadState.branchLocked = false;
  loadState.laneBranchFlashTimer = 0;
  loadState.status = "STOPPED";
  loadState.activeInput = 0;

  const startSample = sampleRouteAtDistance(route, 0);
  loadState.x = startSample.x;
  loadState.y = startSample.y;
  loadState.rotation = Math.atan2(startSample.ty, startSample.tx);
}

/**
 * Updates load acceleration, deceleration, route progress, world position,
 * and tangent-aligned rotation using deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 * @param {Object} route - Precomputed route geometry.
 */
function updateLoad(deltaTime, route) {
  if (!route || !route.centerline || route.totalLength <= 0) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  if (loadState.laneBranchFlashTimer > 0) {
    loadState.laneBranchFlashTimer = Math.max(
      0,
      loadState.laneBranchFlashTimer - safeDelta
    );
  }

  // Read W (forward) and S (backward) movement flags from controlState
  const forward =
    typeof controlState !== "undefined" && Boolean(controlState.forwardHeld);
  const backward =
    typeof controlState !== "undefined" && Boolean(controlState.backwardHeld);

  const inputDir = (forward ? 1 : 0) - (backward ? 1 : 0);
  loadState.activeInput = inputDir;

  // Read effective friction profile (zone override if active, else manual F-key mode)
  const friction =
    typeof getEffectiveFrictionSettings === "function"
      ? getEffectiveFrictionSettings(loadState.progress)
      : typeof getFrictionSettings === "function"
      ? getFrictionSettings()
      : {
          acceleration: LOAD_ACCELERATION,
          brakeAcceleration: LOAD_ACCELERATION,
          deceleration: LOAD_DECELERATION,
        };

  if (inputDir !== 0) {
    // Use stronger brakeAcceleration when opposing existing momentum
    const isOpposing =
      (inputDir > 0 && loadState.speed < 0) ||
      (inputDir < 0 && loadState.speed > 0);
    const accelRate = isOpposing ? friction.brakeAcceleration : friction.acceleration;
    const targetSpeed = inputDir * LOAD_MAX_SPEED;

    if (loadState.speed < targetSpeed) {
      loadState.speed = Math.min(
        targetSpeed,
        loadState.speed + accelRate * safeDelta
      );
    } else if (loadState.speed > targetSpeed) {
      loadState.speed = Math.max(
        targetSpeed,
        loadState.speed - accelRate * safeDelta
      );
    }
  } else {
    // Coast or stop according to the active friction mode's deceleration
    if (loadState.speed > 0) {
      loadState.speed = Math.max(0, loadState.speed - friction.deceleration * safeDelta);
    } else if (loadState.speed < 0) {
      loadState.speed = Math.min(0, loadState.speed + friction.deceleration * safeDelta);
    }
  }

  // Advance distance along the route and clamp strictly between START (0) and FINISH
  let nextDistance = loadState.distance + loadState.speed * safeDelta;
  if (nextDistance <= 0) {
    nextDistance = 0;
    if (loadState.speed < 0) {
      loadState.speed = 0;
    }
  } else if (nextDistance >= route.totalLength) {
    nextDistance = route.totalLength;
    if (loadState.speed > 0) {
      loadState.speed = 0;
    }
  }

  loadState.distance = nextDistance;
  loadState.progress = nextDistance / route.totalLength;
  loadState.branchLocked = isCargoInsideBranch(loadState.progress);

  // Sample world position and tangent rotation from active route/branch geometry
  const sample = sampleRouteForBranch(
    route,
    loadState.progress,
    loadState.branchChoice
  );
  loadState.x = sample.x;
  loadState.y = sample.y;
  loadState.rotation = Math.atan2(sample.ty, sample.tx);

  // Smoothly interpolate lateral lane offset inside split-lane sections
  const split =
    typeof currentLevelConfig !== "undefined" ? currentLevelConfig.splitLane : null;
  if (
    split &&
    loadState.progress >= split.startProgress &&
    loadState.progress <= split.endProgress
  ) {
    loadState.targetLaneOffset = loadState.laneChoice * split.laneOffset;
  } else {
    loadState.targetLaneOffset = 0;
  }

  const laneDiff = loadState.targetLaneOffset - loadState.laneOffset;
  const maxStep = LANE_SWITCH_SPEED * safeDelta;
  if (Math.abs(laneDiff) <= maxStep) {
    loadState.laneOffset = loadState.targetLaneOffset;
  } else {
    loadState.laneOffset += Math.sign(laneDiff) * maxStep;
  }

  // Update movement status and travel direction
  const prevStatus = loadState.status;
  if (Math.abs(loadState.speed) > 1.5) {
    loadState.status = "MOVING";
    loadState.direction = loadState.speed > 0 ? 1 : -1;
  } else {
    loadState.status = "STOPPED";
  }
  if (loadState.status !== prevStatus && typeof playAudioSfx === "function") {
    playAudioSfx(loadState.status === "MOVING" ? "moveStart" : "moveStop");
  }
}

/**
 * Draws the top-down nautical cargo vessel/load aligned to the route tangent.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {Object} state - Current loadState object.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawLoad(ctx, state, time) {
  const hasTippingModule = typeof tippingState !== "undefined";
  const hasCollisionModule = typeof collisionState !== "undefined";
  const laneOffset = Number.isFinite(state.laneOffset) ? state.laneOffset : 0;
  const tipLateralOffset = hasTippingModule ? tippingState.lateralOffset : 0;
  const totalLateral = laneOffset + tipLateralOffset;
  const tipRoll = hasTippingModule ? tippingState.tipRollAngle : 0;
  const tipState = hasTippingModule ? tippingState.tipState : "stable";
  const tipProgress = hasTippingModule ? tippingState.tipProgress : 0;
  const isColliding = hasCollisionModule ? collisionState.isColliding : false;

  // Apply lane offset and lateral tipping drift perpendicular to travel heading
  const nx = -Math.sin(state.rotation);
  const ny = Math.cos(state.rotation);
  const drawX = state.x + nx * totalLateral;
  const drawY = state.y + ny * totalLateral;

  ctx.save();
  ctx.translate(drawX, drawY);
  ctx.rotate(state.rotation + tipRoll * 0.45);
  // Subtle perspective lean when tipping laterally
  ctx.scale(1, Math.max(0.62, 1 - Math.abs(tipRoll) * 0.55));

  const isMoving = state.status === "MOVING";

  // Subtle tipping/capsize water splash ring
  if (tipProgress > 0.15) {
    const splashPulse = 0.5 + 0.5 * Math.sin(time * 7);
    ctx.strokeStyle = `rgba(248, 113, 113, ${(0.25 + tipProgress * 0.35 * splashPulse).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 + tipProgress * 4, 10 + tipProgress * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle animated wake ripple when moving forward or backward
  if (isMoving) {
    const wakeDir = state.speed >= 0 ? -1 : 1;
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    ctx.strokeStyle = `rgba(103, 232, 249, ${(0.25 + pulse * 0.2).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wakeDir * 14, -5);
    ctx.quadraticCurveTo(wakeDir * 22, 0, wakeDir * 14, 5);
    ctx.stroke();
  }

  // Drop shadow on the channel surface
  ctx.shadowColor = isColliding
    ? "rgba(239, 68, 68, 0.75)"
    : tipState === "warning"
    ? "rgba(245, 158, 11, 0.55)"
    : "rgba(2, 6, 18, 0.7)";
  ctx.shadowBlur = isColliding || tipState !== "stable" ? 11 : 8;
  ctx.shadowOffsetY = 3;

  // Tapered top-down cargo barge hull (+X faces forward along the route)
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(7, -7.5);
  ctx.lineTo(-12, -7.5);
  ctx.lineTo(-14, -4.5);
  ctx.lineTo(-14, 4.5);
  ctx.lineTo(-12, 7.5);
  ctx.lineTo(7, 7.5);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(-14, -8, 15, 8);
  hullGrad.addColorStop(0, "#102a45");
  hullGrad.addColorStop(0.55, "#1b4369");
  hullGrad.addColorStop(1, "#0d2238");
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Hull trim color reflects collision / tipping state
  if (isColliding || tipState === "tipping" || tipState === "tipped") {
    ctx.strokeStyle = "#f87171";
  } else if (tipState === "warning") {
    ctx.strokeStyle = "#fbbf24";
  } else {
    ctx.strokeStyle = isMoving ? "#fde047" : "rgba(245, 208, 97, 0.85)";
  }
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Secured cargo crate on deck
  ctx.fillStyle = "#8a6d3b";
  ctx.strokeStyle = "rgba(254, 240, 138, 0.7)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-8, -4.5, 11, 9, 1.5);
  ctx.fill();
  ctx.stroke();

  // Cross-brace on cargo crate
  ctx.strokeStyle = "rgba(254, 240, 138, 0.45)";
  ctx.beginPath();
  ctx.moveTo(-8, -4.5);
  ctx.lineTo(3, 4.5);
  ctx.moveTo(3, -4.5);
  ctx.lineTo(-8, 4.5);
  ctx.stroke();

  // Luminous forward bow indicator
  ctx.fillStyle = state.activeInput > 0 ? "#67e8f9" : "#38bdf8";
  ctx.beginPath();
  ctx.moveTo(12.5, 0);
  ctx.lineTo(8, -3);
  ctx.lineTo(8, 3);
  ctx.closePath();
  ctx.fill();

  // Subtle stern indicator when reversing
  if (state.activeInput < 0) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(-11.5, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the Load Movement status pill (MOVING/STOPPED, direction, and route progress)
 * and a compact controls hint on the Route Screen.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @param {Object} state - Current loadState object.
 */
function drawLoadStatusHUD(ctx, viewWidth, viewHeight, state) {
  ctx.save();

  const centerX = viewWidth * 0.5;
  const hasFrictionHUD = typeof drawFrictionHUD === "function";
  const pillW = hasFrictionHUD ? 202 : 246;
  const pillH = 26;
  const pillX = hasFrictionHUD ? centerX - pillW - 6 : centerX - pillW * 0.5;
  const pillY = 18;
  const pillCenterX = pillX + pillW * 0.5;

  const isMoving = state.status === "MOVING";
  const accentColor = isMoving ? "#67e8f9" : "#94a3b8";
  const borderColor = isMoving
    ? "rgba(103, 232, 249, 0.72)"
    : "rgba(212, 175, 55, 0.45)";

  // Top-center load status pill
  ctx.fillStyle = "rgba(5, 17, 36, 0.88)";
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 13);
  ctx.fill();
  ctx.stroke();

  const dirTag =
    state.status === "STOPPED"
      ? "IDLE"
      : state.direction > 0
      ? "FWD \u25B2"
      : "REV \u25BC";
  const progressPct = Math.round(state.progress * 100);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = "middle";

  ctx.textAlign = "left";
  ctx.fillStyle = "#facc15";
  ctx.fillText("CARGO", pillX + 14, pillY + pillH * 0.5);

  ctx.textAlign = "center";
  ctx.fillStyle = accentColor;
  ctx.fillText(`${state.status}  \u2022  ${dirTag}`, pillCenterX + 4, pillY + pillH * 0.5);

  ctx.textAlign = "right";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(`${progressPct}%`, pillX + pillW - 14, pillY + pillH * 0.5);

  // Subtle bottom-center controls legend
  const hasSplitLane =
    typeof currentLevelConfig !== "undefined" && Boolean(currentLevelConfig.splitLane);
  const hasBranchRoute =
    typeof currentLevelConfig !== "undefined" && Boolean(currentLevelConfig.branchRoute);
  const hasCenterBranch =
    hasBranchRoute && Array.isArray(currentLevelConfig.branchRoute.centerControlPoints);
  const legendText = hasCenterBranch
    ? "Q / C / E: Port/Eye/Stbd   \u2022   \u2191 \u2193 / A D: Tilt Rig   \u2022   F: Friction"
    : hasBranchRoute
    ? "Q / E: Port/Stbd Branch   \u2022   \u2191 \u2193 / A D: Tilt Rig   \u2022   F: Friction Mode"
    : hasSplitLane
    ? "Q / E: Port/Stbd Lane   \u2022   \u2191 \u2193 / A D: Tilt Rig   \u2022   F: Friction Mode"
    : "\u2191 \u2193 / A D: Tilt Rig   \u2022   F: Friction Mode   \u2022   Drag Instrument";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.font = '500 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = "rgba(186, 230, 253, 0.58)";
  ctx.fillText(legendText, centerX, viewHeight - 10);

  drawMovementInstructions(ctx, viewWidth, viewHeight, state);

  ctx.restore();
}

/**
 * Builds level-accurate keyboard instruction rows based on actual active
 * level capabilities and temporary restrictions (zone overrides / branch lock).
 *
 * @param {Object} state - Current loadState object.
 * @returns {Array<{key: string, label: string, active: boolean, flash: boolean, color: string, disabled: boolean}>}
 */
function getDynamicControlGuideRows(state) {
  const rows = [
    {
      key: "W",
      label: "FORWARD",
      active: state.activeInput > 0,
      flash: false,
      color: "#67e8f9",
      disabled: false,
    },
    {
      key: "S",
      label: "BACKWARD",
      active: state.activeInput < 0,
      flash: false,
      color: "#fbbf24",
      disabled: false,
    },
  ];

  const cfg =
    typeof currentLevelConfig !== "undefined" ? currentLevelConfig : null;
  const flashOn = state.laneBranchFlashTimer > 0;

  if (cfg && cfg.splitLane) {
    rows.push(
      {
        key: "Q",
        label: "PORT LANE",
        active: state.laneChoice < 0,
        flash: flashOn && state.laneChoice < 0,
        color: "#22d3ee",
        disabled: false,
      },
      {
        key: "E",
        label: "STBD LANE",
        active: state.laneChoice > 0,
        flash: flashOn && state.laneChoice > 0,
        color: "#fbbf24",
        disabled: false,
      }
    );
  } else if (cfg && cfg.branchRoute) {
    const locked = Boolean(state.branchLocked);
    rows.push({
      key: "Q",
      label: locked ? "PORT (LOCKED)" : "PORT BRANCH",
      active: state.branchChoice === "port",
      flash: flashOn && state.branchChoice === "port",
      color: "#22d3ee",
      disabled: locked,
    });
    if (Array.isArray(cfg.branchRoute.centerControlPoints)) {
      rows.push({
        key: "C",
        label: locked ? "EYE (LOCKED)" : "CENTER / EYE",
        active: state.branchChoice === "center",
        flash: flashOn && state.branchChoice === "center",
        color: "#c4b5fd",
        disabled: locked,
      });
    }
    rows.push({
      key: "E",
      label: locked ? "STBD (LOCKED)" : "STBD BRANCH",
      active: state.branchChoice === "starboard",
      flash: flashOn && state.branchChoice === "starboard",
      color: "#fbbf24",
      disabled: locked,
    });
  }

  if (typeof toggleFrictionMode === "function") {
    const activeZone =
      typeof getActiveFrictionZone === "function"
        ? getActiveFrictionZone(state.progress)
        : null;
    const fFlash =
      typeof frictionState !== "undefined" && frictionState.switchFlashTimer > 0;
    rows.push({
      key: "F",
      label: activeZone ? "ZONE OVERRIDE" : "FRICTION MODE",
      active: !activeZone && fFlash,
      flash: fFlash,
      color: activeZone ? "#94a3b8" : "#facc15",
      disabled: Boolean(activeZone),
    });
  }

  return rows;
}

/**
 * Draws a single compact keyboard instruction row with a keycap icon and action label.
 */
function drawKeyInstructionRow(ctx, x, y, row) {
  ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const keySize = 14;
  const highlight = row.active || row.flash;
  ctx.fillStyle = row.disabled
    ? "rgba(15, 23, 42, 0.55)"
    : row.flash
    ? "rgba(250, 204, 21, 0.24)"
    : highlight
    ? "rgba(34, 211, 238, 0.2)"
    : "rgba(15, 23, 42, 0.95)";
  ctx.strokeStyle = row.disabled
    ? "rgba(100, 116, 139, 0.45)"
    : highlight
    ? row.color
    : "rgba(245, 208, 97, 0.65)";
  ctx.lineWidth = row.flash ? 1.4 : 1;
  ctx.beginPath();
  ctx.roundRect(x, y - keySize * 0.5, keySize, keySize, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = row.disabled
    ? "rgba(148, 163, 184, 0.58)"
    : highlight
    ? row.color
    : "#fef3c7";
  ctx.textAlign = "center";
  ctx.fillText(row.key, x + keySize * 0.5, y + 0.5);

  ctx.textAlign = "left";
  ctx.fillStyle = row.disabled
    ? "rgba(148, 163, 184, 0.62)"
    : highlight
    ? row.color
    : "rgba(226, 232, 240, 0.88)";
  ctx.fillText(`\u2014 ${row.label}`, x + keySize + 6, y + 0.5);
}

/**
 * Draws compact, level-aware keyboard instructions at the bottom-right of the Route Screen.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @param {Object} state - Current loadState object.
 */
function drawMovementInstructions(ctx, viewWidth, viewHeight, state) {
  if (typeof scoringState !== "undefined" && scoringState.runFinished) {
    return;
  }

  const rows = getDynamicControlGuideRows(state);
  const compact = viewWidth < 760 || viewHeight < 500;
  const rowH = compact ? 16 : 18;
  const cardW = compact ? 154 : 176;
  const cardH = 10 + rows.length * rowH;
  const cardX = viewWidth - cardW - (compact ? 14 : 20);
  const cardY = viewWidth < 770 ? viewHeight - cardH - 64 : viewHeight - cardH - 44;

  ctx.save();
  ctx.fillStyle = "rgba(5, 17, 36, 0.88)";
  ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 6);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < rows.length; i++) {
    drawKeyInstructionRow(ctx, cardX + 10, cardY + 12 + i * rowH, rows[i]);
  }

  ctx.restore();
}
