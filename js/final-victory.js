/**
 * Azimuth Needle Inclinometer - Phase 18: Final Victory Experience (Level 5)
 * Handles the "TEMPEST CONQUERED" completion sequence when Level 5 finishes:
 * clearing storm clouds, calmer golden-dawn ocean transition, golden route path,
 * and interactive REPLAY FINAL CHART / RETURN TO WORLD MAP buttons.
 */

const finalVictoryState = {
  active: false,
  timer: 0,
  calmProgress: 0, // 0..1 animation progress
};

/**
 * Resets final victory animation state.
 */
function initFinalVictory() {
  finalVictoryState.active = false;
  finalVictoryState.timer = 0;
  finalVictoryState.calmProgress = 0;
}

/**
 * Updates the final victory animation when Level 5 is completed.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 */
function updateFinalVictory(deltaTime) {
  const isLevel5Finished =
    typeof currentLevelConfig !== "undefined" &&
    currentLevelConfig.id === 5 &&
    typeof scoringState !== "undefined" &&
    Boolean(scoringState.runFinished);

  if (!isLevel5Finished) {
    finalVictoryState.active = false;
    finalVictoryState.calmProgress = 0;
    return;
  }

  finalVictoryState.active = true;
  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  finalVictoryState.timer += safeDelta;
  finalVictoryState.calmProgress = Math.min(
    1,
    finalVictoryState.calmProgress + safeDelta * 0.45
  );
}

/**
 * Draws the golden navigation path along the route during final victory.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {Object} route - Precomputed ROUTE_GEOMETRY.
 */
