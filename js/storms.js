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

// Shared storm system state (reused by storm-physics.js and storm-renderer.js)
const stormSystemState = {
  storms: [],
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

  for (let i = 0; i < STORM_DEFINITIONS.length; i++) {
    const def = STORM_DEFINITIONS[i];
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
}
