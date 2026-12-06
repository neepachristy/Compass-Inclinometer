/**
 * Azimuth Needle Inclinometer - Phase 7: Keyboard & Mouse Controls
 * Handles player-controlled inclination adjustment via keyboard (ArrowUp/Down, A/D)
 * and mouse drag interaction, integrated with the balance and inclinometer modules.
 */

const INCLINATION_KEY_SPEED = 42; // Degrees per second when holding a key
const INCLINATION_DRAG_SENSITIVITY = 0.45; // Degrees per virtual pixel dragged

// Reusable input state
const controlState = {
  activeKeys: new Set(),
  increaseHeld: false,
  decreaseHeld: false,
  forwardHeld: false,
  backwardHeld: false,
  isDragging: false,
  dragTarget: null, // "inclinometer" | "balance" | null
  isHoveringControl: false,
  hoverTarget: null,
  dragStartX: 0,
  dragStartAngle: 0,
  initialized: false,
};

// Stored bound listener references for clean registration/removal
let boundKeyDownHandler = null;
let boundKeyUpHandler = null;
let boundMouseDownHandler = null;
let boundMouseMoveHandler = null;
let boundMouseUpHandler = null;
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
  if (event.key === "w" || event.key === "W") {
    return "forward";
  }
  if (event.key === "s" || event.key === "S") {
    return "backward";
  }
  return null;
}

/**
 * Recomputes held direction flags from the activeKeys set.
 */
function syncHeldKeyFlags() {
  let inc = false;
  let dec = false;
  let fwd = false;
  let bwd = false;
  controlState.activeKeys.forEach((key) => {
    if (key === "ArrowUp" || key === "d" || key === "D") {
      inc = true;
    } else if (key === "ArrowDown" || key === "a" || key === "A") {
      dec = true;
    } else if (key === "w" || key === "W") {
      fwd = true;
    } else if (key === "s" || key === "S") {
      bwd = true;
    }
  });
  controlState.increaseHeld = inc;
  controlState.decreaseHeld = dec;
  controlState.forwardHeld = fwd;
  controlState.backwardHeld = bwd;
}

/**
 * Clears all active keyboard and drag input states (e.g. on window blur).
 */
function resetControlInputs() {
  controlState.activeKeys.clear();
  controlState.increaseHeld = false;
  controlState.decreaseHeld = false;
  controlState.forwardHeld = false;
  controlState.backwardHeld = false;
  controlState.isDragging = false;
  controlState.dragTarget = null;
  controlState.isHoveringControl = false;
  controlState.hoverTarget = null;
  if (typeof canvas !== "undefined" && canvas) {
    canvas.style.cursor = "default";
  }
}

/**
 * Converts browser client coordinates to virtual world coordinates.
 *
 * @param {number} clientX - Pointer X in viewport pixels.
 * @param {number} clientY - Pointer Y in viewport pixels.
 * @returns {{x: number, y: number}|null} Virtual world coordinates or null.
 */
