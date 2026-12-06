/**
 * Azimuth Needle Inclinometer - Phase 3: Full-Window Nautical Map Environment
 * Renders a full-viewport, HiDPI-aware ocean chart with proportional scaling,
 * bathymetric contours, naturally shaped islands, coastlines, rocky formations,
 * shallow-water reefs, buoy markers, compass rose, and title typography.
 */

// Core safe-area dimensions (all primary islands, compass, and title fit inside)
const SAFE_WIDTH = 800;
const SAFE_HEIGHT = 600;

// Maximum deltaTime (in seconds) to prevent large jumps if the tab loses focus
const MAX_DELTA_TIME = 0.1;

// Screen state constants
const SCREEN_TITLE = "title";
const SCREEN_ROUTE = "route";
const TRANSITION_SPEED = 3.2; // Fade speed (alpha units per second)

// Canvas, UI button, and rendering context references
let container = null;
let canvas = null;
let ctx = null;
let enterRouteBtn = null;
let backToMapBtn = null;
let levelSelectorEl = null;
let levelLockNoticeEl = null;
let levelLockNoticeTimeout = null;
let selectLevel1Btn = null;
let selectLevel2Btn = null;
let selectLevel3Btn = null;
let selectLevel4Btn = null;
let selectLevel5Btn = null;

// Active screen and smooth transition state
let currentScreen = SCREEN_TITLE;
let targetScreen = SCREEN_TITLE;
let transitionPhase = "idle"; // "idle" | "fadeOut" | "fadeIn"
let transitionAlpha = 0;

// Dynamic viewport state in virtual world units (updated on resize)
let viewWidth = SAFE_WIDTH;
let viewHeight = SAFE_HEIGHT;
let safeOffsetX = 0;
let safeOffsetY = 0;

// Timing state for the game loop
let lastTimestamp = null;
let animationFrameId = null;
let elapsedTime = 0;

// Pre-initialized atmospheric particles (normalized 0..1 coordinates for full-screen coverage)
const atmosphericMotes = createAtmosphericMotes(32);

// Natural island definitions (organic control points in SAFE_WIDTH x SAFE_HEIGHT space)
const ISLANDS = [
  {
    name: "Emerald Atoll",
    labelPos: { x: 145, y: 318 },
    points: [
      { x: 90, y: 210 },
      { x: 132, y: 184 },
      { x: 182, y: 196 },
      { x: 208, y: 232 },
      { x: 194, y: 274 },
      { x: 152, y: 294 },
      { x: 108, y: 282 },
      { x: 78, y: 248 },
    ],
    centroid: { x: 144, y: 240 },
    ridgeOffset: { x: -4, y: -4 },
  },
  {
    name: "Satellite Islet",
    labelPos: null,
    points: [
      { x: 198, y: 312 },
      { x: 222, y: 304 },
      { x: 234, y: 322 },
      { x: 220, y: 338 },
      { x: 196, y: 332 },
    ],
    centroid: { x: 214, y: 322 },
    ridgeOffset: { x: -2, y: -2 },
  },
  {
    name: "Beacon Cay",
    labelPos: { x: 676, y: 274 },
    points: [
      { x: 618, y: 176 },
      { x: 662, y: 154 },
      { x: 718, y: 162 },
      { x: 740, y: 198 },
      { x: 726, y: 238 },
      { x: 682, y: 252 },
      { x: 636, y: 236 },
      { x: 604, y: 208 },
    ],
    centroid: { x: 674, y: 204 },
    ridgeOffset: { x: -5, y: -4 },
  },
  {
    name: "Saffron Shoal",
    labelPos: { x: 664, y: 526 },
    points: [
      { x: 588, y: 420 },
      { x: 640, y: 392 },
      { x: 704, y: 400 },
      { x: 742, y: 438 },
      { x: 732, y: 484 },
      { x: 686, y: 506 },
      { x: 626, y: 496 },
      { x: 578, y: 462 },
    ],
    centroid: { x: 660, y: 450 },
    ridgeOffset: { x: -5, y: -5 },
  },
  {
    name: "Basalt Outcrop",
    labelPos: { x: 138, y: 522 },
    points: [
      { x: 88, y: 432 },
      { x: 132, y: 414 },
      { x: 174, y: 430 },
      { x: 184, y: 468 },
      { x: 156, y: 496 },
      { x: 108, y: 492 },
      { x: 78, y: 464 },
    ],
    centroid: { x: 132, y: 456 },
    ridgeOffset: { x: -3, y: -3 },
  },
];

// Small rocky formations & sea stacks
const ROCK_FORMATIONS = [
  { x: 268, y: 192, scale: 1.0, phase: 0.4 },
  { x: 536, y: 288, scale: 0.9, phase: 1.8 },
  { x: 546, y: 382, scale: 0.75, phase: 3.1 },
  { x: 248, y: 446, scale: 0.8, phase: 4.5 },
];

// Navigation buoy markers placed along navigable channels
const NAVIGATION_BUOYS = [
  { x: 294, y: 274, color: "#34d399", glow: "52, 211, 153", label: "B-1", phase: 0.2 },
  { x: 510, y: 218, color: "#f87171", glow: "248, 113, 113", label: "R-2", phase: 1.5 },
  { x: 518, y: 452, color: "#fbbf24", glow: "251, 191, 36", label: "C-3", phase: 2.7 },
  { x: 286, y: 398, color: "#38bdf8", glow: "56, 189, 248", label: "N-4", phase: 3.9 },
];

// Main switchback track control points in SAFE_WIDTH x SAFE_HEIGHT space
const SWITCHBACK_CONTROL_POINTS = [
  { x: 95, y: 544 },  // START: Southwest Channel
  { x: 250, y: 546 }, // South Strait
  { x: 338, y: 492 }, // Turn north past Basalt Outcrop
  { x: 292, y: 368 }, // Switchback bend 1
  { x: 252, y: 265 }, // Switchback bend 2 (west channel)
  { x: 335, y: 165 }, // Curve into Northern Strait
  { x: 465, y: 160 }, // Across Northern Basin
  { x: 562, y: 212 }, // Curve past Beacon Cay
  { x: 478, y: 294 }, // Switchback hairpin 3 (central-east)
  { x: 452, y: 398 }, // Southbound sweep
  { x: 518, y: 492 }, // Switchback bend 4 (around Saffron Shoal)
  { x: 638, y: 340 }, // East Channel approach
  { x: 728, y: 322 }, // FINISH: East Harbor
];

const TRACK_HALF_WIDTH = 22;

// Precomputed switchback route geometry (rebuilt per active level)
const ACTIVE_CONTROL_POINTS =
  typeof LEVEL_1_CONFIG !== "undefined" && LEVEL_1_CONFIG.routeControlPoints
    ? LEVEL_1_CONFIG.routeControlPoints
    : SWITCHBACK_CONTROL_POINTS;
const ACTIVE_TRACK_HALF_WIDTH =
  typeof LEVEL_1_CONFIG !== "undefined" && LEVEL_1_CONFIG.trackHalfWidth
    ? LEVEL_1_CONFIG.trackHalfWidth
    : TRACK_HALF_WIDTH;

let ROUTE_GEOMETRY = buildRouteGeometry(
  ACTIVE_CONTROL_POINTS,
  24,
  ACTIVE_TRACK_HALF_WIDTH
);

/**
 * Finds the closest centerline point to (x, y) and returns its normalized progress.
 */
function findClosestCenterlineProgress(route, x, y) {
  if (!route || !route.centerline || route.totalLength <= 0) {
    return 0;
  }
  let bestDistSq = Infinity;
  let bestDist = 0;
  for (let i = 0; i < route.centerline.length; i++) {
    const pt = route.centerline[i];
    const dx = pt.x - x;
    const dy = pt.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestDist = pt.distance;
    }
  }
  return bestDist / route.totalLength;
}

/**
 * Rebuilds ROUTE_GEOMETRY from the currently selected level configuration.
 */
function rebuildRouteForActiveLevel() {
  const cfg =
    typeof getActiveLevelConfig === "function" ? getActiveLevelConfig() : null;
  const points =
    cfg && cfg.routeControlPoints ? cfg.routeControlPoints : SWITCHBACK_CONTROL_POINTS;
  const halfW =
    cfg && Number.isFinite(cfg.trackHalfWidth)
      ? cfg.trackHalfWidth
      : TRACK_HALF_WIDTH;
  ROUTE_GEOMETRY = buildRouteGeometry(points, 24, halfW);

  if (
    cfg &&
    cfg.branchRoute &&
    Array.isArray(cfg.branchRoute.starboardControlPoints)
  ) {
    const stbdGeom = buildRouteGeometry(
      cfg.branchRoute.starboardControlPoints,
      24,
      halfW
    );
    const startProgress = findClosestCenterlineProgress(
      ROUTE_GEOMETRY,
      stbdGeom.startPoint.x,
      stbdGeom.startPoint.y
    );
    const endProgress = findClosestCenterlineProgress(
      ROUTE_GEOMETRY,
      stbdGeom.finishPoint.x,
      stbdGeom.finishPoint.y
    );
    ROUTE_GEOMETRY.starboardBranch = stbdGeom;
    ROUTE_GEOMETRY.centerBranch = Array.isArray(cfg.branchRoute.centerControlPoints)
      ? buildRouteGeometry(cfg.branchRoute.centerControlPoints, 24, halfW)
      : null;
    ROUTE_GEOMETRY.branchRoute = {
      ...cfg.branchRoute,
      startProgress,
      endProgress,
    };
  } else {
    ROUTE_GEOMETRY.starboardBranch = null;
    ROUTE_GEOMETRY.centerBranch = null;
    ROUTE_GEOMETRY.branchRoute = null;
  }
}

/**
 * Creates a fixed pool of subtle drifting atmospheric motes using normalized
 * 0..1 coordinates so they distribute evenly across any screen aspect ratio.
 *
 * @param {number} count - Number of motes to generate.
 * @returns {Array<Object>} Array of mote state objects.
 */
function createAtmosphericMotes(count) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    const isGold = i % 4 === 0;
    motes.push({
      nx: ((i * 97 + 43) % 800) / 800,
      ny: ((i * 71 + 29) % 600) / 600,
      radius: 0.9 + (i % 3) * 0.55,
      speedNormY: (4 + (i % 5) * 1.8) / 600,
      driftAmp: 6 + (i % 4) * 3,
      phase: i * 0.85,
      baseAlpha: isGold ? 0.22 : 0.16,
      color: isGold ? "245, 208, 97" : "103, 232, 249",
    });
  }
  return motes;
}

/**
 * Resizes the canvas to fill 100% of the browser viewport edge-to-edge while
 * computing a uniform scale so the core nautical map never stretches or crops.
 */
