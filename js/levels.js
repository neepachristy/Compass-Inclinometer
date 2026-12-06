/**
 * Azimuth Needle Inclinometer - Phase 13 & 14: Level Configurations & Target Objectives
 * Defines Level 1 (Calm Harbor) and Level 2 (Divided Currents) with modular
 * route geometry, multi-target tracking, friction, balance, and star thresholds.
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
  splitLane: null,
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
  targets: [
    {
      id: "t1",
      progress: 0.52,
      laneOffset: 0,
      captureRadius: 24,
      label: "TARGET",
    },
  ],
};

const LEVEL_2_CONFIG = {
  id: 2,
  name: "Chart 02: Divided Currents",
  difficulty: "Moderate",
  // Winding switchback route with a split-lane divided-current channel
  routeControlPoints: [
    { x: 95, y: 544 },  // START: Southwest Channel
    { x: 248, y: 542 }, // South Strait
    { x: 332, y: 482 }, // Turn north past Basalt Outcrop
    { x: 282, y: 362 }, // Switchback bend 1
    { x: 258, y: 252 }, // West channel
    { x: 342, y: 168 }, // Curve into Northern Strait
    { x: 468, y: 165 }, // Northern Basin
    { x: 556, y: 222 }, // Curve past Beacon Cay
    { x: 482, y: 304 }, // Switchback hairpin 2
    { x: 462, y: 408 }, // Southbound sweep
    { x: 536, y: 486 }, // Switchback bend 3
    { x: 642, y: 348 }, // East Channel approach
    { x: 726, y: 324 }, // FINISH: East Harbor
  ],
  trackHalfWidth: 30, // Wide 60px channel to accommodate Port (-13) and Starboard (+13) lanes
  splitLane: {
    startProgress: 0.22,
    endProgress: 0.78,
    laneOffset: 13,
  },
  startingFrictionMode: "HIGH_FRICTION",
  stormsEnabled: false,
  balanceThresholds: {
    cautionThreshold: 17,
    unstableThreshold: 29,
    maxInclination: 42,
  },
  starThresholds: {
    threeStarMaxTime: 48,
    threeStarMinStability: 78,
    threeStarMaxMistakes: 1,
    twoStarMaxTime: 75,
    twoStarMinStability: 60,
    twoStarMaxMistakes: 2,
  },
  targets: [
    {
      id: "t1",
      progress: 0.36,
      laneOffset: -13, // Port (left) lane
      captureRadius: 20,
      label: "T1",
    },
    {
      id: "t2",
      progress: 0.68,
      laneOffset: 13, // Starboard (right) lane
      captureRadius: 20,
      label: "T2",
    },
  ],
};

const LEVEL_3_CONFIG = {
  id: 3,
  name: "Chart 03: Narrow Passages",
  difficulty: "Advanced",
  // Narrower switchback route with smooth turns and alternating friction zones
  routeControlPoints: [
    { x: 96, y: 542 },  // START: Southwest Channel
    { x: 245, y: 538 }, // South Strait
    { x: 325, y: 472 }, // Turn north past Basalt Outcrop
    { x: 274, y: 356 }, // Narrow Passage 1
    { x: 256, y: 244 }, // West Channel
    { x: 338, y: 168 }, // Northern Strait
    { x: 468, y: 164 }, // Northern Basin
    { x: 554, y: 224 }, // Turn past Beacon Cay
    { x: 480, y: 306 }, // Narrow Passage 2
    { x: 460, y: 412 }, // Southbound sweep
    { x: 538, y: 484 }, // Turn around Saffron Shoal
    { x: 640, y: 352 }, // East Channel approach
    { x: 724, y: 326 }, // FINISH: East Harbor
  ],
  trackHalfWidth: 18, // Narrow 36px channel
  splitLane: null,
  startingFrictionMode: "HIGH_FRICTION",
  frictionZones: [
    {
      startProgress: 0.18,
      endProgress: 0.36,
      mode: "ZERO_FRICTION",
      label: "ICE CURRENT (ZERO FRICTION)",
    },
    {
      startProgress: 0.42,
      endProgress: 0.6,
      mode: "HIGH_FRICTION",
      label: "SHOAL DRAG (HIGH FRICTION)",
    },
    {
      startProgress: 0.66,
      endProgress: 0.84,
      mode: "ZERO_FRICTION",
      label: "TIDAL SURGE (ZERO FRICTION)",
    },
  ],
  stormsEnabled: true,
  balanceThresholds: {
    cautionThreshold: 14,
    unstableThreshold: 24,
    maxInclination: 36,
  },
  starThresholds: {
    threeStarMaxTime: 42,
    threeStarMinStability: 82,
    threeStarMaxMistakes: 0,
    twoStarMaxTime: 65,
    twoStarMinStability: 65,
    twoStarMaxMistakes: 2,
  },
  targets: [
    {
      id: "t1",
      progress: 0.32,
      laneOffset: 0,
      captureRadius: 19,
      label: "T1",
    },
    {
      id: "t2",
      progress: 0.72,
      laneOffset: 0,
      captureRadius: 19,
      label: "T2",
    },
  ],
};

const LEVEL_4_CONFIG = {
  id: 4,
  name: "Chart 04: Forked Tides",
  difficulty: "Master",
  // Main trunk + Port branch centerline from START through Fork (0.24) and Merge (0.74) to FINISH
  routeControlPoints: [
    { x: 94, y: 540 },  // START: Southwest Channel
    { x: 224, y: 526 }, // South Strait
    { x: 292, y: 452 }, // Fork Decision Point (progress ~0.24)
    { x: 236, y: 342 }, // Port Branch: West Shoal
    { x: 256, y: 214 }, // Port Branch: Northwest Bend
    { x: 386, y: 156 }, // Port Branch: Northern Basin
    { x: 516, y: 204 }, // Port Branch: Northeast Approach
    { x: 546, y: 312 }, // Merge Point (progress ~0.74)
    { x: 632, y: 374 }, // Post-Merge Reef Narrows
    { x: 726, y: 322 }, // FINISH: East Harbor
  ],
  trackHalfWidth: 17, // Tight 34px channel
  splitLane: null,
  branchRoute: {
    startProgress: 0.24,
    endProgress: 0.74,
    portLabel: "PORT (Q)",
    starboardLabel: "STBD (E)",
    // Starboard branch diverges at the fork point (292, 452) and rejoins at merge point (546, 312)
    starboardControlPoints: [
      { x: 292, y: 452 }, // Fork Decision Point
      { x: 374, y: 494 }, // Starboard Branch: South Current
      { x: 486, y: 486 }, // Starboard Branch: Southeast Bend
      { x: 562, y: 414 }, // Starboard Branch: East Shoal
      { x: 546, y: 312 }, // Merge Point
    ],
  },
  startingFrictionMode: "HIGH_FRICTION",
  frictionZones: [
    {
      startProgress: 0.14,
      endProgress: 0.24,
      mode: "HIGH_FRICTION",
      label: "FORK APPROACH (HIGH FRICTION)",
    },
    {
      startProgress: 0.32,
      endProgress: 0.64,
      mode: "ZERO_FRICTION",
      label: "TIDAL DRIFT (ZERO FRICTION)",
    },
    {
      startProgress: 0.78,
      endProgress: 0.9,
      mode: "HIGH_FRICTION",
      label: "REEF NARROWS (HIGH FRICTION)",
    },
  ],
  stormsEnabled: true,
  balanceThresholds: {
    cautionThreshold: 12,
    unstableThreshold: 21,
    maxInclination: 32,
  },
  starThresholds: {
    threeStarMaxTime: 52,
    threeStarMinStability: 84,
    threeStarMaxMistakes: 0,
    twoStarMaxTime: 78,
    twoStarMinStability: 68,
    twoStarMaxMistakes: 2,
  },
  targets: [
    {
      id: "t1",
      progress: 0.48,
      branch: "port",
      laneOffset: 0,
      captureRadius: 19,
      label: "T1",
    },
    {
      id: "t2",
      progress: 0.5,
      branch: "starboard",
      laneOffset: 0,
      captureRadius: 19,
      label: "T2",
    },
    {
      id: "t3",
      progress: 0.86,
      branch: "main",
      laneOffset: 0,
      captureRadius: 19,
      label: "T3",
    },
  ],
};

const LEVEL_5_CONFIG = {
  id: 5,
  name: "Chart 05: Tempest Crown",
  difficulty: "Extreme",
  // Main trunk + Port branch centerline from START through Fork (274, 460) and Merge (562, 312) to FINISH
  routeControlPoints: [
    { x: 92, y: 542 },  // START: Southwest Channel
    { x: 214, y: 526 }, // South Strait
    { x: 274, y: 460 }, // Fork Decision Point
    { x: 214, y: 342 }, // Port Branch: Outer Spiral Current
    { x: 238, y: 202 }, // Port Branch: Northwest Shoal
    { x: 384, y: 148 }, // Port Branch: Northern Crown
    { x: 528, y: 194 }, // Port Branch: Northeast Turn
    { x: 562, y: 312 }, // Merge Point
    { x: 642, y: 374 }, // Post-Merge Crown Rip Narrows
    { x: 726, y: 322 }, // FINISH: East Harbor
  ],
  trackHalfWidth: 16, // Strictest 32px navigable channel
  splitLane: null,
  branchRoute: {
    startProgress: 0.23,
    endProgress: 0.75,
    portLabel: "PORT [Q]",
    centerLabel: "EYE [C]",
    starboardLabel: "STBD [E]",
    // Center branch cuts directly through The Tempest Eye (416, 312)
    centerControlPoints: [
      { x: 274, y: 460 },
      { x: 344, y: 386 },
      { x: 416, y: 312 },
      { x: 486, y: 288 },
      { x: 562, y: 312 },
    ],
    // Starboard branch sweeps through the southern shoals & Crown Narrows Gate
    starboardControlPoints: [
      { x: 274, y: 460 },
      { x: 372, y: 506 },
      { x: 496, y: 492 },
      { x: 572, y: 416 },
      { x: 562, y: 312 },
    ],
  },
  startingFrictionMode: "HIGH_FRICTION",
  frictionZones: [
    {
      startProgress: 0.1,
      endProgress: 0.2,
      mode: "ZERO_FRICTION",
      label: "TIDAL SURGE (ZERO FRICTION)",
    },
    {
      startProgress: 0.26,
      endProgress: 0.38,
      mode: "HIGH_FRICTION",
      label: "SHOAL GRIP (HIGH FRICTION)",
    },
    {
      startProgress: 0.42,
      endProgress: 0.56,
      mode: "ZERO_FRICTION",
      label: "VORTEX SLIP (ZERO FRICTION)",
    },
    {
      startProgress: 0.6,
      endProgress: 0.72,
      mode: "HIGH_FRICTION",
      label: "REEF DRAG (HIGH FRICTION)",
    },
    {
      startProgress: 0.78,
      endProgress: 0.9,
      mode: "ZERO_FRICTION",
      label: "CROWN SPRINT (ZERO FRICTION)",
    },
  ],
  stormsEnabled: true,
  balanceThresholds: {
    cautionThreshold: 10,
    unstableThreshold: 18,
    maxInclination: 29,
  },
  starThresholds: {
    threeStarMaxTime: 58,
    threeStarMinStability: 86,
    threeStarMaxMistakes: 0,
    twoStarMaxTime: 88,
    twoStarMinStability: 70,
    twoStarMaxMistakes: 2,
  },
  targets: [
    {
      id: "t1",
      progress: 0.44,
      branch: "port",
      laneOffset: 0,
      captureRadius: 19,
      label: "T1",
    },
    {
      id: "t2",
      progress: 0.5,
      branch: "center",
      laneOffset: 0,
      captureRadius: 19,
      label: "T2",
    },
    {
      id: "t3",
      progress: 0.86,
      branch: "main",
      laneOffset: 0,
      captureRadius: 19,
      label: "T3",
    },
  ],
};

const LEVELS_BY_ID = {
  1: LEVEL_1_CONFIG,
  2: LEVEL_2_CONFIG,
  3: LEVEL_3_CONFIG,
  4: LEVEL_4_CONFIG,
  5: LEVEL_5_CONFIG,
};

// Active level configuration and runtime objective state (defaults to Level 1)
let selectedLevelId = 1;
let currentLevelConfig = LEVEL_1_CONFIG;

const levelState = {
  levelId: 1,
  targets: [],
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
 * Selects the active level (1, 2, or 3) without starting a run yet.
 *
 * @param {number} levelId - 1, 2, or 3.
 * @returns {Object} Selected level configuration.
 */