function clientToWorldCoords(clientX, clientY) {
  if (typeof canvas === "undefined" || !canvas) {
    return null;
  }
  const rect = canvas.getBoundingClientRect();
  const scaleX = viewWidth / Math.max(rect.width, 1);
  const scaleY = viewHeight / Math.max(rect.height, 1);
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

/**
 * Checks whether a virtual world point is inside the inclinometer dial
 * or the plumb-bob balance HUD panel.
 *
 * @param {number} worldX - Virtual world X.
 * @param {number} worldY - Virtual world Y.
 * @returns {"inclinometer"|"balance"|null} Hit control target or null.
 */
function hitTestInteractiveRig(worldX, worldY) {
  if (typeof getInclinometerLayout === "function") {
    const inc = getInclinometerLayout(viewWidth, viewHeight);
    const dist = Math.hypot(worldX - inc.cx, worldY - inc.cy);
    if (dist <= inc.radius + 12) {
      return "inclinometer";
    }
  }

  if (typeof getBalanceHUDLayout === "function") {
    const bal = getBalanceHUDLayout(viewWidth, viewHeight);
    if (
      worldX >= bal.panelX - 6 &&
      worldX <= bal.panelX + bal.panelW + 6 &&
      worldY >= bal.panelY - 6 &&
      worldY <= bal.panelY + bal.panelH + 6
    ) {
      return "balance";
    }
  }

  return null;
}

/**
 * Handles mousedown on the canvas to begin dragging the inclinometer or balance rig.
 *
 * @param {MouseEvent} event - Browser mouse event.
 */
function handleMouseDown(event) {
  if (event.button !== 0 || event.target !== canvas) {
    return;
  }
  if (
    typeof currentScreen === "undefined" ||
    currentScreen !== SCREEN_ROUTE ||
    transitionPhase !== "idle"
  ) {
    return;
  }

  const worldPt = clientToWorldCoords(event.clientX, event.clientY);
  if (!worldPt) {
    return;
  }

  // Handle VOYAGE COMPLETE / TEMPEST CONQUERED overlay click without triggering rig controls
  if (typeof scoringState !== "undefined" && scoringState.runFinished) {
    if (
      typeof handleFinalVictoryClick === "function" &&
      handleFinalVictoryClick(worldPt.x, worldPt.y, viewWidth, viewHeight)
    ) {
      return;
    }
    if (
      typeof isPointInRouteCompletionBackButton === "function" &&
      isPointInRouteCompletionBackButton(worldPt.x, worldPt.y, viewWidth, viewHeight) &&
      typeof switchScreen === "function"
    ) {
      switchScreen(SCREEN_TITLE);
    }
    return;
  }

  const hitTarget = hitTestInteractiveRig(worldPt.x, worldPt.y);
  if (!hitTarget) {
    return;
  }

  controlState.isDragging = true;
  controlState.dragTarget = hitTarget;
  controlState.dragStartX = worldPt.x;
  controlState.dragStartAngle =
    typeof balanceState !== "undefined" ? balanceState.inclinationAngle : 0;
  canvas.style.cursor = "grabbing";
}

/**
 * Handles mousemove across the window for smooth dragging and hover cursor feedback.
 *
 * @param {MouseEvent} event - Browser mouse event.
 */
function handleMouseMove(event) {
  if (
    typeof currentScreen === "undefined" ||
    currentScreen !== SCREEN_ROUTE ||
    transitionPhase !== "idle"
  ) {
    if (controlState.isDragging) {
      controlState.isDragging = false;
      controlState.dragTarget = null;
    }
    if (typeof canvas !== "undefined" && canvas) {
      canvas.style.cursor = "default";
    }
    return;
  }

  const worldPt = clientToWorldCoords(event.clientX, event.clientY);
  if (!worldPt) {
    return;
  }

  if (controlState.isDragging) {
    const deltaX = worldPt.x - controlState.dragStartX;
    const nextAngle =
      controlState.dragStartAngle + deltaX * INCLINATION_DRAG_SENSITIVITY;
    applyPlayerInclination(nextAngle);
    return;
  }

  // Show pointer cursor over VOYAGE COMPLETE or TEMPEST CONQUERED action buttons
  if (typeof scoringState !== "undefined" && scoringState.runFinished) {
    const overVictoryBtn =
      typeof isPointInFinalVictoryButton === "function" &&
      isPointInFinalVictoryButton(worldPt.x, worldPt.y, viewWidth, viewHeight);
    const overBackText =
      typeof isPointInRouteCompletionBackButton === "function" &&
      isPointInRouteCompletionBackButton(worldPt.x, worldPt.y, viewWidth, viewHeight);
    controlState.isHoveringControl = false;
    controlState.hoverTarget = null;
    canvas.style.cursor = overVictoryBtn || overBackText ? "pointer" : "default";
    return;
  }

  const hoverTarget = hitTestInteractiveRig(worldPt.x, worldPt.y);
  controlState.isHoveringControl = hoverTarget !== null;
  controlState.hoverTarget = hoverTarget;
  canvas.style.cursor = controlState.isHoveringControl ? "grab" : "default";
}

/**
 * Handles mouseup anywhere in the window so drag release always finishes cleanly.
 */
function handleMouseUp() {
  if (!controlState.isDragging) {
    return;
  }
  controlState.isDragging = false;
  controlState.dragTarget = null;
  if (typeof canvas !== "undefined" && canvas) {
    canvas.style.cursor = controlState.isHoveringControl ? "grab" : "default";
  }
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

  // Restart route run with R when voyage is complete
  if (event.key === "r" || event.key === "R") {
    if (
      !event.repeat &&
      typeof currentScreen !== "undefined" &&
      currentScreen === SCREEN_ROUTE &&
      transitionPhase === "idle" &&
      typeof scoringState !== "undefined" &&
      scoringState.runFinished &&
      typeof resetRouteRun === "function"
    ) {
      resetRouteRun();
    }
    return;
  }

  // Toggle friction mode once per press on the Route Screen (ignore key repeat)
  if (event.key === "f" || event.key === "F") {
    if (
      !event.repeat &&
      typeof currentScreen !== "undefined" &&
      currentScreen === SCREEN_ROUTE &&
      transitionPhase === "idle" &&
      typeof toggleFrictionMode === "function"
    ) {
      toggleFrictionMode();
    }
    return;
  }

  // Switch between Port (Q), Center (C), and Starboard (E) lanes or branches
  if (
    event.key === "q" ||
    event.key === "Q" ||
    event.key === "c" ||
    event.key === "C" ||
    event.key === "e" ||
    event.key === "E"
  ) {
    if (
      !event.repeat &&
      typeof currentScreen !== "undefined" &&
      currentScreen === SCREEN_ROUTE &&
      transitionPhase === "idle" &&
      (typeof scoringState === "undefined" || !scoringState.runFinished)
    ) {
      const isCenter = event.key === "c" || event.key === "C";
      const side = isCenter ? 0 : event.key === "q" || event.key === "Q" ? -1 : 1;
      if (
        typeof currentLevelConfig !== "undefined" &&
        currentLevelConfig.branchRoute &&
        typeof setBranchChoice === "function"
      ) {
        setBranchChoice(side);
      } else if (!isCenter && typeof setLaneChoice === "function") {
        setLaneChoice(side);
      }
    }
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
  boundMouseDownHandler = handleMouseDown;
  boundMouseMoveHandler = handleMouseMove;
  boundMouseUpHandler = handleMouseUp;
  boundBlurHandler = resetControlInputs;

  window.addEventListener("keydown", boundKeyDownHandler);
  window.addEventListener("keyup", boundKeyUpHandler);
  if (typeof canvas !== "undefined" && canvas) {
    canvas.addEventListener("mousedown", boundMouseDownHandler);
  }
  window.addEventListener("mousemove", boundMouseMoveHandler);
  window.addEventListener("mouseup", boundMouseUpHandler);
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
  if (boundMouseDownHandler && typeof canvas !== "undefined" && canvas) {
    canvas.removeEventListener("mousedown", boundMouseDownHandler);
  }
  if (boundMouseMoveHandler) {
    window.removeEventListener("mousemove", boundMouseMoveHandler);
  }
  if (boundMouseUpHandler) {
    window.removeEventListener("mouseup", boundMouseUpHandler);
  }
  if (boundBlurHandler) {
    window.removeEventListener("blur", boundBlurHandler);
  }

  resetControlInputs();
  controlState.initialized = false;
}
