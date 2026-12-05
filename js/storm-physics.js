/**
 * Azimuth Needle Inclinometer - Phase 11 (2/3): Storm Movement & Environmental Effects
 * Advances storm warning/active/clearing states, patrols storms along ROUTE_GEOMETRY,
 * and applies smooth wind torque to balanceState and inclinometerState.
 */

/**
 * Advances a single storm's state machine (warning -> active -> clearing)
 * and smooth intensity easing.
 *
 * @param {Object} storm - Individual storm object from stormSystemState.storms.
 * @param {number} deltaTime - Elapsed frame time in seconds.
 */
function updateSingleStormState(storm, deltaTime) {
  storm.stateTimer += deltaTime;

  if (storm.state === STORM_STATE_WARNING) {
    const targetIntensity = 0.28;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 3);
    if (storm.stateTimer >= storm.warningDuration) {
      storm.state = STORM_STATE_ACTIVE;
      storm.stateTimer = 0;
    }
  } else if (storm.state === STORM_STATE_ACTIVE) {
    const targetIntensity = 1.0;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 2.5);
    if (storm.stateTimer >= storm.activeDuration) {
      storm.state = STORM_STATE_CLEARING;
      storm.stateTimer = 0;
    }
  } else {
    // STORM_STATE_CLEARING
    const targetIntensity = 0.05;
    storm.intensity += (targetIntensity - storm.intensity) * Math.min(1, deltaTime * 2.2);
    if (storm.stateTimer >= storm.clearingDuration) {
      storm.state = STORM_STATE_WARNING;
      storm.stateTimer = 0;
    }
  }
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
  let totalWindRate = 0;
  let inStorm = false;
  let nearStorm = false;
  let anyActive = false;
  let anyWarning = false;
  let activeName = "";
  let dominantDir = 0;

  for (let i = 0; i < stormSystemState.storms.length; i++) {
    const storm = stormSystemState.storms[i];

    // 1. State transition & intensity easing
    updateSingleStormState(storm, safeDelta);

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
      const outerReach = storm.radius + 32;

      if (dist <= outerReach && storm.state !== STORM_STATE_CLEARING) {
        if (storm.state === STORM_STATE_ACTIVE && dist <= storm.radius) {
          inStorm = true;
          activeName = storm.name;
          dominantDir = storm.windDirection;
        } else {
          nearStorm = true;
          if (!activeName) {
            activeName = storm.name;
          }
        }

        const falloff = Math.max(0, 1 - dist / outerReach);
        const stateFactor = storm.state === STORM_STATE_ACTIVE ? 1.0 : 0.18;
        const windRate =
          storm.windDirection *
          storm.maxWindForce *
          storm.intensity *
          falloff *
          stateFactor;
        totalWindRate += windRate;
      }
    }
  }

  stormSystemState.cargoInStorm = inStorm;
  stormSystemState.cargoNearStorm = nearStorm;
  stormSystemState.activeStormName = activeName;
  stormSystemState.activeWindRate = totalWindRate;
  stormSystemState.windDirection = dominantDir;
  stormSystemState.overallStatus = inStorm
    ? "ACTIVE"
    : nearStorm || anyWarning
    ? "WARNING"
    : anyActive
    ? "ACTIVE"
    : "CLEARING";

  // Smooth environmental screen tint when inside or near an active storm
  const targetTint = inStorm ? 0.16 : nearStorm ? 0.06 : 0;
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
