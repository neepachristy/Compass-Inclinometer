/**
 * Azimuth Needle Inclinometer - Phase 18: Collapsing Passages (Level 5)
 * Implements timed route gates cycling through OPEN -> WARNING -> CLOSING ->
 * CLOSED -> REOPENING -> OPEN with advance countdowns, fair obstruction
 * (never teleporting or softlocking cargo), and HUD status telemetry.
 */

const PASSAGE_STATE_OPEN = "OPEN";
const PASSAGE_STATE_WARNING = "WARNING";
const PASSAGE_STATE_CLOSING = "CLOSING";
const PASSAGE_STATE_CLOSED = "CLOSED";
const PASSAGE_STATE_REOPENING = "REOPENING";

const PASSAGE_DEFINITIONS = [
  {
    id: "west-gate",
    name: "West Reef Gate",
    progress: 0.35,
    branch: "port",
    halfSpan: 0.032,
    openDuration: 7.5,
    warningDuration: 3.0,
    closingDuration: 1.0,
    closedDuration: 3.2,
    reopeningDuration: 1.3,
    initialState: PASSAGE_STATE_OPEN,
    initialTimer: 5.5,
  },
  {
    id: "crown-gate",
    name: "Crown Narrows Gate",
    progress: 0.67,
    branch: "starboard",
    halfSpan: 0.032,
    openDuration: 8.0,
    warningDuration: 3.0,
    closingDuration: 1.0,
    closedDuration: 3.0,
    reopeningDuration: 1.3,
    initialState: PASSAGE_STATE_WARNING,
    initialTimer: 2.6,
  },
];

const passageSystemState = {
  passages: [],
  nextPassageName: "",
  nextPassageState: "OPEN",
  nextCountdown: 0,
  blockedMessageTimer: 0,
  penaltyCooldown: 0,
};

