/**
 * Azimuth Needle Inclinometer - Phase 5: Inclinometer Rig & Azimuth Needle
 * Provides a reusable nautical inclinometer instrument with a rotating
 * azimuth needle, degree markings, digital angle readout, and visual warning states.
 */

const INCLINOMETER_MIN_ANGLE = -60;
const INCLINOMETER_MAX_ANGLE = 60;
const INCLINOMETER_MODERATE_THRESHOLD = 18;
const INCLINOMETER_EXTREME_THRESHOLD = 36;

// Reusable inclinometer state (can be driven by demo animation or future physics)
const inclinometerState = {
  angle: 0,
  status: "normal",
  demoMode: true,
  demoTime: 0,
};

/**
 * Initializes the inclinometer instrument state.
 *
 * @param {number} [initialAngle=0] - Starting needle angle in degrees.
 */
function initInclinometer(initialAngle = 0) {
  inclinometerState.demoTime = 0;
  inclinometerState.demoMode = true;
  setInclinometerAngle(initialAngle);
}

/**
 * Computes the visual feedback state (normal, moderate, extreme) for a given angle.
 *
 * @param {number} angleDeg - Needle angle in degrees.
 * @returns {Object} Visual styling properties for the current angle.
 */
function getInclinometerVisualState(angleDeg) {
  const absAngle = Math.abs(angleDeg);

  if (absAngle >= INCLINOMETER_EXTREME_THRESHOLD) {
    return {
      level: "extreme",
      statusText: "CRITICAL",
      primaryColor: "#f87171",
      accentColor: "#ef4444",
      glowRgb: "239, 68, 68",
    };
  }

  if (absAngle >= INCLINOMETER_MODERATE_THRESHOLD) {
    return {
      level: "moderate",
      statusText: "CAUTION",
      primaryColor: "#fbbf24",
      accentColor: "#f59e0b",
      glowRgb: "245, 158, 11",
    };
  }

  return {
    level: "normal",
    statusText: "STABLE",
    primaryColor: "#67e8f9",
    accentColor: "#22d3ee",
    glowRgb: "34, 211, 238",
  };
}

/**
 * Sets the inclinometer angle (clamped to valid dial bounds) and updates state.
 * Future physics phases can call this directly.
 *
 * @param {number} angleDeg - Target angle in degrees.
 */
function setInclinometerAngle(angleDeg) {
  const prevStatus = inclinometerState.status;
  const clamped = Math.max(
    INCLINOMETER_MIN_ANGLE,
    Math.min(INCLINOMETER_MAX_ANGLE, angleDeg)
  );
  inclinometerState.angle = clamped;
  inclinometerState.status = getInclinometerVisualState(clamped).level;

  if (
    !inclinometerState.demoMode &&
    prevStatus === "normal" &&
    (inclinometerState.status === "moderate" || inclinometerState.status === "extreme") &&
    typeof playAudioSfx === "function"
  ) {
    playAudioSfx("warning");
  }
}

/**
 * Updates the inclinometer demonstration animation using deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function updateInclinometer(deltaTime) {
  if (!inclinometerState.demoMode) {
    return;
  }

  inclinometerState.demoTime += deltaTime;
  // Smooth, predictable sweep across normal, moderate, and extreme angles (-45° to +45°)
  const demoAngle = 45 * Math.sin(inclinometerState.demoTime * 0.55);
  setInclinometerAngle(demoAngle);
}

/**
 * Draws the circular nautical inclinometer dial, gold bezel, degree markings,
 * zone arcs, and zero-degree reference.
 */
