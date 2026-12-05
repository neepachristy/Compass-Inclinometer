/**
 * Azimuth Needle Inclinometer - Phase 13: Level 1 Design & Configuration
 * Defines Level 1 (Beginner) route, target objective, friction, balance thresholds,
 * storm toggle, and completion time thresholds without duplicating core systems.
 */

const LEVEL_1_CONFIG = {
  id: 1,
  name: "Chart 01: Calm Harbor",
  difficulty: "Beginner",
  // Simple, wide switchback route with smooth, beginner-friendly turns
  routeControlPoints: [
    { x: 96, y: 540 },  // START: Southwest Channel
    { x: 255, y: 536 }, // South Strait
    { x: 325, y: 458 }, // Gentle turn north
    { x: 272, y: 340 }, // Switchback bend 1
    { x: 295, y: 215 }, // Gentle curve into Northern Strait
    { x: 455, y: 192 }, // Northern Basin
    { x: 545, y: 278 }, // Switchback bend 2 past Beacon Cay
    { x: 515, y: 408 }, // Gentle southward sweep
    { x: 615, y: 432 }, // East Channel approach
    { x: 722, y: 332 }, // FINISH: East Harbor
  ],
  trackHalfWidth: 26, // Generous 52px navigable channel width
  startingFrictionMode: "HIGH_FRICTION",
  stormsEnabled: false, // Storms disabled for Level 1; global storm system preserved
  balanceThresholds: {
    cautionThreshold: 22,
    unstableThreshold: 36,
    maxInclination: 48,
  },
  starThresholds: {
    threeStarMaxTime: 60,
    threeStarMinStability: 75,
    threeStarMaxMistakes: 1,
    twoStarMaxTime: 95,
    twoStarMinStability: 55,
    twoStarMaxMistakes: 3,
  },
  target: {
    progress: 0.52,
    captureRadius: 24,
    label: "TARGET",
  },
};

// Active level configuration and runtime objective state
let currentLevelConfig = LEVEL_1_CONFIG;

const levelState = {
  levelId: 1,
  targetX: 0,
  targetY: 0,
  targetReached: false,
  targetJustReachedTimer: 0,
  finishBlockedMessageTimer: 0,
};

/**
 * Returns the active level configuration object.
 *
 * @returns {Object} Active level config.
 */
function getActiveLevelConfig() {
  return currentLevelConfig || LEVEL_1_CONFIG;
}

/**
 * Initializes or resets Level 1 settings across balance, friction,
 * scoring thresholds, and the route target objective.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {Object} [config=LEVEL_1_CONFIG] - Level configuration to apply.
 */
function initLevel(route, config = LEVEL_1_CONFIG) {
  currentLevelConfig = config || LEVEL_1_CONFIG;
  levelState.levelId = currentLevelConfig.id;
  levelState.targetReached = false;
  levelState.targetJustReachedTimer = 0;
  levelState.finishBlockedMessageTimer = 0;

  // Apply beginner-friendly balance thresholds
  if (typeof setBalanceThresholds === "function" && currentLevelConfig.balanceThresholds) {
    setBalanceThresholds(currentLevelConfig.balanceThresholds);
  }

  // Start Level 1 in HIGH FRICTION mode
  if (typeof initFriction === "function" && currentLevelConfig.startingFrictionMode) {
    initFriction(currentLevelConfig.startingFrictionMode);
  }

  // Position target along the active route geometry
  if (route && route.totalLength > 0 && typeof sampleRouteAtDistance === "function") {
    const targetDist = currentLevelConfig.target.progress * route.totalLength;
    const sample = sampleRouteAtDistance(route, targetDist);
    levelState.targetX = sample.x;
    levelState.targetY = sample.y;
  }
}

/**
 * Checks whether the cargo vessel has reached the Level 1 target objective.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} load - Current loadState.
 */
function updateLevelObjective(deltaTime, load) {
  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;

  if (levelState.targetJustReachedTimer > 0) {
    levelState.targetJustReachedTimer = Math.max(
      0,
      levelState.targetJustReachedTimer - safeDelta
    );
  }
  if (levelState.finishBlockedMessageTimer > 0) {
    levelState.finishBlockedMessageTimer = Math.max(
      0,
      levelState.finishBlockedMessageTimer - safeDelta
    );
  }

  if (levelState.targetReached || !load || !Number.isFinite(load.x) || !Number.isFinite(load.y)) {
    return;
  }

  const cfg = getActiveLevelConfig();
  const dist = Math.hypot(load.x - levelState.targetX, load.y - levelState.targetY);
  if (dist <= cfg.target.captureRadius) {
    levelState.targetReached = true;
    levelState.targetJustReachedTimer = 2.0;
    if (typeof triggerScoringFeedback === "function") {
      triggerScoringFeedback("TARGET REACHED!", "#34d399");
    }
  }
}

/**
 * Draws the Level 1 target beacon along the route (clearly distinct from START/FINISH).
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawLevelTarget(ctx, time) {
  if (!Number.isFinite(levelState.targetX) || !Number.isFinite(levelState.targetY)) {
    return;
  }

  const x = levelState.targetX;
  const y = levelState.targetY;
  const reached = levelState.targetReached;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.0);

  ctx.save();

  // Target halo
  const glowRgb = reached ? "52, 211, 153" : "56, 189, 248";
  const halo = ctx.createRadialGradient(x, y, 4, x, y, 26 + pulse * 4);
  halo.addColorStop(0, `rgba(${glowRgb}, ${reached ? 0.35 : 0.45})`);
  halo.addColorStop(1, `rgba(${glowRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();

  // Outer dashed target ring
  ctx.strokeStyle = reached ? "#34d399" : "#38bdf8";
  ctx.lineWidth = 1.6;
  ctx.setLineDash(reached ? [] : [5, 4]);
  ctx.beginPath();
  ctx.arc(x, y, 15 + (reached ? 0 : pulse * 2.5), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner reticle / checkmark
  ctx.fillStyle = "rgba(8, 25, 47, 0.9)";
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = reached ? "#34d399" : "#fde047";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (reached) {
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 1, y + 3);
    ctx.lineTo(x + 4.5, y - 3.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Target label pill
  const label = reached ? "TARGET \u2713" : "TARGET";
  ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
  const pillW = ctx.measureText(label).width + 12;
  const pillH = 15;
  const pillY = y - 24;

  ctx.fillStyle = "rgba(4, 11, 24, 0.9)";
  ctx.strokeStyle = reached ? "#34d399" : "#38bdf8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = reached ? "#34d399" : "#e0f2fe";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, pillY + 0.5);

  ctx.restore();
}

/**
 * Draws a warning banner if the player reaches FINISH before reaching the target.
 */
function drawLevelStatusHUD(ctx, viewWidth) {
  if (levelState.finishBlockedMessageTimer <= 0) {
    return;
  }

  ctx.save();
  const centerX = viewWidth * 0.5;
  const pillW = 246;
  const pillH = 22;
  const pillX = centerX - pillW * 0.5;
  const pillY = 98;

  ctx.fillStyle = "rgba(15, 10, 18, 0.92)";
  ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde68a";
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("REACH THE TARGET BEFORE FINISHING!", centerX, pillY + pillH * 0.5 + 0.5);

  ctx.restore();
}