function resizeCanvas() {
  if (!container || !canvas) {
    return;
  }

  const viewportWidth = Math.max(container.clientWidth || window.innerWidth, 1);
  const viewportHeight = Math.max(container.clientHeight || window.innerHeight, 1);

  canvas.style.width = `${viewportWidth}px`;
  canvas.style.height = `${viewportHeight}px`;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(viewportWidth * dpr);
  canvas.height = Math.round(viewportHeight * dpr);

  // Uniform scale keeps proportions exact and ensures SAFE_WIDTH x SAFE_HEIGHT fits
  const uniformScale = Math.max(
    Math.min(viewportWidth / SAFE_WIDTH, viewportHeight / SAFE_HEIGHT),
    0.25
  );

  viewWidth = viewportWidth / uniformScale;
  viewHeight = viewportHeight / uniformScale;
  safeOffsetX = (viewWidth - SAFE_WIDTH) * 0.5;
  safeOffsetY = (viewHeight - SAFE_HEIGHT) * 0.5;

  // Keep ENTER ROUTE centered in the clear gap between subtitle (y=109) and compass (y=181)
  const enterBtnTopPx = (safeOffsetY + 139) * uniformScale;
  container.style.setProperty("--enter-btn-top", `${enterBtnTopPx.toFixed(1)}px`);
}

/**
 * Shows the appropriate navigation button for the active screen.
 */
function syncScreenButtons() {
  if (enterRouteBtn) {
    const showEnter = currentScreen === SCREEN_TITLE && transitionPhase === "idle";
    enterRouteBtn.classList.toggle("is-hidden", !showEnter);
  }
  if (backToMapBtn) {
    const showBack = currentScreen === SCREEN_ROUTE && transitionPhase === "idle";
    backToMapBtn.classList.toggle("is-hidden", !showBack);
  }
  if (levelSelectorEl) {
    const showSelector = currentScreen === SCREEN_TITLE && transitionPhase === "idle";
    levelSelectorEl.classList.toggle("is-hidden", !showSelector);
    if (showSelector) {
      syncLevelSelectorUI();
    } else if (typeof hideLockedLevelNotice === "function") {
      hideLockedLevelNotice();
    }
  }
  const audioPanelEl = document.getElementById("audio-panel");
  if (audioPanelEl && transitionPhase !== "idle") {
    audioPanelEl.classList.add("is-hidden");
  }
}

const LEVEL_SELECTOR_LABELS = {
  1: "LVL 1 \u2022 CALM HARBOR",
  2: "LVL 2 \u2022 DIVIDED CURRENTS",
  3: "LVL 3 \u2022 NARROW PASSAGES",
  4: "LVL 4 \u2022 FORKED TIDES",
  5: "LVL 5 \u2022 TEMPEST CROWN",
};

function hideLockedLevelNotice() {
  if (levelLockNoticeTimeout !== null) {
    window.clearTimeout(levelLockNoticeTimeout);
    levelLockNoticeTimeout = null;
  }
  if (levelLockNoticeEl) {
    levelLockNoticeEl.classList.add("is-hidden");
  }
}

function showLockedLevelNotice(levelId) {
  if (!levelLockNoticeEl) {
    return;
  }
  const prevId = Math.max(1, levelId - 1);
  levelLockNoticeEl.textContent = `Complete Chart 0${prevId} to unlock Chart 0${levelId}.`;
  levelLockNoticeEl.classList.remove("is-hidden");
  if (levelLockNoticeTimeout !== null) {
    window.clearTimeout(levelLockNoticeTimeout);
  }
  levelLockNoticeTimeout = window.setTimeout(() => {
    hideLockedLevelNotice();
  }, 2600);
}

/**
 * Updates lock, completion, and active styling for all five level selector pills.
 */
function syncLevelSelectorUI() {
  const buttons = [
    { id: 1, el: selectLevel1Btn },
    { id: 2, el: selectLevel2Btn },
    { id: 3, el: selectLevel3Btn },
    { id: 4, el: selectLevel4Btn },
    { id: 5, el: selectLevel5Btn },
  ];
  const activeId =
    typeof selectedLevelId === "number" ? selectedLevelId : 1;

  for (let i = 0; i < buttons.length; i++) {
    const { id, el } = buttons[i];
    if (!el) continue;
    const unlocked =
      typeof isLevelUnlocked === "function" ? isLevelUnlocked(id) : id === 1;
    const completed =
      typeof isLevelCompleted === "function" ? isLevelCompleted(id) : false;
    const baseLabel = LEVEL_SELECTOR_LABELS[id] || `LVL ${id}`;

    el.textContent = !unlocked
      ? `\uD83D\uDD12 ${baseLabel}`
      : completed
      ? `\u2713 ${baseLabel}`
      : baseLabel;
    el.classList.toggle("is-active", unlocked && activeId === id);
    el.classList.toggle("is-locked", !unlocked);
    el.classList.toggle("is-completed", completed);
    el.setAttribute("aria-disabled", unlocked ? "false" : "true");
  }
}

/**
 * Updates active level selector pill styling and selects the level config
 * if the requested level is unlocked.
 *
 * @param {number} levelId - 1..5.
 */
function handleLevelSelect(levelId) {
  if (typeof isLevelUnlocked === "function" && !isLevelUnlocked(levelId)) {
    showLockedLevelNotice(levelId);
    return;
  }
  hideLockedLevelNotice();
  if (typeof selectLevel === "function") {
    selectLevel(levelId);
  }
  syncLevelSelectorUI();
}

/**
 * Resets all gameplay systems for a fresh Route Screen run (score, timer, load,
 * balance, tipping, collisions, and storms) using the currently selected level.
 */
function resetRouteRun() {
  rebuildRouteForActiveLevel();
  const activeCfg =
    typeof getActiveLevelConfig === "function"
      ? getActiveLevelConfig()
      : typeof LEVEL_1_CONFIG !== "undefined"
      ? LEVEL_1_CONFIG
      : undefined;

  if (typeof resetControlInputs === "function") {
    resetControlInputs();
  }
  if (typeof initInclinometer === "function") {
    initInclinometer(0);
    if (typeof inclinometerState !== "undefined") {
      inclinometerState.demoMode = false;
    }
  }
  if (typeof initBalanceSystem === "function") {
    initBalanceSystem(0);
    if (typeof balanceState !== "undefined") {
      balanceState.testMode = false;
    }
  }
  if (typeof initLoad === "function") {
    initLoad(ROUTE_GEOMETRY);
  }
  if (typeof initStorms === "function") {
    initStorms(ROUTE_GEOMETRY);
  }
  if (typeof initTipping === "function") {
    initTipping();
  }
  if (typeof initCollisions === "function") {
    initCollisions();
  }
  if (typeof initLevel === "function") {
    initLevel(ROUTE_GEOMETRY, activeCfg);
  }
  if (typeof setAudioLevelMood === "function" && activeCfg) {
    setAudioLevelMood(activeCfg.id, { inTempestEye: false });
  }
  if (typeof initCurrents === "function") {
    initCurrents(ROUTE_GEOMETRY);
  }
  if (typeof initSeaHazards === "function") {
    initSeaHazards(ROUTE_GEOMETRY);
  }
  if (typeof initPassageEvents === "function") {
    initPassageEvents(ROUTE_GEOMETRY);
  }
  if (typeof initFinalVictory === "function") {
    initFinalVictory();
  }
  if (typeof startScoringRun === "function") {
    startScoringRun();
  }
}

/**
 * Initiates a smooth fade transition to the requested screen ("title" or "route").
 *
 * @param {string} nextScreen - Target screen identifier.
 */
function switchScreen(nextScreen) {
  if (nextScreen === currentScreen && transitionPhase === "idle") {
    return;
  }
  if (typeof resetControlInputs === "function") {
    resetControlInputs();
  }
  if (nextScreen === SCREEN_TITLE && typeof stopScoringRun === "function") {
    stopScoringRun();
  }
  targetScreen = nextScreen;
  transitionPhase = "fadeOut";
  syncScreenButtons();
}

/**
 * Updates subtle ambient animations and screen transitions using deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function update(deltaTime) {
  elapsedTime += deltaTime;

  for (let i = 0; i < atmosphericMotes.length; i++) {
    const mote = atmosphericMotes[i];
    mote.ny -= mote.speedNormY * deltaTime;
    if (mote.ny < -0.02) {
      mote.ny = 1.02;
    }
  }

  // Smooth fade transition between "title" and "route" screens
  if (transitionPhase === "fadeOut") {
    transitionAlpha = Math.min(transitionAlpha + TRANSITION_SPEED * deltaTime, 1);
    if (transitionAlpha >= 1) {
      currentScreen = targetScreen;
      if (currentScreen === SCREEN_ROUTE) {
        resetRouteRun();
      }
      if (typeof setAudioScreenState === "function") {
        setAudioScreenState(currentScreen);
      }
      transitionPhase = "fadeIn";
    }
  } else if (transitionPhase === "fadeIn") {
    transitionAlpha = Math.max(transitionAlpha - TRANSITION_SPEED * deltaTime, 0);
    if (transitionAlpha <= 0) {
      transitionPhase = "idle";
      syncScreenButtons();
    }
  }

  // Update gameplay systems on Route Screen (frozen once voyage is complete)
  const isRunFinished =
    typeof scoringState !== "undefined" && Boolean(scoringState.runFinished);

  if (currentScreen === SCREEN_ROUTE && !isRunFinished) {
    if (typeof updateControls === "function") {
      updateControls(deltaTime);
    }
    if (typeof updateFriction === "function") {
      updateFriction(deltaTime);
    }
    if (transitionPhase === "idle" && typeof updateLoad === "function") {
      updateLoad(deltaTime, ROUTE_GEOMETRY);
    }
    const stormsActive =
      typeof currentLevelConfig === "undefined" ||
      currentLevelConfig.stormsEnabled !== false;

    if (
      stormsActive &&
      transitionPhase === "idle" &&
      typeof updateStorms === "function" &&
      typeof loadState !== "undefined" &&
      typeof balanceState !== "undefined"
    ) {
      updateStorms(deltaTime, ROUTE_GEOMETRY, loadState, balanceState);
    }
    if (
      transitionPhase === "idle" &&
      typeof updateCurrents === "function" &&
      typeof loadState !== "undefined" &&
      typeof balanceState !== "undefined"
    ) {
      updateCurrents(deltaTime, loadState, balanceState);
    }
    if (
      transitionPhase === "idle" &&
      typeof updateSeaHazards === "function" &&
      typeof loadState !== "undefined" &&
      typeof balanceState !== "undefined"
    ) {
      updateSeaHazards(deltaTime, ROUTE_GEOMETRY, loadState, balanceState);
    }
    if (
      transitionPhase === "idle" &&
      typeof updatePassageEvents === "function" &&
      typeof loadState !== "undefined"
    ) {
      updatePassageEvents(deltaTime, loadState, ROUTE_GEOMETRY);
    }
    if (
      transitionPhase === "idle" &&
      typeof updateLevelObjective === "function" &&
      typeof loadState !== "undefined"
    ) {
      updateLevelObjective(deltaTime, loadState);
    }
    if (
      transitionPhase === "idle" &&
      typeof updateTippingMechanics === "function" &&
      typeof balanceState !== "undefined"
    ) {
      updateTippingMechanics(deltaTime, balanceState);
    }
    if (
      transitionPhase === "idle" &&
      typeof checkRouteBoundaryCollision === "function" &&
      typeof loadState !== "undefined"
    ) {
      const laneOffset =
        typeof loadState.laneOffset === "number" ? loadState.laneOffset : 0;
      const tipOffset =
        typeof tippingState !== "undefined" ? tippingState.lateralOffset : 0;
      checkRouteBoundaryCollision(ROUTE_GEOMETRY, loadState, laneOffset + tipOffset);
    }
    if (
      transitionPhase === "idle" &&
      typeof updateScoring === "function" &&
      typeof loadState !== "undefined" &&
      typeof balanceState !== "undefined"
    ) {
      updateScoring(
        deltaTime,
        loadState,
        balanceState,
        typeof collisionState !== "undefined" ? collisionState : null,
        typeof tippingState !== "undefined" ? tippingState : null
      );
    }
    if (typeof updateInclinometer === "function") {
      updateInclinometer(deltaTime);
    }
    if (typeof updateBalanceSystem === "function") {
      updateBalanceSystem(deltaTime);
    }
    if (
      typeof setAudioLevelMood === "function" &&
      typeof currentLevelConfig !== "undefined"
    ) {
      setAudioLevelMood(currentLevelConfig.id, {
        inTempestEye: Boolean(
          typeof stormSystemState !== "undefined" && stormSystemState.inTempestEye
        ),
      });
    }
  }

  if (currentScreen === SCREEN_ROUTE && typeof updateFinalVictory === "function") {
    updateFinalVictory(deltaTime);
  }
}

/**
 * Traces a smooth closed organic curve through an array of {x, y} points
 * using midpoint quadratic Bezier interpolation.
 *
 * @param {Array<{x: number, y: number}>} points - Polygon control vertices.
 */
