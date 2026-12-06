/**
 * Azimuth Needle Inclinometer - Phase 11 & 16: Storm Foundation
 * Defines storm state constants, patrol hazard definitions (Western Squall and
 * Eastern Gale), shared stormSystemState (including dynamic gust/shift telemetry),
 * and initialization/reset logic.
 */

const STORM_STATE_WARNING = "warning";
const STORM_STATE_ACTIVE = "active";
const STORM_STATE_CLEARING = "clearing";

// Configurable storm definitions patrolling distinct stretches of ROUTE_GEOMETRY
const STORM_DEFINITIONS = [
  {
    id: "western-squall",
    name: "Western Squall",
    initialProgress: 0.3,
    minProgress: 0.14,
    maxProgress: 0.44,
    moveSpeed: 0.032, // Normalized route progress per second
    radius: 54,
    windDirection: 1, // +1 = Starboard (right), -1 = Port (left)
    maxWindForce: 15, // Degrees/sec inclination drift at storm core
    warningDuration: 4.5,
    activeDuration: 8.5,
    clearingDuration: 4.0,
    initialState: STORM_STATE_WARNING,
    initialTimer: 2.0,
    gustCycleSeconds: 5.5,
    gustDurationSeconds: 1.8,
    shiftCycleSeconds: 7.0,
    shiftWarningSeconds: 2.2,
  },
  {
    id: "eastern-gale",
    name: "Eastern Gale",
    initialProgress: 0.72,
    minProgress: 0.56,
    maxProgress: 0.88,
    moveSpeed: -0.028,
    radius: 60,
    windDirection: -1,
    maxWindForce: 17,
    warningDuration: 5.0,
    activeDuration: 9.0,
    clearingDuration: 4.5,
    initialState: STORM_STATE_CLEARING,
    initialTimer: 2.5,
    gustCycleSeconds: 6.0,
    gustDurationSeconds: 1.8,
    shiftCycleSeconds: 7.5,
    shiftWarningSeconds: 2.2,
  },
];

// Additional Level 4 storm & tidal cross-current surge hazards
const LEVEL_4_EXTRA_STORM = {
  id: "maelstrom-eddy",
  name: "Maelstrom Eddy",
  initialProgress: 0.78,
  minProgress: 0.62,
  maxProgress: 0.92,
  moveSpeed: 0.034,
  radius: 56,
  windDirection: 1,
  maxWindForce: 18,
  warningDuration: 4.0,
  activeDuration: 9.5,
  clearingDuration: 3.5,
  initialState: STORM_STATE_WARNING,
  initialTimer: 1.8,
  gustCycleSeconds: 5.0,
  gustDurationSeconds: 1.9,
  shiftCycleSeconds: 6.5,
  shiftWarningSeconds: 2.2,
};

const LEVEL_4_SURGE_DEFINITIONS = [
  {
    id: "port-cross-surge",
    name: "Port Cross-Surge",
    progress: 0.6,
    branch: "port",
    radius: 34,
    windDirection: 1,
    maxForce: 11,
  },
  {
    id: "stbd-cross-surge",
    name: "Starboard Cross-Surge",
    progress: 0.36,
    branch: "starboard",
    radius: 34,
    windDirection: -1,
    maxForce: 11,
  },
];

// Shared storm system state (reused by storm-physics.js and storm-renderer.js)
const stormSystemState = {
  storms: [],
  surges: [],
  tempestEye: null,
  inTempestEye: false,
  inTempestWall: false,
  overallStatus: "CALM", // "CALM" | "WARNING" | "ACTIVE" | "CLEARING"
  cargoInStorm: false,
  cargoNearStorm: false,
  activeStormName: "",
  activeWindRate: 0,
  windDirection: 0,
  effectiveWindDirection: 0,
  windIntensityRatio: 0, // 0..1.35+ normalized intensity for HUD
  gustActive: false,
  gustCountdown: 0,
  windShiftWarning: false,
  windShiftCountdown: 0,
  nextWindDirection: 0,
  stateTimeRemaining: 0,
  progressMultiplier: 1,
  screenTintAlpha: 0,
};