function drawInclinometerDial(ctx, cx, cy, radius, visualState, time) {
  ctx.save();

  // Ambient state glow behind the instrument housing
  const pulse =
    visualState.level === "extreme"
      ? 0.55 + 0.45 * Math.sin(time * 7.0)
      : visualState.level === "moderate"
      ? 0.5 + 0.25 * Math.sin(time * 3.2)
      : 0.45 + 0.15 * Math.sin(time * 1.5);

  const outerGlow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 1.35);
  outerGlow.addColorStop(0, `rgba(${visualState.glowRgb}, ${(0.24 * pulse).toFixed(3)})`);
  outerGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Outer instrument shadow & dark navy housing
  ctx.shadowColor = "rgba(2, 6, 18, 0.75)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const dialGrad = ctx.createRadialGradient(cx, cy - radius * 0.25, radius * 0.1, cx, cy, radius);
  dialGrad.addColorStop(0, "#0f2744");
  dialGrad.addColorStop(0.7, "#07162a");
  dialGrad.addColorStop(1, "#030a16");
  ctx.fillStyle = dialGrad;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Gold outer bezel ring
  ctx.strokeStyle = "rgba(245, 208, 97, 0.85)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.2, 0, Math.PI * 2);
  ctx.stroke();

  // Inner state-reactive glow ring
  ctx.strokeStyle = `rgba(${visualState.glowRgb}, ${(0.45 + 0.35 * pulse).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.89, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle decorative inner ring
  ctx.strokeStyle = "rgba(212, 175, 55, 0.22)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.52, 0, Math.PI * 2);
  ctx.stroke();

  // Colored calibration arc bands along the upper scale (-60° to +60°)
  const arcR = radius * 0.81;
  const degToCanvasRad = (deg) => ((deg - 90) * Math.PI) / 180;

  // Extreme left & right red zones
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, degToCanvasRad(-60), degToCanvasRad(-36));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, degToCanvasRad(36), degToCanvasRad(60));
  ctx.stroke();

  // Moderate left & right amber zones
  ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, degToCanvasRad(-36), degToCanvasRad(-18));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, degToCanvasRad(18), degToCanvasRad(36));
  ctx.stroke();

  // Normal safe turquoise center zone
  ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, degToCanvasRad(-18), degToCanvasRad(18));
  ctx.stroke();

  // Degree tick marks (-60° to +60° every 5°, plus subtle lower bezel ticks)
  for (let deg = -60; deg <= 60; deg += 5) {
    const rad = degToCanvasRad(deg);
    const isZero = deg === 0;
    const isMajor = deg % 15 === 0;
    const innerR = isZero ? radius * 0.66 : isMajor ? radius * 0.69 : radius * 0.74;
    const outerR = radius * 0.79;

    ctx.strokeStyle = isZero
      ? "#fef08a"
      : isMajor
      ? "rgba(245, 208, 97, 0.85)"
      : "rgba(186, 230, 253, 0.4)";
    ctx.lineWidth = isZero ? 2 : isMajor ? 1.3 : 0.8;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.stroke();

    // Degree labels at -60, -30, 0, +30, +60
    if (deg % 30 === 0) {
      const labelR = radius * 0.56;
      ctx.fillStyle = isZero ? "#fef08a" : "rgba(226, 232, 240, 0.78)";
      ctx.font = isZero
        ? '700 8.5px "Segoe UI", system-ui, sans-serif'
        : '500 7.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = deg > 0 ? `+${deg}°` : `${deg}°`;
      ctx.fillText(label, cx + Math.cos(rad) * labelR, cy + Math.sin(rad) * labelR);
    }
  }

  // Zero-degree top reference triangle
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.81);
  ctx.lineTo(cx - 3.5, cy - radius * 0.88);
  ctx.lineTo(cx + 3.5, cy - radius * 0.88);
  ctx.closePath();
  ctx.fill();

  // Port / Starboard direction indicators & instrument label
  ctx.fillStyle = "rgba(148, 210, 235, 0.55)";
  ctx.font = '600 7.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PORT", cx - radius * 0.52, cy + radius * 0.24);
  ctx.fillText("STBD", cx + radius * 0.52, cy + radius * 0.24);

  ctx.fillStyle = "rgba(245, 208, 97, 0.65)";
  ctx.font = '600 7px Georgia, "Times New Roman", serif';
  ctx.fillText("INCLINOMETER", cx, cy + radius * 0.58);

  ctx.restore();
}

/**
 * Draws the rotating azimuth needle with contrasting gold/turquoise facets,
 * luminous tip, and layered central pivot.
 */
function drawAzimuthNeedle(ctx, cx, cy, radius, angleDeg, visualState) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  const tipLen = radius * 0.72;
  const tailLen = radius * 0.24;
  const halfW = radius * 0.075;

  // Needle glow matching current visual state
  ctx.shadowColor = `rgba(${visualState.glowRgb}, 0.7)`;
  ctx.shadowBlur = 8;

  // Left half of upper pointer (gold)
  ctx.beginPath();
  ctx.moveTo(0, -tipLen);
  ctx.lineTo(-halfW, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = "#fde047";
  ctx.fill();

  // Right half of upper pointer (state-reactive turquoise/amber/red or deep gold)
  ctx.beginPath();
  ctx.moveTo(0, -tipLen);
  ctx.lineTo(halfW, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = visualState.primaryColor;
  ctx.fill();

  // Distinct luminous tip diamond
  ctx.beginPath();
  ctx.arc(0, -tipLen + 1.5, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Counterweight tail
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.75, 0);
  ctx.lineTo(0, tailLen);
  ctx.lineTo(halfW * 0.75, 0);
  ctx.closePath();
  ctx.fillStyle = "#64748b";
  ctx.fill();

  ctx.restore();

  // Central pivot cap (drawn unrotated for crisp lighting)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.125, 0, Math.PI * 2);
  ctx.fillStyle = "#08192f";
  ctx.fill();
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.055, 0, Math.PI * 2);
  ctx.fillStyle = visualState.primaryColor;
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the digital angle readout and visual status pill below the dial.
 */
function drawInclinometerReadout(ctx, cx, topY, angleDeg, visualState, viewWidth) {
  ctx.save();

  const dirLabel =
    Math.abs(angleDeg) < 0.5 ? "LEVEL" : angleDeg < 0 ? "PORT" : "STBD";
  const sign = angleDeg > 0.05 ? "+" : "";
  const angleText = `${sign}${angleDeg.toFixed(1)}°`;
  const pillW = 128;
  const pillH = 24;
  const maxRight = typeof viewWidth === "number" ? viewWidth - 10 : cx + pillW * 0.5;
  const x = Math.min(cx - pillW * 0.5, maxRight - pillW);

  // Readout container
  ctx.fillStyle = "rgba(4, 11, 24, 0.92)";
  ctx.strokeStyle = `rgba(${visualState.glowRgb}, 0.85)`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(x, topY, pillW, pillH, 6);
  ctx.fill();
  ctx.stroke();

  // Digital degree value
  ctx.fillStyle = visualState.primaryColor;
  ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(angleText, x + 9, topY + pillH * 0.5);

  // Direction & warning state tag
  ctx.fillStyle =
    visualState.statusText === "STABLE"
      ? "rgba(226, 232, 240, 0.84)"
      : visualState.primaryColor;
  ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "right";
  ctx.fillText(`${dirLabel} • ${visualState.statusText}`, x + pillW - 9, topY + pillH * 0.5);

  ctx.restore();
}

/**
 * Computes responsive layout coordinates for the inclinometer dial.
 *
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @returns {{cx: number, cy: number, radius: number}}
 */
function getInclinometerLayout(viewWidth, viewHeight) {
  const radius = viewWidth < 680 || viewHeight < 480 ? 44 : 54;
  const cx = viewWidth - radius - 26;
  const cy = radius + 34;
  return { cx, cy, radius };
}

/**
 * Master drawing function for the inclinometer rig on the Route Screen.
 * Positions the instrument in the upper-right HUD area without obscuring the route.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawInclinometer(ctx, viewWidth, viewHeight, time) {
  const { cx, cy, radius } = getInclinometerLayout(viewWidth, viewHeight);
  const visualState = getInclinometerVisualState(inclinometerState.angle);

  drawInclinometerDial(ctx, cx, cy, radius, visualState, time);
  drawAzimuthNeedle(ctx, cx, cy, radius, inclinometerState.angle, visualState);
  drawInclinometerReadout(ctx, cx, cy + radius + 8, inclinometerState.angle, visualState, viewWidth);
}
