/**
 * Azimuth Needle Inclinometer - Phase 11 & 16: Storm Movement & Dynamic Physics
 * Advances storm warning/active/clearing states, patrols storms along ROUTE_GEOMETRY,
 * computes deterministic gusts, gradual wind-direction shifts, and Level 3 difficulty
 * progression, and applies smooth wind torque to balanceState and inclinometerState.
 */

const STORM_GUST_PEAK_BONUS = 0.35; // +35% wind intensity during peak gust
const STORM_WIND_SLEW_RATE = 1.6; // Direction units/sec for smooth port<->stbd shift
const STORM_LEVEL3_MAX_PROG_MULT = 0.35; // Up to +35% intensity near FINISH in Level 3

/**
 * Advances a single storm's state machine (warning -> active -> clearing),
 * smooth intensity easing, deterministic gusts, and gradual wind-direction shifts.
 *
 * @param {Object} storm - Individual storm object from stormSystemState.storms.
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {boolean} dynamicEnabled - True when Level 3 dynamic storms are active.
 */
function updateSingleStormState(storm, deltaTime, dynamicEnabled) {
  storm.stateTimer += deltaTime;

  if (storm.state === STORM_STATE_WARNING) {
    const targetIntensity = 0.28;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 3);
    storm.gustTimer = 0;
    storm.gustIntensity = 0;
    storm.gustActive = false;
    storm.windShiftWarning = false;

    if (storm.stateTimer >= storm.warningDuration) {
      storm.state = STORM_STATE_ACTIVE;
      storm.stateTimer = 0;
    }
  } else if (storm.state === STORM_STATE_ACTIVE) {
    const targetIntensity = 1.0;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 2.5);

    if (dynamicEnabled) {
      // 1. Periodic deterministic wind gust cycle
      storm.gustTimer += deltaTime;
      const gustStart = Math.max(0.5, storm.gustCycleSeconds - storm.gustDurationSeconds);
      if (storm.gustTimer >= storm.gustCycleSeconds) {
        storm.gustTimer -= storm.gustCycleSeconds;
      }

      if (storm.gustTimer >= gustStart) {
        const gustPhase = (storm.gustTimer - gustStart) / storm.gustDurationSeconds;
        storm.gustIntensity = Math.sin(Math.PI * gustPhase) * STORM_GUST_PEAK_BONUS;
        storm.gustActive = true;
      } else {
        storm.gustIntensity = 0;
        storm.gustActive = false;
      }

      // 2. Gradual wind-direction shift with advance warning window
      storm.shiftTimer += deltaTime;
      const shiftWarnStart = Math.max(0.5, storm.shiftCycleSeconds - storm.shiftWarningSeconds);
      storm.windShiftWarning = storm.shiftTimer >= shiftWarnStart;

      if (storm.shiftTimer >= storm.shiftCycleSeconds) {
        storm.shiftTimer -= storm.shiftCycleSeconds;
        storm.targetWindDirection = -storm.targetWindDirection;
        storm.windShiftWarning = false;
      }
    } else {
      storm.gustIntensity = 0;
      storm.gustActive = false;
      storm.windShiftWarning = false;
    }

    if (storm.stateTimer >= storm.activeDuration) {
      storm.state = STORM_STATE_CLEARING;
      storm.stateTimer = 0;
      storm.gustIntensity = 0;
      storm.gustActive = false;
      storm.windShiftWarning = false;
    }
  } else {
    // STORM_STATE_CLEARING
    const targetIntensity = 0.05;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 2.2);
    storm.gustIntensity = 0;
    storm.gustActive = false;
    storm.windShiftWarning = false;

    if (storm.stateTimer >= storm.clearingDuration) {
      storm.state = STORM_STATE_WARNING;
      storm.stateTimer = 0;
    }
  }

  // Smoothly slew effectiveWindDirection toward targetWindDirection (no instant snaps)
  const dirDiff = storm.targetWindDirection - storm.effectiveWindDirection;
  const maxSlew = STORM_WIND_SLEW_RATE * deltaTime;
  if (Math.abs(dirDiff) <= maxSlew) {
    storm.effectiveWindDirection = storm.targetWindDirection;
  } else {
    storm.effectiveWindDirection += Math.sign(dirDiff) * maxSlew;
  }
  storm.windDirection = storm.effectiveWindDirection >= 0 ? 1 : -1;
}

/**
 * Returns remaining seconds in the given storm's current lifecycle phase.
 */
function getStormPhaseRemaining(storm) {
  if (storm.state === STORM_STATE_WARNING) {
    return Math.max(0, storm.warningDuration - storm.stateTimer);
  }
  if (storm.state === STORM_STATE_ACTIVE) {
    return Math.max(0, storm.activeDuration - storm.stateTimer);
  }
  return Math.max(0, storm.clearingDuration - storm.stateTimer);
}