/**
 * Initializes or resets all storm hazards along the given route geometry.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function initStorms(route) {
  stormSystemState.storms = [];
  stormSystemState.surges = [];
  stormSystemState.tempestEye = null;
  stormSystemState.inTempestEye = false;
  stormSystemState.inTempestWall = false;
  stormSystemState.overallStatus = "CALM";
  stormSystemState.cargoInStorm = false;
  stormSystemState.cargoNearStorm = false;
  stormSystemState.activeStormName = "";
  stormSystemState.activeWindRate = 0;
  stormSystemState.windDirection = 0;
  stormSystemState.effectiveWindDirection = 0;
  stormSystemState.windIntensityRatio = 0;
  stormSystemState.gustActive = false;
  stormSystemState.gustCountdown = 0;
  stormSystemState.windShiftWarning = false;
  stormSystemState.windShiftCountdown = 0;
  stormSystemState.nextWindDirection = 0;
  stormSystemState.stateTimeRemaining = 0;
  stormSystemState.progressMultiplier = 1;
  stormSystemState.screenTintAlpha = 0;

  if (!route || !route.centerline || route.totalLength <= 0) {
    return;
  }

  const isLevel4 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 4;
  const isLevel5 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  const activeDefs = isLevel5
    ? [LEVEL_4_EXTRA_STORM]
    : isLevel4
    ? [...STORM_DEFINITIONS, LEVEL_4_EXTRA_STORM]
    : STORM_DEFINITIONS;

  for (let i = 0; i < activeDefs.length; i++) {
    const def = activeDefs[i];
    const progress = Math.max(def.minProgress, Math.min(def.maxProgress, def.initialProgress));
    const sample =
      typeof sampleRouteAtDistance === "function"
        ? sampleRouteAtDistance(route, progress * route.totalLength)
        : { x: 0, y: 0, tx: 1, ty: 0 };

    stormSystemState.storms.push({
      id: def.id,
      name: def.name,
      progress,
      minProgress: def.minProgress,
      maxProgress: def.maxProgress,
      moveSpeed: def.moveSpeed,
      radius: def.radius,
      windDirection: def.windDirection,
      targetWindDirection: def.windDirection,
      effectiveWindDirection: def.windDirection,
      maxWindForce: def.maxWindForce,
      warningDuration: def.warningDuration,
      activeDuration: def.activeDuration,
      clearingDuration: def.clearingDuration,
      state: def.initialState,
      stateTimer: def.initialTimer,
      intensity: def.initialState === STORM_STATE_ACTIVE ? 1 : 0.2,
      gustCycleSeconds: def.gustCycleSeconds,
      gustDurationSeconds: def.gustDurationSeconds,
      gustTimer: 0,
      gustIntensity: 0,
      gustActive: false,
      shiftCycleSeconds: def.shiftCycleSeconds,
      shiftWarningSeconds: def.shiftWarningSeconds,
      shiftTimer: 0,
      windShiftWarning: false,
      x: sample.x,
      y: sample.y,
      tx: sample.tx,
      ty: sample.ty,
    });
  }

  if (isLevel4) {
    for (let i = 0; i < LEVEL_4_SURGE_DEFINITIONS.length; i++) {
      const sDef = LEVEL_4_SURGE_DEFINITIONS[i];
      const sample =
        typeof sampleRouteForBranch === "function"
          ? sampleRouteForBranch(route, sDef.progress, sDef.branch)
          : typeof sampleRouteAtDistance === "function"
          ? sampleRouteAtDistance(route, sDef.progress * route.totalLength)
          : { x: 0, y: 0, tx: 1, ty: 0 };
      stormSystemState.surges.push({
        id: sDef.id,
        name: sDef.name,
        progress: sDef.progress,
        branch: sDef.branch,
        radius: sDef.radius,
        windDirection: sDef.windDirection,
        maxForce: sDef.maxForce,
        x: sample.x,
        y: sample.y,
        tx: sample.tx,
        ty: sample.ty,
      });
    }
  }
  if (isLevel5) {
    stormSystemState.tempestEye = {
      name: "The Tempest Eye",
      x: 416,
      y: 312,
      outerRadius: 138,
      eyeRadius: 46,
      windDirection: 1,
      targetWindDirection: 1,
      effectiveWindDirection: 1,
      maxWindForce: 21,
      shiftCycleSeconds: 7.0,
      shiftWarningSeconds: 2.4,
      shiftTimer: 0,
      windShiftWarning: false,
      lightningTimer: 3.5,
      lightningFlash: 0,
    };
  }
}