function selectLevel(levelId) {
  const cfg = LEVELS_BY_ID[levelId] || LEVEL_1_CONFIG;
  selectedLevelId = cfg.id;
  currentLevelConfig = cfg;
  return cfg;
}

/**
 * Initializes or resets the active level's settings across balance, friction,
 * scoring thresholds, and route target objectives.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {Object} [config] - Level configuration to apply (defaults to active level).
 */
function initLevel(route, config) {
  currentLevelConfig = config || LEVELS_BY_ID[selectedLevelId] || LEVEL_1_CONFIG;
  selectedLevelId = currentLevelConfig.id;
  levelState.levelId = currentLevelConfig.id;
  levelState.targets = [];
  levelState.targetReached = false;
  levelState.targetJustReachedTimer = 0;
  levelState.finishBlockedMessageTimer = 0;

  // Apply level-specific balance thresholds
  if (typeof setBalanceThresholds === "function" && currentLevelConfig.balanceThresholds) {
    setBalanceThresholds(currentLevelConfig.balanceThresholds);
  }

  // Apply starting friction mode
  if (typeof initFriction === "function" && currentLevelConfig.startingFrictionMode) {
    initFriction(currentLevelConfig.startingFrictionMode);
  }

  // Position all level targets along the active route geometry (including laneOffset)
  const rawTargets = Array.isArray(currentLevelConfig.targets)
    ? currentLevelConfig.targets
    : currentLevelConfig.target
    ? [currentLevelConfig.target]
    : [];

  if (route && route.totalLength > 0 && typeof sampleRouteAtDistance === "function") {
    for (let i = 0; i < rawTargets.length; i++) {
      const t = rawTargets[i];
      const branch = t.branch || "main";
      const sample =
        typeof sampleRouteForBranch === "function"
          ? sampleRouteForBranch(route, t.progress, branch)
          : sampleRouteAtDistance(route, t.progress * route.totalLength);
      const nx = -sample.ty;
      const ny = sample.tx;
      const offset = Number.isFinite(t.laneOffset) ? t.laneOffset : 0;

      levelState.targets.push({
        id: t.id || `t${i + 1}`,
        label: t.label || "TARGET",
        progress: t.progress,
        branch,
        laneOffset: offset,
        captureRadius: Number.isFinite(t.captureRadius) ? t.captureRadius : 22,
        x: sample.x + nx * offset,
        y: sample.y + ny * offset,
        reached: false,
        collectPulseTimer: 0,
      });
    }
  }
}