/**
 * Updates storm movement along the route and applies environmental wind
 * forces to the existing balance and inclinometer systems.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 * @param {Object} load - Current loadState.
 * @param {Object} balance - Current balanceState.
 */
function updateStorms(deltaTime, route, load, balance) {
  if (!route || !route.centerline || route.totalLength <= 0) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  const prevGustActive = Boolean(stormSystemState.gustActive);
  const dynamicEnabled =
    typeof currentLevelConfig !== "undefined" &&
    (currentLevelConfig.id === 3 ||
      currentLevelConfig.id === 4 ||
      currentLevelConfig.id === 5);

  const cargoProgress =
    load && Number.isFinite(load.progress)
      ? Math.max(0, Math.min(1, load.progress))
      : 0;
  const progressMultiplier = dynamicEnabled
    ? 1 + STORM_LEVEL3_MAX_PROG_MULT * cargoProgress
    : 1;

  let totalWindRate = 0;
  let inStorm = false;
  let nearStorm = false;
  let anyActive = false;
  let anyWarning = false;
  let activeName = "";
  let dominantDir = 0;
  let dominantEffectiveDir = 0;
  let nearestDist = Infinity;
  let focalStorm = null;

  for (let i = 0; i < stormSystemState.storms.length; i++) {
    const storm = stormSystemState.storms[i];

    // 1. State transition, gusts, and direction shifts
    updateSingleStormState(storm, safeDelta, dynamicEnabled);

    // 2. Smooth patrol movement along route bounds
    storm.progress += storm.moveSpeed * safeDelta;
    if (storm.progress >= storm.maxProgress) {
      storm.progress = storm.maxProgress;
      storm.moveSpeed = -Math.abs(storm.moveSpeed);
    } else if (storm.progress <= storm.minProgress) {
      storm.progress = storm.minProgress;
      storm.moveSpeed = Math.abs(storm.moveSpeed);
    }

    if (typeof sampleRouteAtDistance === "function") {
      const sample = sampleRouteAtDistance(route, storm.progress * route.totalLength);
      storm.x = sample.x;
      storm.y = sample.y;
      storm.tx = sample.tx;
      storm.ty = sample.ty;
    }

    if (storm.state === STORM_STATE_ACTIVE) {
      anyActive = true;
    } else if (storm.state === STORM_STATE_WARNING) {
      anyWarning = true;
    }

    // 3. Check proximity to cargo vessel and compute smooth wind torque
    if (load && Number.isFinite(load.x) && Number.isFinite(load.y)) {
      const dist = Math.hypot(load.x - storm.x, load.y - storm.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        focalStorm = storm;
      }

      const outerReach = storm.radius + 32;

      if (dist <= outerReach && storm.state !== STORM_STATE_CLEARING) {
        if (storm.state === STORM_STATE_ACTIVE && dist <= storm.radius) {
          inStorm = true;
          activeName = storm.name;
          dominantDir = storm.windDirection;
          dominantEffectiveDir = storm.effectiveWindDirection;
        } else {
          nearStorm = true;
          if (!activeName) {
            activeName = storm.name;
            dominantDir = storm.windDirection;
            dominantEffectiveDir = storm.effectiveWindDirection;
          }
        }

        const falloff = Math.max(0, 1 - dist / outerReach);
        const stateFactor = storm.state === STORM_STATE_ACTIVE ? 1.0 : 0.18;
        const effectiveIntensity = storm.intensity + storm.gustIntensity;
        const windRate =
          storm.effectiveWindDirection *
          storm.maxWindForce *
          effectiveIntensity *
          progressMultiplier *
          falloff *
          stateFactor;
        totalWindRate += windRate;
      }
    }
  }

  // Evaluate fixed-position tidal cross-current surges (Level 4)
  if (
    Array.isArray(stormSystemState.surges) &&
    stormSystemState.surges.length > 0 &&
    load &&
    Number.isFinite(load.x) &&
    Number.isFinite(load.y)
  ) {
    for (let s = 0; s < stormSystemState.surges.length; s++) {
      const surge = stormSystemState.surges[s];
      const dist = Math.hypot(load.x - surge.x, load.y - surge.y);
      if (dist <= surge.radius) {
        const falloff = Math.max(0, 1 - dist / surge.radius);
        totalWindRate += surge.windDirection * surge.maxForce * falloff;
        nearStorm = true;
        if (!activeName) {
          activeName = surge.name;
          dominantDir = surge.windDirection;
          dominantEffectiveDir = surge.windDirection;
        }
      }
    }
  }

  // Evaluate The Tempest Eye (Level 5 centerpiece)
  let inEye = false;
  let inWall = false;
  const eye = stormSystemState.tempestEye;
  if (eye) {
    eye.shiftTimer += safeDelta;
    if (eye.shiftTimer >= eye.shiftCycleSeconds) {
      eye.shiftTimer -= eye.shiftCycleSeconds;
      eye.targetWindDirection *= -1;
    }
    eye.windShiftWarning =
      eye.shiftCycleSeconds - eye.shiftTimer <= eye.shiftWarningSeconds;

    const dirDiff = eye.targetWindDirection - eye.effectiveWindDirection;
    const dirStep = STORM_WIND_SLEW_RATE * safeDelta;
    if (Math.abs(dirDiff) <= dirStep) {
      eye.effectiveWindDirection = eye.targetWindDirection;
      eye.windDirection = eye.targetWindDirection;
    } else {
      eye.effectiveWindDirection += Math.sign(dirDiff) * dirStep;
    }

    eye.lightningTimer -= safeDelta;
    if (eye.lightningTimer <= 0) {
      eye.lightningTimer = 4.5;
      eye.lightningFlash = 1.0;
    } else if (eye.lightningFlash > 0) {
      eye.lightningFlash = Math.max(0, eye.lightningFlash - 3.2 * safeDelta);
    }

    if (load && Number.isFinite(load.x) && Number.isFinite(load.y)) {
      const distEye = Math.hypot(load.x - eye.x, load.y - eye.y);
      if (distEye <= eye.eyeRadius) {
        inEye = true;
        activeName = "Tempest Eye (Safe)";
        dominantDir = eye.windDirection;
        dominantEffectiveDir = eye.effectiveWindDirection;
        totalWindRate += eye.effectiveWindDirection * eye.maxWindForce * 0.14;
      } else if (distEye <= eye.outerRadius) {
        inWall = true;
        inStorm = true;
        activeName = "Tempest Wall";
        dominantDir = eye.windDirection;
        dominantEffectiveDir = eye.effectiveWindDirection;
        const wallDepth =
          1 - Math.abs(distEye - (eye.eyeRadius + eye.outerRadius) * 0.5) /
              ((eye.outerRadius - eye.eyeRadius) * 0.65);
        const factor = Math.max(0.35, Math.min(1.0, wallDepth));
        totalWindRate +=
          eye.effectiveWindDirection *
          eye.maxWindForce *
          factor *
          progressMultiplier;
      }
    }
  }
  stormSystemState.inTempestEye = inEye;
  stormSystemState.inTempestWall = inWall;

  stormSystemState.cargoInStorm = inStorm;
  stormSystemState.cargoNearStorm = nearStorm;
  stormSystemState.activeStormName = activeName;
  stormSystemState.activeWindRate = totalWindRate;
  stormSystemState.progressMultiplier = progressMultiplier;

  const hudStorm = focalStorm || stormSystemState.storms[0] || null;
  if (hudStorm) {
    stormSystemState.windDirection = dominantDir || hudStorm.windDirection;
    stormSystemState.effectiveWindDirection =
      dominantDir !== 0 ? dominantEffectiveDir : hudStorm.effectiveWindDirection;
    stormSystemState.windIntensityRatio =
      (hudStorm.intensity + hudStorm.gustIntensity) * progressMultiplier;
    stormSystemState.gustActive = hudStorm.gustActive;
    stormSystemState.gustCountdown = Math.max(
      0,
      Math.max(0.5, hudStorm.gustCycleSeconds - hudStorm.gustDurationSeconds) -
        hudStorm.gustTimer
    );
    stormSystemState.windShiftWarning = hudStorm.windShiftWarning;
    stormSystemState.windShiftCountdown = Math.max(
      0,
      hudStorm.shiftCycleSeconds - hudStorm.shiftTimer
    );
    stormSystemState.nextWindDirection = -hudStorm.targetWindDirection;
    stormSystemState.stateTimeRemaining = getStormPhaseRemaining(hudStorm);
  }

  if (
    stormSystemState.gustActive &&
    !prevGustActive &&
    (inStorm || nearStorm) &&
    typeof playAudioSfx === "function"
  ) {
    playAudioSfx("gust");
  }

  stormSystemState.overallStatus = inStorm
    ? "ACTIVE"
    : nearStorm || anyWarning
    ? "WARNING"
    : anyActive
    ? "ACTIVE"
    : "CLEARING";

  // Smooth environmental screen tint when inside or near an active storm
  const gustTint = stormSystemState.gustActive && inStorm ? 0.05 : 0;
  const targetTint = (inStorm ? 0.16 : nearStorm ? 0.06 : 0) + gustTint;
  stormSystemState.screenTintAlpha +=
    (targetTint - stormSystemState.screenTintAlpha) * Math.min(1, safeDelta * 3.5);

  // Apply wind drift through existing balance & inclinometer setters (no duplicate math)
  if (
    Math.abs(totalWindRate) > 0.01 &&
    balance &&
    Number.isFinite(balance.inclinationAngle) &&
    typeof setInclinationAngle === "function"
  ) {
    setInclinationAngle(balance.inclinationAngle + totalWindRate * safeDelta);
    if (typeof setInclinometerAngle === "function") {
      setInclinometerAngle(balance.inclinationAngle);
    }
  }
}
