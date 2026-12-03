/**
 * Azimuth Needle Inclinometer - Phase 7: Keyboard & Mouse Controls
 * Handles player-controlled inclination adjustment via keyboard (ArrowUp/Down, A/D)
 * and mouse drag interaction, integrated with the balance and inclinometer modules.
 */

const INCLINATION_KEY_SPEED = 42; // Degrees per second when holding a key

// Reusable input state
const controlState = {
  activeKeys: new Set(),
  increaseHeld: false,
  decreaseHeld: false,
  isDragging: false,
  dragTarget: null, // "inclinometer" | "balance" | null
  isHoveringControl: false,
  dragStartX: 0,
  dragStartAngle: 0,
  initialized: false,
};

// Stored bound listener references for clean registration/removal
let boundKeyDownHandler = null;
let boundKeyUpHandler = null;
let boundBlurHandler = null;

/**
 * Maps a keyboard event key to an inclination action ("increase" | "decrease" | null).
 *
 * @param {KeyboardEvent} event - Browser keyboard event.
 * @returns {string|null} Action name or null if unrelated.
 */
function getInclinationKeyAction(event) {
  if (event.key === "ArrowUp" || event.key === "d" || event.key === "D") {
    return "increase";
  }
  if (event.key === "ArrowDown" || event.key === "a" || event.key === "A") {
    return "decrease";
  }
  return null;
}

/**
 * Recomputes held direction flags from the activeKeys set.
 */
function syncHeldKeyFlags() {
  let inc = false;
  let dec = false;
  controlState.activeKeys.forEach((key) => {
    if (key === "ArrowUp" || key === "d" || key === "D") {
      inc = true;
    } else if (key === "ArrowDown" || key === "a" || key === "A") {
      dec = true;
    }
  });
  controlState.increaseHeld = inc;
  controlState.decreaseHeld = dec;
}

/**
 * Clears all active keyboard and drag input states (e.g. on window blur).
 */
function resetControlInputs() {
  controlState.activeKeys.clear();
  controlState.increaseHeld = false;
  controlState.decreaseHeld = false;
  controlState.isDragging = false;
  controlState.dragTarget = null;
}

/**
 * Handles keydown events for inclination adjustment without blocking browser shortcuts.
 *
 * @param {KeyboardEvent} event - Browser keyboard event.
 */
function handleKeyDown(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const action = getInclinationKeyAction(event);
  if (!action) {
    return;
  }

  // Only consume arrow scrolling when actively on the Route Screen
  if (
    typeof currentScreen !== "undefined" &&
    currentScreen === SCREEN_ROUTE &&
    (event.key === "ArrowUp" || event.key === "ArrowDown")
  ) {
    event.preventDefault();
  }

  controlState.activeKeys.add(event.key);
  syncHeldKeyFlags();
}

/**
 * Handles keyup events to stop continuous inclination adjustment.
 *
 * @param {KeyboardEvent} event - Browser keyboard event.
 */
function handleKeyUp(event) {
  if (controlState.activeKeys.has(event.key)) {
    controlState.activeKeys.delete(event.key);
    syncHeldKeyFlags();
  }
}

/**
 * Applies a player-controlled inclination angle to both the balance system
 * and the inclinometer needle (keeping azimuthHeading separate).
 *
 * @param {number} angleDeg - Desired inclination angle in degrees.
 */
function applyPlayerInclination(angleDeg) {
  if (typeof setInclinationAngle === "function") {
    setInclinationAngle(angleDeg);
  }
  if (
    typeof setInclinometerAngle === "function" &&
    typeof balanceState !== "undefined"
  ) {
    setInclinometerAngle(balanceState.inclinationAngle);
  }
}

/**
 * Updates player-controlled inclination based on held keyboard keys and deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function updateControls(deltaTime) {
  if (
    typeof currentScreen !== "undefined" &&
    (currentScreen !== SCREEN_ROUTE || transitionPhase !== "idle")
  ) {
    return;
  }

  const direction =
    (controlState.increaseHeld ? 1 : 0) - (controlState.decreaseHeld ? 1 : 0);

  if (direction !== 0 && !controlState.isDragging && typeof balanceState !== "undefined") {
    const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
    const nextAngle =
      balanceState.inclinationAngle + direction * INCLINATION_KEY_SPEED * safeDelta;
    applyPlayerInclination(nextAngle);
  }
}

/**
 * Initializes keyboard (and later mouse) control listeners exactly once.
 */
function initControls() {
  if (controlState.initialized) {
    return;
  }

  // Switch balance and inclinometer from demo oscillation to player control
  if (typeof balanceState !== "undefined") {
    balanceState.testMode = false;
  }
  if (typeof inclinometerState !== "undefined") {
    inclinometerState.demoMode = false;
  }

  boundKeyDownHandler = handleKeyDown;
  boundKeyUpHandler = handleKeyUp;
  boundBlurHandler = resetControlInputs;

  window.addEventListener("keydown", boundKeyDownHandler);
  window.addEventListener("keyup", boundKeyUpHandler);
  window.addEventListener("blur", boundBlurHandler);

  controlState.initialized = true;
}

/**
 * Removes registered control event listeners for clean teardown if needed.
 */
function destroyControls() {
  if (!controlState.initialized) {
    return;
  }

  if (boundKeyDownHandler) {
    window.removeEventListener("keydown", boundKeyDownHandler);
  }
  if (boundKeyUpHandler) {
    window.removeEventListener("keyup", boundKeyUpHandler);
  }
  if (boundBlurHandler) {
    window.removeEventListener("blur", boundBlurHandler);
  }

  resetControlInputs();
  controlState.initialized = false;
}