/**
 * Checks whether the cargo vessel's actual world position (including laneOffset
 * and tipping lateralOffset) has reached each target objective.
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

  for (let i = 0; i < levelState.targets.length; i++) {
    const t = levelState.targets[i];
    if (t.collectPulseTimer > 0) {
      t.collectPulseTimer = Math.max(0, t.collectPulseTimer - safeDelta * 1.15);
    }
  }

  if (
    levelState.targetReached ||
    !load ||
    !Number.isFinite(load.x) ||
    !Number.isFinite(load.y)
  ) {
    return;
  }

  // Compute actual cargo world coordinates including lane offset and tipping drift
  const laneOffset = Number.isFinite(load.laneOffset) ? load.laneOffset : 0;
  const tipOffset =
    typeof tippingState !== "undefined" && Number.isFinite(tippingState.lateralOffset)
      ? tippingState.lateralOffset
      : 0;
  const totalLateral = laneOffset + tipOffset;
  const nx = -Math.sin(load.rotation || 0);
  const ny = Math.cos(load.rotation || 0);
  const cargoX = load.x + nx * totalLateral;
  const cargoY = load.y + ny * totalLateral;

  let newlyReachedTarget = null;
  for (let i = 0; i < levelState.targets.length; i++) {
    const t = levelState.targets[i];
    if (t.reached) {
      continue;
    }
    if (
      (t.branch === "port" || t.branch === "center" || t.branch === "starboard") &&
      typeof load.branchChoice === "string" &&
      load.branchChoice !== t.branch
    ) {
      continue;
    }
    const dist = Math.hypot(cargoX - t.x, cargoY - t.y);
    if (dist <= t.captureRadius) {
      t.reached = true;
      t.collectPulseTimer = 1.0;
      newlyReachedTarget = t;
    }
  }

  const allReached =
    levelState.targets.length > 0 &&
    levelState.targets.every((t) => t.reached);
  levelState.targetReached = allReached;

  if (newlyReachedTarget) {
    levelState.targetJustReachedTimer = 2.0;
    if (typeof playAudioSfx === "function") {
      playAudioSfx("target");
    }
    if (typeof triggerScoringFeedback === "function") {
      const msg = allReached
        ? levelState.targets.length > 1
          ? "ALL TARGETS REACHED!"
          : "TARGET REACHED!"
        : `${newlyReachedTarget.label} REACHED!`;
      triggerScoringFeedback(msg, "#34d399");
    }
  }
}

/**
 * Draws all target beacons for the active level along the route.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawLevelTarget(ctx, time) {
  for (let i = 0; i < levelState.targets.length; i++) {
    const t = levelState.targets[i];
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) {
      continue;
    }

    const x = t.x;
    const y = t.y;
    const reached = t.reached;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.0 + i * 1.4);

    ctx.save();

    // Expanding collection confirmation ripple
    if (t.collectPulseTimer > 0) {
      const p = t.collectPulseTimer;
      const rippleR = 14 + (1 - p) * 26;
      ctx.strokeStyle = `rgba(52, 211, 153, ${(p * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, y, rippleR, 0, Math.PI * 2);
      ctx.stroke();
    }

    const glowRgb = reached ? "52, 211, 153" : "56, 189, 248";
    const halo = ctx.createRadialGradient(x, y, 4, x, y, 22 + (reached ? 0 : pulse * 3));
    halo.addColorStop(0, `rgba(${glowRgb}, ${reached ? 0.22 : 0.42})`);
    halo.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark backing ring so target stands out cleanly over storms/routes
    ctx.strokeStyle = "rgba(4, 11, 24, 0.88)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(x, y, 12.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = reached ? "#34d399" : "#38bdf8";
    ctx.lineWidth = 1.6;
    ctx.setLineDash(reached ? [] : [5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 12.5 + (reached ? 0 : pulse * 2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(8, 25, 47, 0.9)";
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = reached ? "#34d399" : "#fde047";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (reached) {
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 3.5, y);
      ctx.lineTo(x - 0.8, y + 2.8);
      ctx.lineTo(x + 4, y - 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const label = reached ? `${t.label} \u2713` : t.label;
    ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
    const pillW = ctx.measureText(label).width + 10;
    const pillH = 14;
    const pillY = y - 21;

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
}

/**
 * Draws a warning banner if the player reaches FINISH before collecting all targets.
 */
function drawLevelStatusHUD(ctx, viewWidth) {
  if (levelState.finishBlockedMessageTimer <= 0) {
    return;
  }

  ctx.save();
  const centerX = viewWidth * 0.5;
  const pillW = 266;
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

  const text =
    levelState.targets.length > 2
      ? `REACH ALL ${levelState.targets.length} TARGETS BEFORE FINISHING!`
      : levelState.targets.length > 1
      ? "REACH BOTH TARGETS BEFORE FINISHING!"
      : "REACH THE TARGET BEFORE FINISHING!";

  ctx.fillStyle = "#fde68a";
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, centerX, pillY + pillH * 0.5 + 0.5);

  ctx.restore();
}