function traceSmoothClosedPath(points) {
  const len = points.length;
  if (len < 3) {
    return;
  }

  const firstMidX = (points[len - 1].x + points[0].x) * 0.5;
  const firstMidY = (points[len - 1].y + points[0].y) * 0.5;

  ctx.beginPath();
  ctx.moveTo(firstMidX, firstMidY);

  for (let i = 0; i < len; i++) {
    const curr = points[i];
    const next = points[(i + 1) % len];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

/**
 * Returns a scaled copy of island points relative to its centroid.
 *
 * @param {Array<{x: number, y: number}>} points - Original vertices.
 * @param {{x: number, y: number}} center - Scaling origin.
 * @param {number} factor - Scale multiplier.
 * @param {number} offsetX - Optional X shift.
 * @param {number} offsetY - Optional Y shift.
 * @returns {Array<{x: number, y: number}>} Scaled vertices.
 */
function scalePointsFromCenter(points, center, factor, offsetX = 0, offsetY = 0) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    result.push({
      x: center.x + (points[i].x - center.x) * factor + offsetX,
      y: center.y + (points[i].y - center.y) * factor + offsetY,
    });
  }
  return result;
}

/**
 * Draws the layered deep-navy and midnight-blue ocean background across
 * the entire full-window viewport, with submarine basins and edge vignette.
 *
 * @param {number} time - Elapsed animation time in seconds.
 * @param {number} width - Full virtual viewport width.
 * @param {number} height - Full virtual viewport height.
 */
function drawOceanBackground(time, width, height) {
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, "#040b18");
  baseGrad.addColorStop(0.35, "#071830");
  baseGrad.addColorStop(0.7, "#0a2240");
  baseGrad.addColorStop(1, "#051124");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  const centerX = width * 0.5;
  const centerY = height * 0.5;

  // Deep ocean trench & basin shading for rich depth across the full screen
  const basins = [
    { x: centerX, y: centerY + 30, r: Math.max(width, height) * 0.36, color: "rgba(14, 116, 144, 0.14)" },
    { x: centerX - 60, y: height * 0.3, r: 220, color: "rgba(3, 10, 24, 0.32)" },
    { x: centerX + 40, y: height * 0.82, r: 240, color: "rgba(3, 12, 28, 0.28)" },
  ];
  for (let i = 0; i < basins.length; i++) {
    const b = basins[i];
    const g = ctx.createRadialGradient(b.x, b.y, 12, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, "rgba(4, 11, 24, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // Soft pulsing turquoise/cyan ambient glow behind the central sea channel
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.7);
  const centerGlow = ctx.createRadialGradient(
    centerX,
    safeOffsetY + SAFE_HEIGHT * 0.57,
    20,
    centerX,
    safeOffsetY + SAFE_HEIGHT * 0.57,
    340
  );
  centerGlow.addColorStop(0, `rgba(34, 211, 238, ${0.11 + pulse * 0.035})`);
  centerGlow.addColorStop(0.5, `rgba(20, 184, 166, ${0.06 + pulse * 0.02})`);
  centerGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle edge vignette across the full viewport
  const outerR = Math.hypot(width, height) * 0.58;
  const vignette = ctx.createRadialGradient(
    centerX,
    centerY,
    Math.min(width, height) * 0.32,
    centerX,
    centerY,
    outerR
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(2, 6, 14, 0.5)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draws the nautical latitude/longitude grid, intersection crosshairs,
 * radiating rhumb lines, and coordinate markings across the full viewport.
 *
 * @param {number} width - Full virtual viewport width.
 * @param {number} height - Full virtual viewport height.
 * @param {number} offsetX - Horizontal safe-area offset.
 * @param {number} offsetY - Vertical safe-area offset.
 */
function drawCartographyGrid(width, height, offsetX, offsetY) {
  const stepX = 80;
  const stepY = 75;
  const startX = ((offsetX % stepX) + stepX) % stepX;
  const startY = ((offsetY % stepY) + stepY) % stepY;

  ctx.save();
  ctx.strokeStyle = "rgba(125, 211, 252, 0.065)";
  ctx.lineWidth = 1;

  for (let x = startX; x < width; x += stepX) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = startY; y < height; y += stepY) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Cartographic crosshairs at grid intersections
  ctx.strokeStyle = "rgba(186, 230, 253, 0.14)";
  for (let x = startX; x < width; x += stepX) {
    for (let y = startY; y < height; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y);
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x, y + 3);
      ctx.stroke();
    }
  }

  // Faint rhumb lines radiating from the compass rose center to viewport edges
  const cx = offsetX + SAFE_WIDTH * 0.5;
  const cy = offsetY + SAFE_HEIGHT * 0.58;
  const maxRay = Math.hypot(width, height);
  ctx.strokeStyle = "rgba(212, 175, 55, 0.05)";
  ctx.setLineDash([4, 8]);
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 55, cy + Math.sin(angle) * 55);
    ctx.lineTo(cx + Math.cos(angle) * maxRay, cy + Math.sin(angle) * maxRay);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Latitude & longitude coordinate labels along the viewport edges
  ctx.fillStyle = "rgba(148, 210, 235, 0.36)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const latLabels = ["60\u00B0N", "45\u00B0N", "30\u00B0N", "15\u00B0N", "00\u00B0", "15\u00B0S", "30\u00B0S", "45\u00B0S"];
  let latIdx = 0;
  for (let y = startY; y < height - 24 && latIdx < latLabels.length; y += stepY) {
    if (y > 24) {
      ctx.fillText(latLabels[latIdx], 12, y - 8);
    }
    latIdx++;
  }

  ctx.textAlign = "center";
  const lonLabels = ["150\u00B0W", "120\u00B0W", "090\u00B0W", "060\u00B0W", "030\u00B0W", "000\u00B0", "030\u00B0E", "060\u00B0E", "090\u00B0E"];
  let lonIdx = 0;
  for (let x = startX; x < width - 32 && lonIdx < lonLabels.length; x += stepX) {
    if (x > 40) {
      ctx.fillText(lonLabels[lonIdx], x, height - 14);
    }
    lonIdx++;
  }

  ctx.restore();
}

/**
 * Draws organic bathymetric depth contour lines spanning the full ocean width.
 *
 * @param {number} time - Elapsed animation time in seconds.
 * @param {number} width - Full virtual viewport width.
 * @param {number} offsetY - Vertical safe-area offset.
 */