/**
 * Initializes or resets collapsing passage gates for the active level.
 *
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function initPassageEvents(route) {
  passageSystemState.passages = [];
  passageSystemState.nextPassageName = "";
  passageSystemState.nextPassageState = "OPEN";
  passageSystemState.nextCountdown = 0;
  passageSystemState.blockedMessageTimer = 0;
  passageSystemState.penaltyCooldown = 0;

  const isLevel5 =
    typeof currentLevelConfig !== "undefined" && currentLevelConfig.id === 5;
  if (!isLevel5 || !route || route.totalLength <= 0) {
    return;
  }

  for (let i = 0; i < PASSAGE_DEFINITIONS.length; i++) {
    const def = PASSAGE_DEFINITIONS[i];
    const sample =
      typeof sampleRouteForBranch === "function"
        ? sampleRouteForBranch(route, def.progress, def.branch)
        : typeof sampleRouteAtDistance === "function"
        ? sampleRouteAtDistance(route, def.progress * route.totalLength)
        : { x: 0, y: 0, tx: 1, ty: 0 };

    passageSystemState.passages.push({
      ...def,
      state: def.initialState,
      timer: def.initialTimer,
      x: sample.x,
      y: sample.y,
      tx: sample.tx,
      ty: sample.ty,
    });
  }
}

/**
 * Advances passage state machines and enforces fair gate obstruction.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} load - Current loadState.
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function updatePassageEvents(deltaTime, load, route) {
  if (passageSystemState.passages.length === 0) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  if (passageSystemState.blockedMessageTimer > 0) {
    passageSystemState.blockedMessageTimer = Math.max(
      0,
      passageSystemState.blockedMessageTimer - safeDelta
    );
  }
  if (passageSystemState.penaltyCooldown > 0) {
    passageSystemState.penaltyCooldown = Math.max(
      0,
      passageSystemState.penaltyCooldown - safeDelta
    );
  }

  let focusPassage = passageSystemState.passages[0];
  let bestPriority = -1;

  for (let i = 0; i < passageSystemState.passages.length; i++) {
    const p = passageSystemState.passages[i];
    p.timer -= safeDelta;

    while (p.timer <= 0) {
      if (p.state === PASSAGE_STATE_OPEN) {
        p.state = PASSAGE_STATE_WARNING;
        p.timer += p.warningDuration;
      } else if (p.state === PASSAGE_STATE_WARNING) {
        p.state = PASSAGE_STATE_CLOSING;
        p.timer += p.closingDuration;
      } else if (p.state === PASSAGE_STATE_CLOSING) {
        p.state = PASSAGE_STATE_CLOSED;
        p.timer += p.closedDuration;
      } else if (p.state === PASSAGE_STATE_CLOSED) {
        p.state = PASSAGE_STATE_REOPENING;
        p.timer += p.reopeningDuration;
      } else {
        p.state = PASSAGE_STATE_OPEN;
        p.timer += p.openDuration;
      }
    }

    const priority =
      p.state === PASSAGE_STATE_CLOSED
        ? 4
        : p.state === PASSAGE_STATE_CLOSING
        ? 3
        : p.state === PASSAGE_STATE_WARNING
        ? 2
        : 1;
    if (priority > bestPriority) {
      bestPriority = priority;
      focusPassage = p;
    }

    // Fair obstruction check when passage is CLOSED
    if (
      p.state === PASSAGE_STATE_CLOSED &&
      load &&
      route &&
      route.totalLength > 0 &&
      (p.branch === "main" || load.branchChoice === p.branch)
    ) {
      const gateMin = p.progress - p.halfSpan;
      const gateMax = p.progress + p.halfSpan;
      if (load.progress >= gateMin && load.progress <= gateMax) {
        passageSystemState.blockedMessageTimer = 1.2;
        load.speed *= Math.max(0.2, 1 - 3.5 * safeDelta);
        if (passageSystemState.penaltyCooldown <= 0) {
          passageSystemState.penaltyCooldown = 2.5;
          if (typeof registerMistakePenalty === "function") {
            registerMistakePenalty("PASSAGE CLOSED");
          }
        }
      }
    }
  }

  if (focusPassage) {
    passageSystemState.nextPassageName = focusPassage.name;
    passageSystemState.nextPassageState = focusPassage.state;
    passageSystemState.nextCountdown = Math.max(0, focusPassage.timer);
  }
}

/**
 * Draws collapsing passage gate visuals and countdown badges on the route.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawPassageEvents(ctx, time) {
  if (passageSystemState.passages.length === 0) {
    return;
  }

  ctx.save();
  for (let i = 0; i < passageSystemState.passages.length; i++) {
    const p = passageSystemState.passages[i];
    const nx = -p.ty;
    const ny = p.tx;
    const halfW = 19;

    const isClosed = p.state === PASSAGE_STATE_CLOSED;
    const isClosing = p.state === PASSAGE_STATE_CLOSING;
    const isWarning = p.state === PASSAGE_STATE_WARNING;
    const color = isClosed || isClosing
      ? "#ef4444"
      : isWarning
      ? "#fbbf24"
      : "#38bdf8";

    ctx.strokeStyle = color;
    ctx.lineWidth = isClosed ? 4.5 : isWarning ? 2.5 : 1.6;
    if (!isClosed && !isClosing) {
      ctx.setLineDash([4, 4]);
    }
    ctx.beginPath();
    ctx.moveTo(p.x - nx * halfW, p.y - ny * halfW);
    ctx.lineTo(p.x + nx * halfW, p.y + ny * halfW);
    ctx.stroke();
    ctx.setLineDash([]);

    // Only show gate countdown pill when WARNING, CLOSING, or CLOSED
    if (isWarning || isClosing || isClosed) {
      const sec = Math.max(1, Math.ceil(p.timer));
      const tag = isClosed
        ? `CLOSED ${sec}s`
        : isWarning
        ? `CLOSING ${sec}s`
        : "LOCKING";

      ctx.font = '700 7.5px "Segoe UI", system-ui, sans-serif';
      const w = ctx.measureText(tag).width + 8;
      const ly = p.y - 17;
      ctx.fillStyle = "rgba(4, 11, 24, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x - w * 0.5, ly - 6, w, 12, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, p.x, ly + 0.5);
    }
  }
  ctx.restore();
}
