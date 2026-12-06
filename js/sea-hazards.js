/**
 * Azimuth Needle Inclinometer - Phase 18: Floating Sea Hazards (Level 5)
 * Implements deterministic drifting buoys and floating sea debris that patrol
 * route channels, trigger existing mistake/tipping penalties on hull contact,
 * and always preserve a fair avoidance window.
 */

const SEA_HAZARD_DEFINITIONS = [
  {
    id: "north-buoy",
    kind: "buoy",
    label: "DRIFT BUOY",
    baseProgress: 0.31,
    branch: "port",
    progressSpan: 0.05,
    lateralAmp: 10,
    speed: 1.35,
    phase: 0.2,
    radius: 9,
  },
  {
    id: "eye-debris",
    kind: "debris",
    label: "SEA DEBRIS",
    baseProgress: 0.43,
    branch: "center",
    progressSpan: 0.04,
    lateralAmp: 9,
    speed: 1.5,
    phase: 1.7,
    radius: 9.5,
  },
  {
    id: "south-buoy",
    kind: "buoy",
    label: "DRIFT BUOY",
    baseProgress: 0.56,
    branch: "starboard",
    progressSpan: 0.05,
    lateralAmp: 10,
    speed: 1.25,
    phase: 2.8,
    radius: 9,
  },
  {
    id: "crown-barrier",
    kind: "debris",
    label: "REEF BARRIER",
    baseProgress: 0.89,
    branch: "main",
    progressSpan: 0.035,
    lateralAmp: 10,
    speed: 1.6,
    phase: 0.9,
    radius: 9.5,
  },
];

const seaHazardState = {
  hazards: [],
  hitCooldown: 0,
  lastHitLabel: "",
  activeTimer: 0,
};

/**
 * Initializes or resets floating sea hazards for the active level.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function initSeaHazards(route) {
  seaHazardState.hazards = [];
  seaHazardState.hitCooldown = 0;
  seaHazardState.lastHitLabel = "";
  seaHazardState.activeTimer = 0;

  const isLevel5 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  if (!isLevel5 || !route || route.totalLength <= 0) {
    return;
  }

  for (let i = 0; i < SEA_HAZARD_DEFINITIONS.length; i++) {
    const def = SEA_HAZARD_DEFINITIONS[i];
    seaHazardState.hazards.push({
      ...def,
      x: 0,
      y: 0,
      tx: 1,
      ty: 0,
    });
  }
  updateSeaHazards(0, route, null, null);
}

/**
 * Updates floating hazard positions deterministically and checks cargo collision.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {Object} load - Current loadState.
 * @param {Object} balance - Current balanceState.
 */
function updateSeaHazards(deltaTime, route, load, balance) {
  if (seaHazardState.hazards.length === 0 || !route || route.totalLength <= 0) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  seaHazardState.activeTimer += safeDelta;
  if (seaHazardState.hitCooldown > 0) {
    seaHazardState.hitCooldown = Math.max(0, seaHazardState.hitCooldown - safeDelta);
  }

  // Compute cargo world position (including lateral offsets)
  let cargoX = null;
  let cargoY = null;
  if (load && Number.isFinite(load.x) && Number.isFinite(load.y)) {
    const laneOffset = Number.isFinite(load.laneOffset) ? load.laneOffset : 0;
    const tipOffset =
      typeof tippingState !== "undefined" &&
      Number.isFinite(tippingState.lateralOffset)
        ? tippingState.lateralOffset
        : 0;
    const totalLat = laneOffset + tipOffset;
    const nx = -Math.sin(load.rotation || 0);
    const ny = Math.cos(load.rotation || 0);
    cargoX = load.x + nx * totalLat;
    cargoY = load.y + ny * totalLat;
  }

  for (let i = 0; i < seaHazardState.hazards.length; i++) {
    const h = seaHazardState.hazards[i];
    const osc = Math.sin(seaHazardState.activeTimer * h.speed + h.phase);
    const latOsc = Math.cos(seaHazardState.activeTimer * (h.speed * 1.15) + h.phase);
    const p = Math.max(0.05, Math.min(0.95, h.baseProgress + osc * h.progressSpan));

    const sample =
      typeof sampleRouteForBranch === "function"
        ? sampleRouteForBranch(route, p, h.branch)
        : typeof sampleRouteAtDistance === "function"
        ? sampleRouteAtDistance(route, p * route.totalLength)
        : { x: 0, y: 0, tx: 1, ty: 0 };

    const nx = -sample.ty;
    const ny = sample.tx;
    h.x = sample.x + nx * (latOsc * h.lateralAmp);
    h.y = sample.y + ny * (latOsc * h.lateralAmp);
    h.tx = sample.tx;
    h.ty = sample.ty;

    if (
      cargoX !== null &&
      seaHazardState.hitCooldown <= 0 &&
      (h.branch === "main" ||
        !load.branchChoice ||
        load.branchChoice === h.branch)
    ) {
      const dist = Math.hypot(cargoX - h.x, cargoY - h.y);
      if (dist <= h.radius + 9) {
        seaHazardState.hitCooldown = 1.5;
        seaHazardState.lastHitLabel = h.label;

        if (typeof registerMistakePenalty === "function") {
          registerMistakePenalty(h.label);
        }
        if (balance && Number.isFinite(balance.inclinationAngle)) {
          const joltDir = balance.inclinationAngle >= 0 ? 1 : -1;
          const nextAngle = balance.inclinationAngle + joltDir * 9;
          if (typeof setInclinationAngle === "function") {
            setInclinationAngle(nextAngle);
          }
          if (typeof setInclinometerAngle === "function") {
            setInclinometerAngle(balance.inclinationAngle);
          }
        }
      }
    }
  }
}

/**
 * Draws drifting hazard buoys and floating sea debris with warning rings.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawSeaHazards(ctx, time) {
  if (seaHazardState.hazards.length === 0) {
    return;
  }

  ctx.save();
  for (let i = 0; i < seaHazardState.hazards.length; i++) {
    const h = seaHazardState.hazards[i];
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.0 + i * 1.3);

    // Subtle danger halo
    ctx.strokeStyle = `rgba(248, 113, 113, ${(0.35 + 0.35 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius + 3 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();

    if (h.kind === "buoy") {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pulse > 0.5 ? "#ef4444" : "#fde047";
      ctx.beginPath();
      ctx.arc(h.x, h.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(time * 0.8 + i);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-7, -5, 14, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}