function drawContourLines(time, width, offsetY) {
  ctx.save();
  const contourSets = [
    { baseY: offsetY + 195, amp1: 16, amp2: 8, freq: 0.0085, color: "rgba(56, 189, 248, 0.075)", phase: 0 },
    { baseY: offsetY + 225, amp1: 20, amp2: 10, freq: 0.0078, color: "rgba(45, 212, 191, 0.06)", phase: 0.9 },
    { baseY: offsetY + 365, amp1: 18, amp2: 9, freq: 0.0088, color: "rgba(45, 212, 191, 0.065)", phase: 2.1 },
    { baseY: offsetY + 400, amp1: 22, amp2: 11, freq: 0.008, color: "rgba(56, 189, 248, 0.06)", phase: 2.9 },
  ];

  ctx.lineWidth = 1;
  for (let c = 0; c < contourSets.length; c++) {
    const set = contourSets[c];
    ctx.strokeStyle = set.color;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 14) {
      const y =
        set.baseY +
        Math.sin(x * set.freq + set.phase + time * 0.1) * set.amp1 +
        Math.cos(x * set.freq * 1.9 - set.phase) * set.amp2;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws subtle animated ocean surface wave ribbons across the full viewport width.
 *
 * @param {number} time - Elapsed animation time in seconds.
 * @param {number} width - Full virtual viewport width.
 * @param {number} height - Full virtual viewport height.
 */
function drawOceanWaves(time, width, height) {
  ctx.save();
  const waves = [
    {
      y: height - 114,
      amp: 7,
      wavelength: 0.015,
      speed: 0.75,
      fill: "rgba(14, 116, 144, 0.08)",
      crest: "rgba(103, 232, 249, 0.11)",
    },
    {
      y: height - 78,
      amp: 9,
      wavelength: 0.012,
      speed: -0.55,
      fill: "rgba(8, 145, 178, 0.09)",
      crest: "rgba(56, 189, 248, 0.12)",
    },
    {
      y: height - 46,
      amp: 6,
      wavelength: 0.018,
      speed: 0.9,
      fill: "rgba(6, 78, 115, 0.14)",
      crest: "rgba(165, 243, 252, 0.10)",
    },
  ];

  for (let w = 0; w < waves.length; w++) {
    const wave = waves[w];

    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      const y =
        wave.y +
        Math.sin(x * wave.wavelength + time * wave.speed) * wave.amp +
        Math.cos(x * wave.wavelength * 0.5 - time * wave.speed * 0.6) * (wave.amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = wave.fill;
    ctx.fill();

    ctx.beginPath();
    for (let x = 0; x <= width; x += 12) {
      const y =
        wave.y +
        Math.sin(x * wave.wavelength + time * wave.speed) * wave.amp +
        Math.cos(x * wave.wavelength * 0.5 - time * wave.speed * 0.6) * (wave.amp * 0.4);
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = wave.crest;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Subtle short open-water current ripples in the central sea
  ctx.strokeStyle = "rgba(125, 211, 252, 0.12)";
  ctx.lineWidth = 1;
  const ripplePositions = [
    { x: safeOffsetX + 325, y: safeOffsetY + 235 },
    { x: safeOffsetX + 472, y: safeOffsetY + 255 },
    { x: safeOffsetX + 312, y: safeOffsetY + 455 },
    { x: safeOffsetX + 486, y: safeOffsetY + 428 },
  ];
  for (let i = 0; i < ripplePositions.length; i++) {
    const rp = ripplePositions[i];
    const drift = Math.sin(time * 0.8 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(rp.x - 14 + drift, rp.y);
    ctx.quadraticCurveTo(rp.x + drift, rp.y - 3, rp.x + 14 + drift, rp.y);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws turquoise shallow-water reef halos and gently animated surf rings
 * around each island.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawShallowWaterRegions(time) {
  ctx.save();
  for (let i = 0; i < ISLANDS.length; i++) {
    const island = ISLANDS[i];
    const surfPulse = Math.sin(time * 1.3 + i * 1.1) * 0.025;

    const outerShoal = scalePointsFromCenter(island.points, island.centroid, 1.34 + surfPulse);
    traceSmoothClosedPath(outerShoal);
    ctx.fillStyle = "rgba(20, 184, 166, 0.11)";
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.13)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    const innerShoal = scalePointsFromCenter(island.points, island.centroid, 1.16 + surfPulse * 0.6);
    traceSmoothClosedPath(innerShoal);
    ctx.fillStyle = "rgba(34, 211, 238, 0.13)";
    ctx.fill();

    const surfRing = scalePointsFromCenter(island.points, island.centroid, 1.05 + surfPulse * 0.35);
    traceSmoothClosedPath(surfRing);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a single naturally shaped island with sandy beach, coastal shadow,
 * terrain foliage, and layered elevation shading.
 *
 * @param {Object} island - Island definition object.
 */
function drawIsland(island) {
  ctx.save();

  ctx.shadowColor = "rgba(2, 6, 18, 0.55)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;

  traceSmoothClosedPath(island.points);
  const sandGrad = ctx.createLinearGradient(
    island.centroid.x - 50,
    island.centroid.y - 50,
    island.centroid.x + 50,
    island.centroid.y + 50
  );
  sandGrad.addColorStop(0, "#e3cfa3");
  sandGrad.addColorStop(0.6, "#c8ad7a");
  sandGrad.addColorStop(1, "#9a7f52");
  ctx.fillStyle = sandGrad;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = "rgba(245, 222, 179, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const midTier = scalePointsFromCenter(island.points, island.centroid, 0.84);
  traceSmoothClosedPath(midTier);
  const landGrad = ctx.createLinearGradient(
    island.centroid.x - 40,
    island.centroid.y - 40,
    island.centroid.x + 40,
    island.centroid.y + 40
  );
  landGrad.addColorStop(0, "#3b7d65");
  landGrad.addColorStop(0.6, "#275948");
  landGrad.addColorStop(1, "#193c32");
  ctx.fillStyle = landGrad;
  ctx.fill();

  const highTier = scalePointsFromCenter(
    island.points,
    island.centroid,
    0.52,
    island.ridgeOffset.x,
    island.ridgeOffset.y
  );
  traceSmoothClosedPath(highTier);
  ctx.fillStyle = "rgba(82, 148, 118, 0.55)";
  ctx.fill();
  ctx.strokeStyle = "rgba(167, 243, 208, 0.22)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const peakTier = scalePointsFromCenter(
    island.points,
    island.centroid,
    0.26,
    island.ridgeOffset.x * 1.4,
    island.ridgeOffset.y * 1.4
  );
  traceSmoothClosedPath(peakTier);
  ctx.fillStyle = "rgba(134, 198, 165, 0.38)";
  ctx.fill();

  if (island.labelPos) {
    ctx.fillStyle = "rgba(226, 232, 240, 0.52)";
    ctx.font = 'italic 500 9.5px Georgia, "Times New Roman", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(island.name, island.labelPos.x, island.labelPos.y);
  }

  ctx.restore();
}

/**
 * Draws all islands and coastlines in the nautical map.
 */
function drawIslandsAndCoastlines() {
  for (let i = 0; i < ISLANDS.length; i++) {
    drawIsland(ISLANDS[i]);
  }
}

/**
 * Draws small jagged rocky formations with shallow reef halos and surf rings.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawRockyFormations(time) {
  ctx.save();
  for (let i = 0; i < ROCK_FORMATIONS.length; i++) {
    const rock = ROCK_FORMATIONS[i];
    const s = rock.scale;
    const surfRadius = (16 + Math.sin(time * 1.5 + rock.phase) * 1.5) * s;

    ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, surfRadius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, surfRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#3f4c5c";
    ctx.beginPath();
    ctx.moveTo(rock.x - 9 * s, rock.y + 4 * s);
    ctx.lineTo(rock.x - 4 * s, rock.y - 8 * s);
    ctx.lineTo(rock.x + 5 * s, rock.y - 6 * s);
    ctx.lineTo(rock.x + 10 * s, rock.y + 3 * s);
    ctx.lineTo(rock.x + 2 * s, rock.y + 8 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#6b7c93";
    ctx.beginPath();
    ctx.moveTo(rock.x - 9 * s, rock.y + 4 * s);
    ctx.lineTo(rock.x - 4 * s, rock.y - 8 * s);
    ctx.lineTo(rock.x + 5 * s, rock.y - 6 * s);
    ctx.lineTo(rock.x, rock.y + 1 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#4b5a6d";
    ctx.beginPath();
    ctx.moveTo(rock.x + 9 * s, rock.y + 6 * s);
    ctx.lineTo(rock.x + 13 * s, rock.y + 1 * s);
    ctx.lineTo(rock.x + 16 * s, rock.y + 6 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws nautical depth soundings, sea-lane annotations, and subtle chart symbols.
 */
function drawNauticalChartDetails() {
  ctx.save();

  const soundings = [
    { x: 248, y: 245, depth: "18m" },
    { x: 334, y: 192, depth: "145m" },
    { x: 468, y: 194, depth: "160m" },
    { x: 562, y: 232, depth: "24m" },
    { x: 342, y: 486, depth: "210m" },
    { x: 466, y: 492, depth: "185m" },
    { x: 544, y: 445, depth: "28m" },
    { x: 222, y: 382, depth: "32m" },
  ];

  ctx.fillStyle = "rgba(148, 210, 235, 0.38)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < soundings.length; i++) {
    ctx.fillText(soundings[i].depth, soundings[i].x, soundings[i].y);
  }

  ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
  ctx.font = 'italic 500 10px Georgia, "Times New Roman", serif';
  ctx.fillText("NORTHERN BASIN", 400, 166);
  ctx.fillText("ABYSSAL CHANNEL", 400, 526);

  ctx.strokeStyle = "rgba(245, 208, 97, 0.35)";
  ctx.lineWidth = 1;
  const markers = [
    { x: 268, y: 168 },
    { x: 536, y: 264 },
  ];
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    ctx.beginPath();
    ctx.moveTo(m.x - 4, m.y);
    ctx.lineTo(m.x + 4, m.y);
    ctx.moveTo(m.x, m.y - 4);
    ctx.lineTo(m.x, m.y + 4);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws small animated navigation buoy markers with soft beacon pulses.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawNavigationBuoys(time) {
  ctx.save();
  for (let i = 0; i < NAVIGATION_BUOYS.length; i++) {
    const buoy = NAVIGATION_BUOYS[i];
    const bobY = Math.sin(time * 2.0 + buoy.phase) * 1.4;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + buoy.phase);
    const bx = buoy.x;
    const by = buoy.y + bobY;

    const halo = ctx.createRadialGradient(bx, by - 4, 1, bx, by - 4, 13 + pulse * 4);
    halo.addColorStop(0, `rgba(${buoy.glow}, ${0.35 + pulse * 0.2})`);
    halo.addColorStop(1, `rgba(${buoy.glow}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by - 4, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.26)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(bx, buoy.y + 3, 6.5, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(bx - 4, buoy.y + 2);
    ctx.lineTo(bx - 2, by - 5);
    ctx.lineTo(bx + 2, by - 5);
    ctx.lineTo(bx + 4, buoy.y + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = buoy.color;
    ctx.beginPath();
    ctx.arc(bx, by - 6, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(226, 232, 240, 0.42)";
    ctx.font = '500 8px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(buoy.label, bx, buoy.y + 7);
  }
  ctx.restore();
}

/**
 * Draws gentle drifting cyan and gold atmospheric motes across the full viewport.
 *
 * @param {number} time - Elapsed animation time in seconds.
 * @param {number} width - Full virtual viewport width.
 * @param {number} height - Full virtual viewport height.
 */
function drawAtmosphericMotes(time, width, height) {
  ctx.save();
  for (let i = 0; i < atmosphericMotes.length; i++) {
    const mote = atmosphericMotes[i];
    const x = mote.nx * width + Math.sin(time * 0.6 + mote.phase) * mote.driftAmp;
    const y = mote.ny * height;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + mote.phase);
    const alpha = mote.baseAlpha * twinkle;

    ctx.fillStyle = `rgba(${mote.color}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, mote.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a single faceted compass star point (split light/dark gold halves).
 */
function drawCompassPoint(cx, cy, angle, length, halfWidth, lightColor, darkColor) {
  const tipX = cx + Math.cos(angle) * length;
  const tipY = cy + Math.sin(angle) * length;
  const leftX = cx + Math.cos(angle - Math.PI / 2) * halfWidth;
  const leftY = cy + Math.sin(angle - Math.PI / 2) * halfWidth;
  const rightX = cx + Math.cos(angle + Math.PI / 2) * halfWidth;
  const rightY = cy + Math.sin(angle + Math.PI / 2) * halfWidth;

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(leftX, leftY);
  ctx.closePath();
  ctx.fillStyle = lightColor;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fillStyle = darkColor;
  ctx.fill();
}

/**
 * Draws the ornate nautical compass rose integrated into the central sea channel.
 */
function drawCompassRose(cx, cy, radius, time) {
  ctx.save();

  const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.15);
  halo.addColorStop(0, "rgba(212, 175, 55, 0.08)");
  halo.addColorStop(0.6, "rgba(34, 211, 238, 0.05)");
  halo.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(212, 175, 55, 0.24)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(212, 175, 55, 0.18)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.03);
  ctx.strokeStyle = "rgba(103, 232, 249, 0.15)";
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMedium = deg % 10 === 0;
    const innerR = isMajor ? radius * 0.87 : isMedium ? radius * 0.91 : radius * 0.94;
    const outerR = radius * 0.985;

    ctx.strokeStyle = isMajor
      ? "rgba(245, 208, 97, 0.36)"
      : "rgba(148, 210, 235, 0.18)";
    ctx.lineWidth = isMajor ? 1.3 : 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.stroke();
  }

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.5,
      radius * 0.045,
      "rgba(125, 211, 252, 0.18)",
      "rgba(30, 58, 138, 0.22)"
    );
  }

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.68,
      radius * 0.075,
      "rgba(245, 208, 97, 0.28)",
      "rgba(146, 64, 14, 0.26)"
    );
  }

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 - Math.PI / 2;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.86,
      radius * 0.105,
      "rgba(253, 224, 71, 0.42)",
      "rgba(180, 83, 9, 0.36)"
    );
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8, 25, 47, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 208, 97, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(253, 224, 71, 0.65)";
  ctx.fill();

  const cardinals = [
    { label: "N", angle: -Math.PI / 2 },
    { label: "E", angle: 0 },
    { label: "S", angle: Math.PI / 2 },
    { label: "W", angle: Math.PI },
  ];
  ctx.fillStyle = "rgba(245, 208, 97, 0.52)";
  ctx.font = '700 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < cardinals.length; i++) {
    const item = cardinals[i];
    const dist = radius * 1.13;
    ctx.fillText(
      item.label,
      cx + Math.cos(item.angle) * dist,
      cy + Math.sin(item.angle) * dist
    );
  }

  ctx.restore();
}

/**
 * Draws subtle full-viewport cartographic corner accents, scale bar,
 * and chart projection tag without an enclosing outer box border.
 *
 * @param {number} width - Full virtual viewport width.
 * @param {number} height - Full virtual viewport height.
 */
function drawCartographicDetailsOverlay(width, height) {
  ctx.save();

  // Subtle corner ornaments tucked near viewport edges
  const pad = 16;
  const corners = [
    [pad, pad, 1, 1],
    [width - pad, pad, -1, 1],
    [pad, height - pad, 1, -1],
    [width - pad, height - pad, -1, -1],
  ];
  ctx.strokeStyle = "rgba(245, 208, 97, 0.45)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < corners.length; i++) {
    const [x, y, dx, dy] = corners[i];
    ctx.beginPath();
    ctx.moveTo(x, y + dy * 16);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * 16, y);
    ctx.stroke();

    ctx.fillStyle = "rgba(245, 208, 97, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x + dx * 8, y + dy * 4);
    ctx.lineTo(x + dx * 12, y + dy * 8);
    ctx.lineTo(x + dx * 8, y + dy * 12);
    ctx.lineTo(x + dx * 4, y + dy * 8);
    ctx.closePath();
    ctx.fill();
  }

  // Bottom-left nautical scale bar
  const scaleX = 28;
  const scaleY = height - 26;
  ctx.strokeStyle = "rgba(212, 175, 55, 0.42)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(scaleX, scaleY);
  ctx.lineTo(scaleX + 90, scaleY);
  ctx.moveTo(scaleX, scaleY - 4);
  ctx.lineTo(scaleX, scaleY + 4);
  ctx.moveTo(scaleX + 45, scaleY - 3);
  ctx.lineTo(scaleX + 45, scaleY + 3);
  ctx.moveTo(scaleX + 90, scaleY - 4);
  ctx.lineTo(scaleX + 90, scaleY + 4);
  ctx.stroke();

  ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText("0          50         100 NM", scaleX, scaleY - 6);

  // Bottom-right subtle chart reference tag
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(245, 208, 97, 0.45)";
  ctx.fillText("MERCATOR PROJECTION \u2022 CHART 01", width - 28, scaleY - 2);

  ctx.restore();
}

