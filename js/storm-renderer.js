/**
 * Azimuth Needle Inclinometer - Phase 11 (3/3): Storm Visual Rendering
 * Renders dark storm clouds, rain/wind streaks, warning/active perimeters,
 * patrol direction indicators, atmospheric screen tint, and weather HUD.
 */

/**
 * Draws dark storm clouds, rain streaks, wind vectors, and warning/active
 * perimeters for each storm hazard on the Route Screen.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawStorms(ctx, time) {
  if (!stormSystemState.storms.length) {
    return;
  }

  ctx.save();
  for (let i = 0; i < stormSystemState.storms.length; i++) {
    const storm = stormSystemState.storms[i];
    const r = storm.radius;
    const intensity = storm.intensity;
    const isWarning = storm.state === STORM_STATE_WARNING;
    const isActive = storm.state === STORM_STATE_ACTIVE;

    // 1. Storm boundary ring (dashed amber for warning, glowing cyan-slate for active)
    ctx.save();
    if (isWarning) {
      const warnPulse = 0.45 + 0.35 * Math.sin(time * 4.5 + i);
      ctx.strokeStyle = `rgba(251, 191, 36, ${warnPulse.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 6]);
    } else if (isActive) {
      const actPulse = 0.55 + 0.3 * Math.sin(time * 6 + i);
      ctx.strokeStyle = `rgba(56, 189, 248, ${actPulse.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([10, 4]);
    } else {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
    }
    ctx.beginPath();
    ctx.arc(storm.x, storm.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Dark layered storm cloud shading
    const cloudGrad = ctx.createRadialGradient(
      storm.x,
      storm.y,
      r * 0.15,
      storm.x,
      storm.y,
      r
    );
    const coreAlpha = (0.12 + intensity * 0.44).toFixed(3);
    const midAlpha = (0.08 + intensity * 0.28).toFixed(3);
    cloudGrad.addColorStop(0, `rgba(10, 18, 34, ${coreAlpha})`);
    cloudGrad.addColorStop(0.65, `rgba(15, 28, 48, ${midAlpha})`);
    cloudGrad.addColorStop(1, "rgba(10, 18, 34, 0)");
    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.arc(storm.x, storm.y, r, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft rotating cloud puffs
    const puffCount = 5;
    for (let p = 0; p < puffCount; p++) {
      const ang = time * 0.35 * (i % 2 === 0 ? 1 : -1) + (p * Math.PI * 2) / puffCount;
      const px = storm.x + Math.cos(ang) * (r * 0.34);
      const py = storm.y + Math.sin(ang) * (r * 0.34);
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.1 + intensity * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Lightweight animated rain & wind streaks when active or brewing
    if (isActive || isWarning) {
      const streakCount = isActive ? 10 : 4;
      const windSkew = storm.windDirection * 6;
      ctx.strokeStyle = isActive
        ? "rgba(165, 243, 252, 0.38)"
        : "rgba(251, 191, 36, 0.22)";
      ctx.lineWidth = 1;

      for (let s = 0; s < streakCount; s++) {
        const phase = (time * 1.9 + s * 0.37 + i) % 1;
        const angle = (s * 2.399) % (Math.PI * 2);
        const dist = (0.2 + (s % 4) * 0.18) * r;
        const sx = storm.x + Math.cos(angle) * dist + (phase - 0.5) * windSkew;
        const sy = storm.y + Math.sin(angle) * dist - 10 + phase * 20;

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + windSkew * 0.45, sy + 7);
        ctx.stroke();
      }
    }

    // 5. Storm movement direction chevron on perimeter
    const moveDir = storm.moveSpeed >= 0 ? 1 : -1;
    const moveAngle = Math.atan2(storm.ty * moveDir, storm.tx * moveDir);
    const arrowX = storm.x + Math.cos(moveAngle) * (r + 5);
    const arrowY = storm.y + Math.sin(moveAngle) * (r + 5);

    ctx.save();
    ctx.translate(arrowX, arrowY);
    ctx.rotate(moveAngle);
    ctx.strokeStyle = isActive ? "#67e8f9" : "rgba(251, 191, 36, 0.75)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -3.5);
    ctx.lineTo(2, 0);
    ctx.lineTo(-3, 3.5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws a subtle atmospheric storm darkening overlay across the viewport.
 */
function drawStormScreenEffect(ctx, viewWidth, viewHeight) {
  if (stormSystemState.screenTintAlpha <= 0.005) {
    return;
  }
  ctx.save();
  ctx.fillStyle = `rgba(2, 8, 20, ${stormSystemState.screenTintAlpha.toFixed(3)})`;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.restore();
}

/**
 * Draws the compact Storm Status HUD pill on the Route Screen.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawStormHUD(ctx, viewWidth, time) {
  ctx.save();

  const centerX = viewWidth * 0.5;
  const pillW = 224;
  const pillH = 20;
  const pillX = centerX - pillW * 0.5;
  const pillY = 48;

  let text = "WEATHER: CALM SEAS";
  let textColor = "rgba(186, 230, 253, 0.85)";
  let strokeRgb = "56, 189, 248";
  let pulse = 0.5;

  const stormsDisabledForLevel =
    typeof currentLevelConfig !== "undefined" &&
    currentLevelConfig.stormsEnabled === false;

  if (stormsDisabledForLevel) {
    text = `LVL ${currentLevelConfig.id}: CLEAR SEAS`;
    textColor = "rgba(186, 230, 253, 0.88)";
    strokeRgb = "52, 211, 153";
    pulse = 0.5;
  } else if (stormSystemState.cargoInStorm) {
    const dirLabel = stormSystemState.windDirection > 0 ? "STBD \u25B6" : "\u25C0 PORT";
    text = `IN STORM \u2022 WIND ${dirLabel}`;
    textColor = "#fca5a5";
    strokeRgb = "239, 68, 68";
    pulse = 0.65 + 0.35 * Math.sin(time * 8);
  } else if (stormSystemState.cargoNearStorm) {
    text = "STORM AHEAD \u2022 BRACE RIG";
    textColor = "#fde68a";
    strokeRgb = "245, 158, 11";
    pulse = 0.65 + 0.25 * Math.sin(time * 4.5);
  } else if (stormSystemState.overallStatus === "ACTIVE") {
    text = "SQUALLS ACTIVE ON ROUTE";
    textColor = "#67e8f9";
    strokeRgb = "34, 211, 238";
    pulse = 0.6;
  } else if (stormSystemState.overallStatus === "WARNING") {
    text = "WEATHER: SQUALLS BREWING";
    textColor = "#fde68a";
    strokeRgb = "245, 158, 11";
    pulse = 0.55;
  }

  ctx.fillStyle = "rgba(5, 17, 36, 0.88)";
  ctx.strokeStyle = `rgba(${strokeRgb}, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, centerX, pillY + pillH * 0.5 + 0.5);

  ctx.restore();
}
