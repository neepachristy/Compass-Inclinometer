/**
 * Azimuth Needle Inclinometer - Phase 12 (3/3): Scoring Visual Rendering
 * Renders the Route Screen Score/Timer/Combo/Stars HUD bar, feedback popups,
 * and the Voyage Complete summary overlay.
 */

/**
 * Formats seconds as MM:SS.
 *
 * @param {number} seconds - Elapsed time in seconds.
 * @returns {string} Formatted MM:SS string.
 */
function formatRunTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Draws a 5-point star icon at (cx, cy).
 */
function drawStarIcon(ctx, cx, cy, outerR, filled) {
  const innerR = outerR * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();

  if (filled) {
    ctx.fillStyle = "#facc15";
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

/**
 * Draws the compact Score, Timer, Combo, and Star Rating HUD bar
 * on the Route Screen without overlapping existing HUD or route elements.
 */
function drawScoringHUD(ctx, viewWidth, viewHeight) {
  ctx.save();

  const barW = 276;
  const barH = 26;
  const barX = Math.max(viewWidth * 0.5 - barW * 0.5, 294);
  const barY = viewHeight - 54;

  // Floating feedback banner above the scoring bar
  if (scoringState.feedbackTimer > 0 && scoringState.feedbackText) {
    const alpha = Math.min(1, scoringState.feedbackTimer * 1.4);
    ctx.globalAlpha = alpha;
    ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = scoringState.feedbackColor;
    ctx.fillText(scoringState.feedbackText, barX + barW * 0.5, barY - 4);
    ctx.globalAlpha = 1;
  }

  // Main HUD bar container
  ctx.fillStyle = "rgba(5, 17, 36, 0.9)";
  ctx.strokeStyle = "rgba(212, 175, 55, 0.55)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 13);
  ctx.fill();
  ctx.stroke();

  const midY = barY + barH * 0.5 + 0.5;
  ctx.textBaseline = "middle";

  // Score
  ctx.textAlign = "left";
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = "#facc15";
  ctx.fillText(`SCORE ${scoringState.score}`, barX + 12, midY);

  // Elapsed Timer
  ctx.textAlign = "center";
  ctx.fillStyle = "#67e8f9";
  ctx.fillText(formatRunTime(scoringState.elapsedRunTime), barX + 124, midY);

  // Combo Multiplier
  ctx.fillStyle =
    scoringState.comboMultiplier > 1 ? "#fde047" : "rgba(148, 163, 184, 0.85)";
  ctx.fillText(`x${scoringState.comboMultiplier}`, barX + 174, midY);

  // 3-Star Rating
  for (let s = 0; s < 3; s++) {
    drawStarIcon(ctx, barX + 216 + s * 18, midY - 0.5, 6, s < scoringState.stars);
  }

  ctx.restore();
}

/**
 * Draws the Voyage Complete summary card when the cargo reaches FINISH.
 */
function drawRouteCompletionOverlay(ctx, viewWidth, viewHeight) {
  if (!scoringState.runFinished) {
    return;
  }
  if (typeof finalVictoryState !== "undefined" && finalVictoryState.active) {
    return;
  }

  ctx.save();

  // Subtle dark navy backdrop
  ctx.fillStyle = "rgba(2, 6, 18, 0.62)";
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  const cardW = 320;
  const cardH = 224;
  const cardX = viewWidth * 0.5 - cardW * 0.5;
  const cardY = viewHeight * 0.5 - cardH * 0.5;

  // Card housing
  ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "rgba(7, 22, 44, 0.96)";
  ctx.strokeStyle = "rgba(245, 208, 97, 0.85)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Title
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fef08a";
  ctx.font = '700 18px Georgia, "Times New Roman", serif';
  ctx.fillText("VOYAGE COMPLETE", viewWidth * 0.5, cardY + 28);

  // Large 3-star display
  for (let s = 0; s < 3; s++) {
    drawStarIcon(ctx, viewWidth * 0.5 - 34 + s * 34, cardY + 62, 12, s < scoringState.stars);
  }

  // Summary metrics
  const rows = [
    ["FINAL SCORE", `${scoringState.score}`, "#facc15"],
    ["ELAPSED TIME", formatRunTime(scoringState.elapsedRunTime), "#67e8f9"],
    ["AVG STABILITY", `${scoringState.averageStability}%`, "#34d399"],
    ["MAX COMBO", `x${scoringState.maxComboReached}`, "#fde047"],
    ["MISTAKES", `${scoringState.mistakes}`, scoringState.mistakes > 0 ? "#f87171" : "#34d399"],
  ];

  ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
  for (let i = 0; i < rows.length; i++) {
    const ry = cardY + 96 + i * 20;
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(186, 230, 253, 0.78)";
    ctx.fillText(rows[i][0], cardX + 34, ry);

    ctx.textAlign = "right";
    ctx.fillStyle = rows[i][2];
    ctx.fillText(rows[i][1], cardX + cardW - 34, ry);
  }

  // Action prompt
  ctx.textAlign = "center";
  ctx.font = '600 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = "rgba(226, 232, 240, 0.8)";
  ctx.fillText("Press R to Sail Again   \u2022   Click BACK TO MAP", viewWidth * 0.5, cardY + cardH - 18);

  ctx.restore();
}

/**
 * Returns the virtual-world hit rectangle for the "Click BACK TO MAP"
 * prompt inside the VOYAGE COMPLETE overlay.
 *
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @returns {{x: number, y: number, width: number, height: number}}
 */
function getRouteCompletionBackButtonRect(viewWidth, viewHeight) {
  const cardH = 224;
  const cardY = viewHeight * 0.5 - cardH * 0.5;
  return {
    x: viewWidth * 0.5 + 8,
    y: cardY + cardH - 30,
    width: 120,
    height: 24,
  };
}

/**
 * Checks whether a virtual-world point falls inside the "Click BACK TO MAP"
 * region of the VOYAGE COMPLETE overlay.
 *
 * @param {number} worldX - Pointer X in virtual world coordinates.
 * @param {number} worldY - Pointer Y in virtual world coordinates.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @returns {boolean} True if inside the BACK TO MAP hit region.
 */
function isPointInRouteCompletionBackButton(worldX, worldY, viewWidth, viewHeight) {
  if (typeof scoringState === "undefined" || !scoringState.runFinished) {
    return false;
  }
  const rect = getRouteCompletionBackButtonRect(viewWidth, viewHeight);
  return (
    worldX >= rect.x &&
    worldX <= rect.x + rect.width &&
    worldY >= rect.y &&
    worldY <= rect.y + rect.height
  );
}