/**
 * Evaluates a point on a Catmull-Rom spline segment for t in [0, 1].
 */
function evaluateCatmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * Builds reusable switchback route geometry (dense centerline with tangents,
 * normals, arc-length distances, and continuous left/right boundary rails).
 *
 * @param {Array<{x: number, y: number}>} controlPoints - Route waypoints.
 * @param {number} samplesPerSegment - Subdivisions per spline segment.
 * @param {number} halfWidth - Half-width of the playable track.
 * @returns {Object} Precomputed route geometry for rendering and future collisions.
 */
function buildRouteGeometry(controlPoints, samplesPerSegment, halfWidth) {
  const rawPoints = [];
  const count = controlPoints.length;

  for (let i = 0; i < count - 1; i++) {
    const p0 = controlPoints[Math.max(i - 1, 0)];
    const p1 = controlPoints[i];
    const p2 = controlPoints[i + 1];
    const p3 = controlPoints[Math.min(i + 2, count - 1)];

    const steps = i === count - 2 ? samplesPerSegment : samplesPerSegment - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / samplesPerSegment;
      rawPoints.push(evaluateCatmullRom(p0, p1, p2, p3, t));
    }
  }

  const centerline = [];
  const leftBoundary = [];
  const rightBoundary = [];
  let totalLength = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const prev = rawPoints[Math.max(i - 1, 0)];
    const curr = rawPoints[i];
    const next = rawPoints[Math.min(i + 1, rawPoints.length - 1)];

    if (i > 0) {
      totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    // Left normal (-ty, tx) and right normal (ty, -tx) relative to travel direction
    const nx = -ty;
    const ny = tx;

    centerline.push({
      x: curr.x,
      y: curr.y,
      tx,
      ty,
      nx,
      ny,
      distance: totalLength,
    });

    leftBoundary.push({
      x: curr.x + nx * halfWidth,
      y: curr.y + ny * halfWidth,
    });

    rightBoundary.push({
      x: curr.x - nx * halfWidth,
      y: curr.y - ny * halfWidth,
    });
  }

  return {
    controlPoints,
    halfWidth,
    centerline,
    leftBoundary,
    rightBoundary,
    totalLength,
    startPoint: centerline[0],
    finishPoint: centerline[centerline.length - 1],
  };
}

/**
 * Traces a continuous polyline path from an array of {x, y} points.
 *
 * @param {Array<{x: number, y: number}>} points - Path vertices.
 */
function tracePolyline(points) {
  if (points.length === 0) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
}

/**
 * Zero-allocation helper to trace centerline points within [startDist, endDist].
 *
 * @returns {number} Number of points traced.
 */
