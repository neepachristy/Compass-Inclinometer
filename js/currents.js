/**
 * Azimuth Needle Inclinometer - Phase 18: Rotating Ocean Currents (Level 5)
 * Implements deterministic rotating ocean current zones that periodically
 * reverse direction, pull cargo laterally via balance/inclinometer torque,
 * and render circular water-vortex visuals.
 */

const CURRENT_ZONE_DEFINITIONS = [
  {
    id: "outer-spiral-current",
    name: "Outer Spiral Current",
    progress: 0.38,
    branch: "port",
    radius: 48,
    baseForce: 13.5,
    cycleSeconds: 6.5,
    warningSeconds: 2.0,
    initialDirection: 1,
  },
  {
    id: "crown-rip-current",
    name: "Crown Rip Current",
    progress: 0.8,
    branch: "main",
    radius: 46,
    baseForce: 14.5,
    cycleSeconds: 5.5,
    warningSeconds: 2.0,
    initialDirection: -1,
  },
];

const currentSystemState = {
  zones: [],
  inCurrent: false,
  activeZoneName: "",
  direction: 1, // +1 Starboard pull, -1 Port pull
  intensityRatio: 0, // 0..1
  activeForceRate: 0,
  reversalWarning: false,
  reversalCountdown: 0,
};

/**
 * Initializes or resets rotating ocean current zones for the active level.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function initCurrents(route) {
  currentSystemState.zones = [];
  currentSystemState.inCurrent = false;
  currentSystemState.activeZoneName = "";
  currentSystemState.direction = 1;
  currentSystemState.intensityRatio = 0;
  currentSystemState.activeForceRate = 0;
  currentSystemState.reversalWarning = false;
  currentSystemState.reversalCountdown = 0;

  const isLevel5 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  if (!isLevel5 || !route || route.totalLength <= 0) {
    return;
  }

  for (let i = 0; i < CURRENT_ZONE_DEFINITIONS.length; i++) {
    const def = CURRENT_ZONE_DEFINITIONS[i];
    const sample =
      typeof sampleRouteForBranch === "function"
        ? sampleRouteForBranch(route, def.progress, def.branch)
        : typeof sampleRouteAtDistance === "function"
        ? sampleRouteAtDistance(route, def.progress * route.totalLength)
        : { x: 0, y: 0, tx: 1, ty: 0 };

    currentSystemState.zones.push({
      id: def.id,
      name: def.name,
      progress: def.progress,
      branch: def.branch,
      radius: def.radius,
      baseForce: def.baseForce,
      cycleSeconds: def.cycleSeconds,
      warningSeconds: def.warningSeconds,
      direction: def.initialDirection,
      effectiveDirection: def.initialDirection,
      timer: i * 1.4,
      intensity: 0.75,
      reversalWarning: false,
      x: sample.x,
      y: sample.y,
    });
  }
}

/**
 * Updates rotating current cycles and applies lateral current force to cargo balance.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} load - Current loadState.
 * @param {Object} balance - Current balanceState.
 */
function updateCurrents(deltaTime, load, balance) {
  if (currentSystemState.zones.length === 0) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  let totalForce = 0;
  let inAny = false;
  let nearestZone = null;
  let nearestDist = Infinity;

  for (let i = 0; i < currentSystemState.zones.length; i++) {
    const z = currentSystemState.zones[i];
    z.timer += safeDelta;
    if (z.timer >= z.cycleSeconds) {
      z.timer -= z.cycleSeconds;
      z.direction *= -1;
    }

    const remaining = Math.max(0, z.cycleSeconds - z.timer);
    z.reversalWarning = remaining <= z.warningSeconds;

    // Smoothly slew effectiveDirection toward z.direction
    const diff = z.direction - z.effectiveDirection;
    const step = 2.2 * safeDelta;
    if (Math.abs(diff) <= step) {
      z.effectiveDirection = z.direction;
    } else {
      z.effectiveDirection += Math.sign(diff) * step;
    }

    // Variable current surge intensity (0.65 .. 1.0)
    z.intensity = 0.82 + 0.18 * Math.sin((z.timer / z.cycleSeconds) * Math.PI * 2);

    if (load && Number.isFinite(load.x) && Number.isFinite(load.y)) {
      const dist = Math.hypot(load.x - z.x, load.y - z.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestZone = z;
      }
      if (dist <= z.radius) {
        inAny = true;
        const falloff = Math.max(0.2, 1 - dist / z.radius);
        totalForce += z.effectiveDirection * z.baseForce * z.intensity * falloff;
      }
    }
  }

  currentSystemState.inCurrent = inAny;
  currentSystemState.activeForceRate = totalForce;

  const refZone = nearestZone || currentSystemState.zones[0];
  if (refZone) {
    currentSystemState.activeZoneName = refZone.name;
    currentSystemState.direction = refZone.direction;
    currentSystemState.intensityRatio = refZone.intensity;
    currentSystemState.reversalWarning = refZone.reversalWarning;
    currentSystemState.reversalCountdown = Math.max(
      0,
      refZone.cycleSeconds - refZone.timer
    );
  }

  if (
    Math.abs(totalForce) > 0.01 &&
    balance &&
    Number.isFinite(balance.inclinationAngle)
  ) {
    const nextAngle = balance.inclinationAngle + totalForce * safeDelta;
    if (typeof setInclinationAngle === "function") {
      setInclinationAngle(nextAngle);
    }
    if (typeof setInclinometerAngle === "function") {
      setInclinometerAngle(balance.inclinationAngle);
    }
  }
}

/**
 * Draws circular rotating water currents and direction indicators on the canvas.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawCurrents(ctx, time) {
  if (currentSystemState.zones.length === 0) {
    return;
  }

  ctx.save();
  for (let i = 0; i < currentSystemState.zones.length; i++) {
    const z = currentSystemState.zones[i];
    const r = z.radius;
    const spin = time * 2.2 * (z.effectiveDirection >= 0 ? 1 : -1);

    const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, r);
    grad.addColorStop(0, "rgba(34, 211, 238, 0.2)");
    grad.addColorStop(0.65, "rgba(14, 116, 144, 0.12)");
    grad.addColorStop(1, "rgba(14, 116, 144, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(z.x, z.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating circular swirl ring (2 clean arcs)
    const rr = r * 0.76;
    ctx.strokeStyle = z.reversalWarning
      ? "rgba(251, 191, 36, 0.68)"
      : "rgba(103, 232, 249, 0.5)";
    ctx.lineWidth = 1.4;
    for (let a = 0; a < 2; a++) {
      const startA = spin + a * Math.PI;
      ctx.beginPath();
      ctx.arc(z.x, z.y, rr, startA, startA + 1.15);
      ctx.stroke();
    }

    // Traveling directional water-flow chevrons
    const dir = z.direction >= 0 ? 1 : -1;
    const flowPhase = (time * 1.15) % 1;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.strokeStyle = z.reversalWarning ? "#fde047" : "#67e8f9";
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 2; c++) {
      const t = (flowPhase + c * 0.5) % 1;
      const fx = (-12 + t * 24) * dir;
      const alpha = Math.sin(t * Math.PI);
      ctx.globalAlpha = Math.max(0.15, alpha * 0.9);
      ctx.beginPath();
      ctx.moveTo(fx - 4 * dir, -4);
      ctx.lineTo(fx + 2 * dir, 0);
      ctx.lineTo(fx - 4 * dir, 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