function drawFinalVictoryRouteGlow(ctx, route) {
  if (!finalVictoryState.active || !route || !route.centerline) {
    return;
  }

  const alpha = (0.35 + 0.45 * finalVictoryState.calmProgress).toFixed(3);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < route.centerline.length; i++) {
    const pt = route.centerline[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
  ctx.lineWidth = 4.5;
  ctx.shadowColor = "rgba(250, 204, 21, 0.7)";
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.restore();
}

/**
 * Returns hit rectangles for REPLAY FINAL CHART and RETURN TO WORLD MAP buttons.
 */
function getFinalVictoryButtonRects(viewWidth, viewHeight) {
  const cardW = Math.min(360, viewWidth - 40);
  const cardH = 278;
  const cardX = viewWidth * 0.5 - cardW * 0.5;
  const cardY = viewHeight * 0.5 - cardH * 0.5;
  const btnW = (cardW - 52) * 0.5;
  const btnH = 26;
  const btnY = cardY + cardH - 38;

  return {
    cardX,
    cardY,
    cardW,
    cardH,
    replayRect: { x: cardX + 20, y: btnY, width: btnW, height: btnH },
    mapRect: { x: cardX + 32 + btnW, y: btnY, width: btnW, height: btnH },
  };
}

function isPointInFinalVictoryButton(worldX, worldY, viewWidth, viewHeight) {
  if (!finalVictoryState.active) {
    return false;
  }
  const { replayRect, mapRect } = getFinalVictoryButtonRects(viewWidth, viewHeight);
  const inReplay =
    worldX >= replayRect.x &&
    worldX <= replayRect.x + replayRect.width &&
    worldY >= replayRect.y &&
    worldY <= replayRect.y + replayRect.height;
  const inMap =
    worldX >= mapRect.x &&
    worldX <= mapRect.x + mapRect.width &&
    worldY >= mapRect.y &&
    worldY <= mapRect.y + mapRect.height;
  return inReplay || inMap;
}

/**
 * Handles clicks inside the TEMPEST CONQUERED overlay buttons.
 *
 * @returns {boolean} True if a button click was handled.
 */
function handleFinalVictoryClick(worldX, worldY, viewWidth, viewHeight) {
  if (!finalVictoryState.active) {
    return false;
  }
  const { replayRect, mapRect } = getFinalVictoryButtonRects(viewWidth, viewHeight);
  if (
    worldX >= replayRect.x &&
    worldX <= replayRect.x + replayRect.width &&
    worldY >= replayRect.y &&
    worldY <= replayRect.y + replayRect.height
  ) {
    if (typeof resetRouteRun === "function") {
      resetRouteRun();
    }
    return true;
  }
  if (
    worldX >= mapRect.x &&
    worldX <= mapRect.x + mapRect.width &&
    worldY >= mapRect.y &&
    worldY <= mapRect.y + mapRect.height
  ) {
    if (typeof switchScreen === "function") {
      switchScreen(SCREEN_TITLE);
    }
    return true;
  }
  return false;
}

/**
 * Draws the TEMPEST CONQUERED full-screen completion overlay for Level 5.
 */
function drawFinalVictoryOverlay(ctx, viewWidth, viewHeight) {
  if (!finalVictoryState.active || typeof scoringState === "undefined") {
    return;
  }

  const p = finalVictoryState.calmProgress;
  const { cardX, cardY, cardW, cardH, replayRect, mapRect } =
    getFinalVictoryButtonRects(viewWidth, viewHeight);

  ctx.save();

  // Golden-dawn calm sea atmospheric transition
  const backdrop = ctx.createRadialGradient(
    viewWidth * 0.5,
    viewHeight * 0.45,
    20,
    viewWidth * 0.5,
    viewHeight * 0.5,
    Math.max(viewWidth, viewHeight) * 0.7
  );
  backdrop.addColorStop(0, `rgba(250, 204, 21, ${(0.16 * p).toFixed(3)})`);
  backdrop.addColorStop(1, "rgba(2, 6, 18, 0.72)");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  // Celebratory rotating golden compass halo behind card
  ctx.save();
  ctx.translate(viewWidth * 0.5, cardY + 28);
  ctx.rotate(finalVictoryState.timer * 0.35);
  ctx.strokeStyle = `rgba(250, 204, 21, ${(0.22 * p).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 146, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Card housing
  ctx.shadowColor = "rgba(250, 204, 21, 0.32)";
  ctx.shadowBlur = 26;
  ctx.fillStyle = "rgba(6, 20, 42, 0.96)";
  ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Title & Subtitle
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fef08a";
  ctx.font = '700 19px Georgia, "Times New Roman", serif';
  ctx.fillText("TEMPEST CONQUERED", viewWidth * 0.5, cardY + 28);

  ctx.fillStyle = "#67e8f9";
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText("THE FINAL VOYAGE IS COMPLETE", viewWidth * 0.5, cardY + 48);

  ctx.fillStyle = "#34d399";
  ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText("ALL 5 CHARTS COMPLETED", viewWidth * 0.5, cardY + 64);

  // 3-Star display
  if (typeof drawStarIcon === "function") {
    for (let s = 0; s < 3; s++) {
      drawStarIcon(
        ctx,
        viewWidth * 0.5 - 32 + s * 32,
        cardY + 90,
        12,
        s < scoringState.stars
      );
    }
  }

  // Summary rows
  const formatTime =
    typeof formatRunTime === "function"
      ? formatRunTime(scoringState.elapsedRunTime)
      : `${Math.round(scoringState.elapsedRunTime)}s`;
  const rows = [
    ["FINAL SCORE", `${scoringState.score}`, "#facc15"],
    ["COMPLETION TIME", formatTime, "#67e8f9"],
    ["AVG STABILITY", `${scoringState.averageStability}%`, "#34d399"],
    ["MAX COMBO", `x${scoringState.maxComboReached}`, "#fde047"],
    ["MISTAKES", `${scoringState.mistakes}`, scoringState.mistakes > 0 ? "#f87171" : "#34d399"],
  ];

  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  for (let i = 0; i < rows.length; i++) {
    const ry = cardY + 122 + i * 20;
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(186, 230, 253, 0.82)";
    ctx.fillText(rows[i][0], cardX + 28, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = rows[i][2];
    ctx.fillText(rows[i][1], cardX + cardW - 28, ry);
  }

  // Action buttons
  const btns = [
    { rect: replayRect, label: "REPLAY FINAL CHART", color: "#67e8f9" },
    { rect: mapRect, label: "RETURN TO WORLD MAP", color: "#facc15" },
  ];
  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    ctx.fillStyle = "rgba(11, 34, 66, 0.95)";
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(b.rect.x, b.rect.y, b.rect.width, b.rect.height, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = b.color;
    ctx.textAlign = "center";
    ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      b.label,
      b.rect.x + b.rect.width * 0.5,
      b.rect.y + b.rect.height * 0.5 + 0.5
    );
  }

  ctx.restore();
}