function traceCenterlineRange(centerline, startDist, endDist) {
  let count = 0;
  ctx.beginPath();
  for (let i = 0; i < centerline.length; i++) {
    const pt = centerline[i];
    if (pt.distance >= startDist && pt.distance <= endDist) {
      if (count === 0) {
        ctx.moveTo(pt.x, pt.y);
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
      count++;
    }
  }
  return count;
}

/**
 * Draws the playable switchback track surface with depth shadow,
 * maritime channel fill, subtle inner highlight, and dashed centerline.
 *
 * @param {Object} route - Precomputed route geometry.
 * @param {{startProgress: number, endProgress: number}} [progressRange] - Optional sub-route progress range.
 */
function drawTrackSurface(route, progressRange) {
  const trackWidth = route.halfWidth * 2;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft seabed shadow beneath the track for visual depth
  tracePolyline(route.centerline);
  ctx.strokeStyle = "rgba(2, 6, 18, 0.55)";
  ctx.lineWidth = trackWidth + 10;
  ctx.stroke();

  // Main playable track surface (rich slate-teal distinct from the deep ocean)
  tracePolyline(route.centerline);
  ctx.strokeStyle = "rgba(15, 52, 82, 0.88)";
  ctx.lineWidth = trackWidth;
  ctx.stroke();

  // Inner luminous channel highlight for depth and polish
  tracePolyline(route.centerline);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = trackWidth * 0.52;
  ctx.stroke();

  // Alternating friction-zone surface overlays (Levels 3 & 4)
  const zones =
    typeof currentLevelConfig !== "undefined" &&
    Array.isArray(currentLevelConfig.frictionZones)
      ? currentLevelConfig.frictionZones
      : null;
  if (zones && route.totalLength > 0) {
    const rangeStart = progressRange ? progressRange.startProgress : 0;
    const rangeEnd = progressRange ? progressRange.endProgress : 1;
    const rangeSpan = Math.max(0.0001, rangeEnd - rangeStart);

    ctx.save();
    ctx.lineCap = "butt";
    for (let z = 0; z < zones.length; z++) {
      const zone = zones[z];
      const clampedStart = Math.max(rangeStart, zone.startProgress);
      const clampedEnd = Math.min(rangeEnd, zone.endProgress);
      if (clampedEnd <= clampedStart) {
        continue;
      }
      const localStart = (clampedStart - rangeStart) / rangeSpan;
      const localEnd = (clampedEnd - rangeStart) / rangeSpan;
      const startDist = localStart * route.totalLength;
      const endDist = localEnd * route.totalLength;
      if (traceCenterlineRange(route.centerline, startDist, endDist) >= 2) {
        const isZero = zone.mode === "ZERO_FRICTION";
        ctx.strokeStyle = isZero
          ? "rgba(34, 211, 238, 0.24)"
          : "rgba(245, 158, 11, 0.24)";
        ctx.lineWidth = trackWidth - 4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Subtle nautical dashed centerline
  tracePolyline(route.centerline);
  ctx.strokeStyle = "rgba(245, 208, 97, 0.34)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 12]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Divided Currents split-lane median divider (Level 2)
  const split =
    typeof currentLevelConfig !== "undefined" ? currentLevelConfig.splitLane : null;
  if (split && route.totalLength > 0) {
    const startDist = split.startProgress * route.totalLength;
    const endDist = split.endProgress * route.totalLength;
    if (traceCenterlineRange(route.centerline, startDist, endDist) >= 2) {
      ctx.strokeStyle = "rgba(4, 11, 24, 0.78)";
      ctx.lineWidth = 6;
      ctx.stroke();

      traceCenterlineRange(route.centerline, startDist, endDist);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  ctx.restore();
}

/**
 * Draws continuous, smooth left and right route boundaries along the track.
 *
 * @param {Object} route - Precomputed route geometry.
 */
function drawRouteBoundaries(route) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const rails = [
    { points: route.leftBoundary, color: "rgba(245, 208, 97, 0.9)" },
    { points: route.rightBoundary, color: "rgba(103, 232, 249, 0.85)" },
  ];

  for (let i = 0; i < rails.length; i++) {
    const rail = rails[i];

    // Dark outer edge for crisp contrast against the ocean
    tracePolyline(rail.points);
    ctx.strokeStyle = "rgba(4, 11, 24, 0.8)";
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Primary harmonious boundary rail
    tracePolyline(rail.points);
    ctx.strokeStyle = rail.color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws subtle animated directional chevron arrows along the route centerline.
 *
 * @param {Object} route - Precomputed route geometry.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawDirectionIndicators(route, time) {
  ctx.save();
  const spacing = 92;
  let nextMarkerDist = 70;
  const maxDist = route.totalLength - 55;

  for (let i = 0; i < route.centerline.length; i++) {
    const pt = route.centerline[i];
    if (pt.distance >= nextMarkerDist && pt.distance <= maxDist) {
      const angle = Math.atan2(pt.ty, pt.tx);
      const pulse = 0.45 + 0.35 * Math.sin(time * 2.4 - pt.distance * 0.025);

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(angle);

      ctx.strokeStyle = `rgba(254, 240, 138, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(3, 0);
      ctx.lineTo(-4, 5);
      ctx.stroke();

      ctx.restore();
      nextMarkerDist += spacing;
    }
  }

  ctx.restore();
}

/**
 * Draws a nautical harbor medallion marker and label for START or FINISH.
 */
function drawRouteEndpointMarker(point, label, primaryColor, glowRgb, time, labelOffsetY) {
  ctx.save();
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);

  // Outer beacon halo
  const halo = ctx.createRadialGradient(point.x, point.y, 4, point.x, point.y, 26 + pulse * 5);
  halo.addColorStop(0, `rgba(${glowRgb}, ${0.38 + pulse * 0.18})`);
  halo.addColorStop(1, `rgba(${glowRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 31, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing outer ring
  ctx.strokeStyle = `rgba(${glowRgb}, ${0.4 + pulse * 0.25})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 14 + pulse * 2, 0, Math.PI * 2);
  ctx.stroke();

  // Medallion core
  ctx.fillStyle = "#08192f";
  ctx.beginPath();
  ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner compass diamond
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.moveTo(point.x, point.y - 5);
  ctx.lineTo(point.x + 5, point.y);
  ctx.lineTo(point.x, point.y + 5);
  ctx.lineTo(point.x - 5, point.y);
  ctx.closePath();
  ctx.fill();

  // Crisp badge label
  const badgeY = point.y + labelOffsetY;
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  const textWidth = ctx.measureText(label).width;
  const pillW = textWidth + 14;
  const pillH = 16;

  ctx.fillStyle = "rgba(4, 11, 24, 0.88)";
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(point.x - pillW * 0.5, badgeY - pillH * 0.5, pillW, pillH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = primaryColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, point.x, badgeY + 0.5);

  ctx.restore();
}

/**
 * Draws the START and FINISH markers at the route endpoints.
 *
 * @param {Object} route - Precomputed route geometry.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawStartAndFinishMarkers(route, time) {
  drawRouteEndpointMarker(
    route.startPoint,
    "START",
    "#34d399",
    "52, 211, 153",
    time,
    -24
  );
  drawRouteEndpointMarker(
    route.finishPoint,
    "FINISH",
    "#facc15",
    "250, 204, 21",
    time,
    -24
  );
}

/**
 * Master drawing function for the switchback route, track surface,
 * left/right boundaries, directional arrows, and START/FINISH markers.
 *
 * @param {Object} route - Precomputed route geometry.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawBranchVisualOverlay(route, time) {
  if (!route.starboardBranch || !route.branchRoute) {
    return;
  }

  const br = route.branchRoute;
  const branchChoice =
    typeof loadState !== "undefined" && loadState.branchChoice
      ? loadState.branchChoice
      : "port";
  const isLocked =
    typeof loadState !== "undefined" && Boolean(loadState.branchLocked);
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);

  // Highlight active branch centerline with distinct identity & flowing motion
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const branchAccent =
    branchChoice === "center" && route.centerBranch
      ? `rgba(167, 139, 250, ${(0.52 + 0.18 * pulse).toFixed(3)})`
      : branchChoice === "starboard"
      ? `rgba(251, 191, 36, ${(0.48 + 0.18 * pulse).toFixed(3)})`
      : `rgba(34, 211, 238, ${(0.48 + 0.18 * pulse).toFixed(3)})`;

  if (branchChoice === "center" && route.centerBranch) {
    tracePolyline(route.centerBranch.centerline);
  } else if (branchChoice === "starboard") {
    tracePolyline(route.starboardBranch.centerline);
  } else {
    const startDist = br.startProgress * route.totalLength;
    const endDist = br.endProgress * route.totalLength;
    traceCenterlineRange(route.centerline, startDist, endDist);
  }
  ctx.strokeStyle = branchAccent;
  ctx.lineWidth = 2.8;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -time * 26;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;

  // Draw fork & merge decision nodes
  const forkLabel = route.centerBranch
    ? isLocked
      ? "LOCKED"
      : "FORK Q/C/E"
    : isLocked
    ? "LOCKED"
    : "FORK Q/E";
  const nodes = [
    {
      pt: route.starboardBranch.startPoint,
      label: forkLabel,
      color: isLocked ? "#fbbf24" : "#38bdf8",
    },
    { pt: route.starboardBranch.finishPoint, label: "MERGE", color: "#facc15" },
  ];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    ctx.fillStyle = "rgba(4, 11, 24, 0.9)";
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(n.pt.x, n.pt.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 7.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(n.label).width + 8;
    const labelY = i === 0 ? n.pt.y + 18 : n.pt.y - 18;
    ctx.fillStyle = "rgba(4, 11, 24, 0.88)";
    ctx.beginPath();
    ctx.roundRect(n.pt.x - w * 0.5, labelY - 6.5, w, 13, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = n.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(n.label, n.pt.x, labelY + 0.5);
  }

  // Branch callout tags positioned near the fork entrance (away from targets)
  const portSample =
    typeof sampleRouteAtDistance === "function"
      ? sampleRouteAtDistance(route, (br.startProgress + 0.055) * route.totalLength)
      : null;
  const stbdSample =
    typeof sampleRouteAtDistance === "function"
      ? sampleRouteAtDistance(route.starboardBranch, route.starboardBranch.totalLength * 0.2)
      : null;

  const branchTags = [
    {
      sample: portSample,
      text: "PORT [Q]",
      active: branchChoice === "port",
      dy: -15,
      accent: "#22d3ee",
    },
    {
      sample: stbdSample,
      text: "STBD [E]",
      active: branchChoice === "starboard",
      dy: 16,
      accent: "#fbbf24",
    },
  ];
  if (route.centerBranch && typeof sampleRouteAtDistance === "function") {
    const centerSample = sampleRouteAtDistance(
      route.centerBranch,
      route.centerBranch.totalLength * 0.2
    );
    branchTags.push({
      sample: centerSample,
      text: "EYE [C]",
      active: branchChoice === "center",
      dy: -15,
      accent: "#c4b5fd",
    });
  }
  for (let i = 0; i < branchTags.length; i++) {
    const tag = branchTags[i];
    if (!tag.sample) continue;
    ctx.font = '700 7.5px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(tag.text).width + 8;
    const tx = tag.sample.x;
    const ty = tag.sample.y + tag.dy;
    ctx.fillStyle = tag.active ? "rgba(10, 26, 52, 0.94)" : "rgba(4, 11, 24, 0.78)";
    ctx.strokeStyle = tag.active
      ? tag.accent
      : isLocked
      ? "rgba(100, 116, 139, 0.35)"
      : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = tag.active ? 1.2 : 0.9;
    ctx.beginPath();
    ctx.roundRect(tx - tw * 0.5, ty - 6.5, tw, 13, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tag.active
      ? tag.accent
      : isLocked
      ? "rgba(148, 163, 184, 0.55)"
      : "rgba(203, 213, 225, 0.78)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag.text, tx, ty + 0.5);
  }

  ctx.restore();
}

function drawSwitchbackRoute(route, time) {
  if (route.starboardBranch && route.branchRoute) {
    drawTrackSurface(route.starboardBranch, route.branchRoute);
    drawRouteBoundaries(route.starboardBranch);
  }
  if (route.centerBranch && route.branchRoute) {
    drawTrackSurface(route.centerBranch, route.branchRoute);
    drawRouteBoundaries(route.centerBranch);
  }
  drawTrackSurface(route);
  drawRouteBoundaries(route);
  if (route.starboardBranch && route.branchRoute) {
    drawDirectionIndicators(route.starboardBranch, time);
    if (route.centerBranch) {
      drawDirectionIndicators(route.centerBranch, time);
    }
    drawBranchVisualOverlay(route, time);
  }
  drawDirectionIndicators(route, time);
  if (typeof drawFinalVictoryRouteGlow === "function") {
    drawFinalVictoryRouteGlow(ctx, route);
  }
  drawStartAndFinishMarkers(route, time);
}

/**
 * Draws the prominent game title, ornamental divider, and subtitle.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawTitleHeader(time) {
  ctx.save();

  const centerX = SAFE_WIDTH / 2;
  const titleY = 66;

  const titleGlow = ctx.createRadialGradient(centerX, titleY + 12, 10, centerX, titleY + 12, 270);
  titleGlow.addColorStop(0, "rgba(4, 11, 24, 0.78)");
  titleGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = titleGlow;
  ctx.fillRect(centerX - 280, titleY - 38, 560, 110);

  const textGrad = ctx.createLinearGradient(0, titleY - 16, 0, titleY + 16);
  textGrad.addColorStop(0, "#fef9c3");
  textGrad.addColorStop(0.45, "#facc15");
  textGrad.addColorStop(1, "#d97706");

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 28px Georgia, "Palatino Linotype", "Times New Roman", serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "2.5px";
  }

  ctx.shadowColor = "rgba(250, 204, 21, 0.28)";
  ctx.shadowBlur = 12 + Math.sin(time * 1.2) * 3;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = textGrad;
  ctx.fillText("AZIMUTH NEEDLE INCLINOMETER", centerX, titleY);

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const dividerY = titleY + 24;
  const lineGrad = ctx.createLinearGradient(centerX - 170, 0, centerX + 170, 0);
  lineGrad.addColorStop(0, "rgba(212, 175, 55, 0)");
  lineGrad.addColorStop(0.5, "rgba(245, 208, 97, 0.75)");
  lineGrad.addColorStop(1, "rgba(212, 175, 55, 0)");
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(centerX - 170, dividerY);
  ctx.lineTo(centerX - 10, dividerY);
  ctx.moveTo(centerX + 10, dividerY);
  ctx.lineTo(centerX + 170, dividerY);
  ctx.stroke();

  ctx.fillStyle = "#67e8f9";
  ctx.beginPath();
  ctx.moveTo(centerX, dividerY - 4);
  ctx.lineTo(centerX + 4, dividerY);
  ctx.lineTo(centerX, dividerY + 4);
  ctx.lineTo(centerX - 4, dividerY);
  ctx.closePath();
  ctx.fill();

  const subtitleY = dividerY + 19;
  ctx.font = '500 13px "Segoe UI", system-ui, -apple-system, sans-serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "1.6px";
  }
  ctx.fillStyle = "rgba(186, 230, 253, 0.92)";
  ctx.fillText("Navigate the Waters. Master the Balance.", centerX, subtitleY);

  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0px";
  }

  ctx.restore();
}

/**
 * Renders the shared full-viewport ocean, cartography, islands, rocks,
 * compass rose, and buoy environment used by both screens.
 */
function drawSharedNauticalEnvironment() {
  // Full-viewport ocean, grid, bathymetric contours, and waves
  drawOceanBackground(elapsedTime, viewWidth, viewHeight);
  drawCartographyGrid(viewWidth, viewHeight, safeOffsetX, safeOffsetY);
  drawContourLines(elapsedTime, viewWidth, safeOffsetY);
  drawOceanWaves(elapsedTime, viewWidth, viewHeight);

  // Centered, uncropped, unstretched core nautical map elements
  ctx.save();
  ctx.translate(safeOffsetX, safeOffsetY);
  drawCompassRose(SAFE_WIDTH * 0.5, SAFE_HEIGHT * 0.58, 148, elapsedTime);
  drawShallowWaterRegions(elapsedTime);
  drawIslandsAndCoastlines();
  drawRockyFormations(elapsedTime);
  drawNauticalChartDetails();
  drawNavigationBuoys(elapsedTime);
  ctx.restore();
}

/**
 * Renders Screen 1: Opening / Title Screen (nautical map + prominent title & subtitle).
 */
function drawTitleScreen() {
  drawSharedNauticalEnvironment();

  ctx.save();
  ctx.translate(safeOffsetX, safeOffsetY);
  drawTitleHeader(elapsedTime);
  ctx.restore();

  drawAtmosphericMotes(elapsedTime, viewWidth, viewHeight);
  drawCartographicDetailsOverlay(viewWidth, viewHeight);
}

/**
 * Draws a compact top-left HUD summary directly below the Balance & Plumb-Bob
 * panel showing active level, difficulty, target badges (T1..T3), and branch status.
 */
function drawLevelMetaHUD(ctx, viewWidth, viewHeight) {
  const cfg =
    typeof getActiveLevelConfig === "function" ? getActiveLevelConfig() : null;
  if (!cfg) {
    return;
  }

  ctx.save();
  const balLayout =
    typeof getBalanceHUDLayout === "function"
      ? getBalanceHUDLayout(viewWidth, viewHeight)
      : { panelX: 22, panelY: 74, panelW: 196, panelH: 92, compact: false };

  const compact = balLayout.compact;
  const x = balLayout.panelX;
  const y = balLayout.panelY + balLayout.panelH + (compact ? 6 : 8);
  const panelW = balLayout.panelW;

  const hasTargets =
    typeof levelState !== "undefined" &&
    Array.isArray(levelState.targets) &&
    levelState.targets.length > 0;
  const hasBranch = Boolean(cfg.branchRoute) && typeof loadState !== "undefined";
  const hasCurrents =
    typeof currentSystemState !== "undefined" && currentSystemState.zones.length > 0;
  const hasPassages =
    typeof passageSystemState !== "undefined" &&
    passageSystemState.passages.length > 0;

  const titleText =
    cfg.id === 5
      ? `CHART 05 • ${cfg.difficulty.toUpperCase()}`
      : `LVL ${cfg.id} • ${cfg.difficulty.toUpperCase()}`;
  const branchTag =
    loadState.branchChoice === "starboard"
      ? "STBD [E]"
      : loadState.branchChoice === "center"
      ? "EYE [C]"
      : "PORT [Q]";
  const branchText = hasBranch
    ? `BRANCH: ${branchTag}${loadState.branchLocked ? " (LOCKED)" : ""}`
    : "";

  const hasEnvRow = hasCurrents || hasPassages;
  const rowH = compact ? 14 : 16;
  const rows =
    1 + (hasTargets ? 1 : 0) + (hasBranch ? 1 : 0) + (hasEnvRow ? 1 : 0);
  const panelH = (compact ? 6 : 8) + rows * rowH;

  ctx.fillStyle = "rgba(5, 17, 36, 0.86)";
  ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, panelW, panelH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${compact ? 8 : 8.5}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = "#fef3c7";
  ctx.fillText(titleText, x + 10, y + (compact ? 11 : 12));

  let curY = y + (compact ? 11 : 12) + rowH;
  if (hasTargets) {
    let badgeX = x + 10;
    for (let i = 0; i < levelState.targets.length; i++) {
      const t = levelState.targets[i];
      const txt = t.reached ? `${t.label} \u2713` : t.label;
      ctx.font = `700 ${compact ? 7.5 : 8}px "Segoe UI", system-ui, sans-serif`;
      const bw = ctx.measureText(txt).width + (compact ? 7 : 8);
      ctx.fillStyle = t.reached
        ? "rgba(52, 211, 153, 0.2)"
        : "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = t.reached ? "#34d399" : "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(badgeX, curY - 6, bw, 12, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = t.reached ? "#34d399" : "#bae6fd";
      ctx.fillText(txt, badgeX + (compact ? 3.5 : 4), curY + 0.5);
      badgeX += bw + 4;
    }
    curY += rowH;
  }

  if (hasBranch) {
    ctx.font = `700 ${compact ? 7.5 : 8}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = loadState.branchLocked ? "#fde68a" : "#67e8f9";
    ctx.fillText(branchText, x + 10, curY);
    curY += rowH;
  }

  if (hasEnvRow) {
    const cDir =
      hasCurrents && currentSystemState.direction >= 0 ? "STBD" : "PORT";
    const cPct = hasCurrents
      ? Math.round((currentSystemState.intensityRatio || 0) * 100)
      : 0;
    const pSec = hasPassages
      ? Math.max(1, Math.ceil(passageSystemState.nextCountdown || 0))
      : 0;
    const pState = hasPassages ? passageSystemState.nextPassageState : "OPEN";
    const envText =
      hasCurrents && hasPassages
        ? `CURR ${cDir} ${cPct}% • GATE ${pState} ${pSec}s`
        : hasCurrents
        ? `CURR: ${cDir} ${cPct}%`
        : `GATE: ${pState} ${pSec}s`;

    ctx.font = `700 ${compact ? 7 : 7.5}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle =
      pState === "CLOSED"
        ? "#f87171"
        : pState === "WARNING" || (hasCurrents && currentSystemState.reversalWarning)
        ? "#fde047"
        : "#bae6fd";
    ctx.fillText(envText, x + 10, curY);
  }

  ctx.restore();
}

/**
 * Evaluates Level 5's centralized 6-tier warning priority from live game state
 * so only the single highest-priority alert is shown prominently.
 *
 * @returns {{text: string, textColor: string, strokeRgb: string}|null}
 */
function evaluateLevel5PriorityWarning() {
  const isColliding =
    typeof collisionState !== "undefined" && Boolean(collisionState.isColliding);
  const collidedSide =
    typeof collisionState !== "undefined" ? collisionState.collidedSide : "none";
  const tipState =
    typeof tippingState !== "undefined" ? tippingState.tipState : "stable";
  const balStatus =
    typeof balanceState !== "undefined" ? balanceState.balanceStatus : "STABLE";

  // 1. Immediate cargo tipping danger
  if (tipState === "tipped") {
    return {
      text: "CARGO TIPPED \u2022 RESTORE BALANCE",
      textColor: "#fca5a5",
      strokeRgb: "239, 68, 68",
    };
  }
  if (tipState === "tipping" || balStatus === "UNSTABLE") {
    return {
      text: "TIPPING DANGER \u2022 LEVEL RIG NOW",
      textColor: "#fca5a5",
      strokeRgb: "239, 68, 68",
    };
  }

  // 2. Immediate boundary collision or sea hazard impact
  if (isColliding) {
    return {
      text: `BOUNDARY CONTACT (${collidedSide.toUpperCase()})`,
      textColor: "#fca5a5",
      strokeRgb: "239, 68, 68",
    };
  }
  if (typeof seaHazardState !== "undefined" && seaHazardState.hitCooldown > 0.35) {
    return {
      text: `HAZARD IMPACT (${seaHazardState.lastHitLabel || "SEA OBSTACLE"})`,
      textColor: "#fca5a5",
      strokeRgb: "239, 68, 68",
    };
  }

  // 3. Closing / closed passage warning
  if (typeof passageSystemState !== "undefined") {
    if (passageSystemState.blockedMessageTimer > 0) {
      return {
        text: "PASSAGE CLOSED \u2022 WAIT OR REROUTE",
        textColor: "#fca5a5",
        strokeRgb: "239, 68, 68",
      };
    }
    for (let i = 0; i < passageSystemState.passages.length; i++) {
      const p = passageSystemState.passages[i];
      if (p.state === "CLOSED" || p.state === "CLOSING") {
        return {
          text: `${p.name.toUpperCase()} CLOSED (${Math.max(1, Math.ceil(p.timer))}s)`,
          textColor: "#fca5a5",
          strokeRgb: "239, 68, 68",
        };
      }
      if (p.state === "WARNING") {
        return {
          text: `${p.name.toUpperCase()} CLOSING IN ${Math.max(1, Math.ceil(p.timer))}s`,
          textColor: "#fdba74",
          strokeRgb: "249, 115, 22",
        };
      }
    }
  }

  // 4. Active storm wall or strong ocean current warning
  if (typeof stormSystemState !== "undefined") {
    if (stormSystemState.inTempestWall || stormSystemState.cargoInStorm) {
      const dir = stormSystemState.windDirection >= 0 ? "STBD" : "PORT";
      return {
        text: `STORM WALL (${dir}) \u2022 COUNTER TILT`,
        textColor: "#fdba74",
        strokeRgb: "249, 115, 22",
      };
    }
    if (stormSystemState.windShiftWarning) {
      const nextDir = stormSystemState.nextWindDirection >= 0 ? "STBD" : "PORT";
      return {
        text: `WIND SHIFTING ${nextDir} IN ${Math.max(1, Math.ceil(stormSystemState.windShiftCountdown || 1))}s`,
        textColor: "#fdba74",
        strokeRgb: "249, 115, 22",
      };
    }
  }
  if (typeof currentSystemState !== "undefined" && currentSystemState.inCurrent) {
    const cDir = currentSystemState.direction >= 0 ? "STBD" : "PORT";
    return {
      text: currentSystemState.reversalWarning
        ? `CURRENT REVERSING IN ${Math.max(1, Math.ceil(currentSystemState.reversalCountdown))}s`
        : `STRONG CURRENT (${cDir}) \u2022 STEADY RIG`,
      textColor: "#67e8f9",
      strokeRgb: "34, 211, 238",
    };
  }

  // 5. Finish-blocked or upcoming friction transition info
  if (typeof levelState !== "undefined" && levelState.finishBlockedMessageTimer > 0) {
    return {
      text: "REACH ALL 3 TARGETS BEFORE FINISHING!",
      textColor: "#fde68a",
      strokeRgb: "245, 158, 11",
    };
  }
  if (
    typeof getActiveFrictionZone === "function" &&
    typeof getNextFrictionZone === "function" &&
    typeof loadState !== "undefined"
  ) {
    const activeZ = getActiveFrictionZone(loadState.progress);
    const nextZ = !activeZ ? getNextFrictionZone(loadState.progress) : null;
    if (nextZ && nextZ.startProgress - loadState.progress <= 0.06) {
      return {
        text: `APPROACHING: ${nextZ.label}`,
        textColor: "#67e8f9",
        strokeRgb: "56, 189, 248",
      };
    }
  }

  // 6. General navigation info
  if (typeof stormSystemState !== "undefined" && stormSystemState.inTempestEye) {
    return {
      text: "TEMPEST EYE \u2022 REDUCED WIND PRESSURE",
      textColor: "#6ee7b7",
      strokeRgb: "52, 211, 153",
    };
  }
  if (tipState === "warning" || balStatus === "CAUTION") {
    return {
      text: "CAUTION \u2022 APPROACHING TILT LIMIT",
      textColor: "#fde68a",
      strokeRgb: "245, 158, 11",
    };
  }
  if (typeof levelState !== "undefined" && levelState.targetReached) {
    return {
      text: "ALL 3 TARGETS COLLECTED \u2022 PROCEED TO FINISH",
      textColor: "#6ee7b7",
      strokeRgb: "52, 211, 153",
    };
  }

  return null;
}

/**
 * Draws the single unified priority warning pill for Level 5.
 */
function drawLevel5PriorityWarningHUD(ctx, viewWidth) {
  const alert = evaluateLevel5PriorityWarning();
  if (!alert) {
    return;
  }

  ctx.save();
  const centerX = viewWidth * 0.5;
  const pillW = Math.min(286, viewWidth - 36);
  const pillH = 21;
  const pillX = centerX - pillW * 0.5;
  const pillY = 72;

  ctx.fillStyle = "rgba(8, 14, 28, 0.92)";
  ctx.strokeStyle = `rgba(${alert.strokeRgb}, 0.85)`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 10.5);
  ctx.fill();
  ctx.stroke();

  // Subtle urgency accent dot on the left side of the pill
  ctx.fillStyle = `rgba(${alert.strokeRgb}, 0.95)`;
  ctx.beginPath();
  ctx.arc(pillX + 11, pillY + pillH * 0.5, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = alert.textColor;
  ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(alert.text, centerX + 4, pillY + pillH * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders Screen 2: Route Screen (nautical map + winding switchback track,
 * continuous boundaries, direction indicators, and START/FINISH markers).
 */
function drawRouteScreen() {
  drawSharedNauticalEnvironment();

  const isLevel5Screen =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  if (
    isLevel5Screen &&
    (typeof finalVictoryState === "undefined" || !finalVictoryState.active)
  ) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 10, 38, 0.16)";
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.restore();
  }

  const stormsActive =
    typeof currentLevelConfig === "undefined" ||
    currentLevelConfig.stormsEnabled !== false;

  ctx.save();
  ctx.translate(safeOffsetX, safeOffsetY);
  drawSwitchbackRoute(ROUTE_GEOMETRY, elapsedTime);
  if (typeof drawCurrents === "function") {
    drawCurrents(ctx, elapsedTime);
  }
  if (typeof drawPassageEvents === "function") {
    drawPassageEvents(ctx, elapsedTime);
  }
  if (typeof drawLevelTarget === "function") {
    drawLevelTarget(ctx, elapsedTime);
  }
  if (typeof drawSeaHazards === "function") {
    drawSeaHazards(ctx, elapsedTime);
  }
  if (typeof drawCollisionMarkers === "function") {
    drawCollisionMarkers(ctx, elapsedTime);
  }
  if (typeof drawLoad === "function" && typeof loadState !== "undefined") {
    drawLoad(ctx, loadState, elapsedTime);
  }
  if (stormsActive && typeof drawStorms === "function") {
    drawStorms(ctx, elapsedTime);
  }
  ctx.restore();

  if (stormsActive && typeof drawStormScreenEffect === "function") {
    drawStormScreenEffect(ctx, viewWidth, viewHeight);
  }

  drawAtmosphericMotes(elapsedTime, viewWidth, viewHeight);
  drawCartographicDetailsOverlay(viewWidth, viewHeight);

  if (typeof drawInclinometer === "function") {
    drawInclinometer(ctx, viewWidth, viewHeight, elapsedTime);
  }
  if (typeof drawBalanceStatusHUD === "function") {
    drawBalanceStatusHUD(ctx, viewWidth, viewHeight, elapsedTime);
  }
  if (typeof drawLoadStatusHUD === "function" && typeof loadState !== "undefined") {
    drawLoadStatusHUD(ctx, viewWidth, viewHeight, loadState);
  }
  if (typeof drawFrictionHUD === "function") {
    const progress =
      typeof loadState !== "undefined" && Number.isFinite(loadState.progress)
        ? loadState.progress
        : 0;
    drawFrictionHUD(ctx, viewWidth, progress);
  }
  if (typeof drawStormHUD === "function") {
    drawStormHUD(ctx, viewWidth, elapsedTime);
  }
  const isLevel5 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  if (isLevel5) {
    drawLevel5PriorityWarningHUD(ctx, viewWidth);
  } else {
    if (typeof drawTippingAndCollisionHUD === "function") {
      drawTippingAndCollisionHUD(ctx, viewWidth, elapsedTime);
    }
    if (typeof drawLevelStatusHUD === "function") {
      drawLevelStatusHUD(ctx, viewWidth);
    }
  }
  drawLevelMetaHUD(ctx, viewWidth, viewHeight);
  if (typeof drawScoringHUD === "function") {
    drawScoringHUD(ctx, viewWidth, viewHeight);
  }
  if (typeof drawRouteCompletionOverlay === "function") {
    drawRouteCompletionOverlay(ctx, viewWidth, viewHeight);
  }
  if (typeof drawFinalVictoryOverlay === "function") {
    drawFinalVictoryOverlay(ctx, viewWidth, viewHeight);
  }
}

/**
 * Draws a smooth deep-navy fade overlay during screen transitions.
 */
function drawScreenTransitionOverlay() {
  if (transitionAlpha <= 0) {
    return;
  }
  ctx.save();
  ctx.fillStyle = `rgba(4, 11, 24, ${transitionAlpha.toFixed(3)})`;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.restore();
}

/**
 * Clears the canvas and renders the active screen ("title" or "route")
 * in back-to-front order.
 */
function draw() {
  if (!ctx || !canvas) {
    return;
  }

  // Reset transform and clear the entire physical pixel buffer
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Uniformly scale virtual world coordinates to fill the physical canvas
  const scaleX = canvas.width / viewWidth;
  const scaleY = canvas.height / viewHeight;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  if (currentScreen === SCREEN_ROUTE) {
    drawRouteScreen();
  } else {
    drawTitleScreen();
  }

  drawScreenTransitionOverlay();
}

/**
 * Main animation loop driven by requestAnimationFrame.
 *
 * @param {number} timestamp - High-resolution timestamp provided by the browser (ms).
 */
function gameLoop(timestamp) {
  if (lastTimestamp === null) {
    lastTimestamp = timestamp;
  }

  const rawDelta = (timestamp - lastTimestamp) / 1000;
  const deltaTime = Math.min(Math.max(rawDelta, 0), MAX_DELTA_TIME);
  lastTimestamp = timestamp;

  update(deltaTime);
  draw();

  animationFrameId = window.requestAnimationFrame(gameLoop);
}

/**
 * Initializes the canvas, binds screen navigation buttons, registers resize
 * handling, and starts the single game loop.
 */
function initializeGameCanvas() {
  container = document.getElementById("game-container");
  canvas = document.getElementById("game-canvas");
  enterRouteBtn = document.getElementById("enter-route-btn");
  backToMapBtn = document.getElementById("back-to-map-btn");
  levelSelectorEl = document.getElementById("level-selector");
  levelLockNoticeEl = document.getElementById("level-lock-notice");
  selectLevel1Btn = document.getElementById("select-level-1-btn");
  selectLevel2Btn = document.getElementById("select-level-2-btn");
  selectLevel3Btn = document.getElementById("select-level-3-btn");
  selectLevel4Btn = document.getElementById("select-level-4-btn");
  selectLevel5Btn = document.getElementById("select-level-5-btn");

  if (!container) {
    console.error("Initialization failed: #game-container element not found.");
    return;
  }

  if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
    console.error("Initialization failed: #game-canvas element not found.");
    return;
  }

  ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Initialization failed: 2D rendering context is unavailable.");
    return;
  }

  if (enterRouteBtn) {
    enterRouteBtn.addEventListener("click", () => switchScreen(SCREEN_ROUTE));
  }
  if (backToMapBtn) {
    backToMapBtn.addEventListener("click", () => switchScreen(SCREEN_TITLE));
  }
  if (selectLevel1Btn) {
    selectLevel1Btn.addEventListener("click", () => handleLevelSelect(1));
  }
  if (selectLevel2Btn) {
    selectLevel2Btn.addEventListener("click", () => handleLevelSelect(2));
  }
  if (selectLevel3Btn) {
    selectLevel3Btn.addEventListener("click", () => handleLevelSelect(3));
  }
  if (selectLevel4Btn) {
    selectLevel4Btn.addEventListener("click", () => handleLevelSelect(4));
  }
  if (selectLevel5Btn) {
    selectLevel5Btn.addEventListener("click", () => handleLevelSelect(5));
  }
  if (typeof initProgression === "function") {
    initProgression();
  }
  if (typeof initAudioSystem === "function") {
    initAudioSystem();
  }
  handleLevelSelect(1);
  syncLevelSelectorUI();
  syncScreenButtons();

  if (typeof initInclinometer === "function") {
    initInclinometer(0);
  }
  if (typeof initBalanceSystem === "function") {
    initBalanceSystem(0);
  }
  if (typeof initFriction === "function") {
    initFriction();
  }
  if (typeof initLoad === "function") {
    initLoad(ROUTE_GEOMETRY);
  }
  if (typeof initStorms === "function") {
    initStorms(ROUTE_GEOMETRY);
  }
  if (typeof initTipping === "function") {
    initTipping();
  }
  if (typeof initCollisions === "function") {
    initCollisions();
  }
  if (typeof initLevel === "function") {
    initLevel(ROUTE_GEOMETRY, typeof LEVEL_1_CONFIG !== "undefined" ? LEVEL_1_CONFIG : undefined);
  }
  if (typeof initCurrents === "function") {
    initCurrents(ROUTE_GEOMETRY);
  }
  if (typeof initSeaHazards === "function") {
    initSeaHazards(ROUTE_GEOMETRY);
  }
  if (typeof initPassageEvents === "function") {
    initPassageEvents(ROUTE_GEOMETRY);
  }
  if (typeof initFinalVictory === "function") {
    initFinalVictory();
  }
  if (typeof initScoring === "function") {
    initScoring();
  }
  if (typeof initControls === "function") {
    initControls();
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  console.info(
    `Azimuth Needle Inclinometer initialized: full-viewport canvas (${canvas.width}x${canvas.height}) on "${currentScreen}" screen.`
  );

  if (animationFrameId === null) {
    animationFrameId = window.requestAnimationFrame(gameLoop);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeGameCanvas);
} else {
  initializeGameCanvas();
}
