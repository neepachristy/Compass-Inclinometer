/**
 * Azimuth Needle Inclinometer - Phase 11 & 16: Storm Visual Rendering
 * Renders dark storm clouds, rain/wind streaks, gust intensity feedback,
 * wind-shift warning rings, wind direction vectors, atmospheric screen tint,
 * and the Storm Forecast HUD.
 */

/**
 * Draws dark storm clouds, rain streaks, wind vectors, gust highlights,
 * and wind-shift warning rings for each storm hazard on the Route Screen.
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
    const isGusting = Boolean(storm.gustActive);
    const isShifting = Boolean(storm.windShiftWarning);

    // 1. Storm boundary ring (amber for warning, cyan/white-cyan for active/gust)
    ctx.save();
    if (isWarning) {
      const warnPulse = 0.45 + 0.35 * Math.sin(time * 4.5 + i);
      ctx.strokeStyle = `rgba(251, 191, 36, ${warnPulse.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 6]);
    } else if (isActive) {
      const actPulse = 0.55 + 0.35 * Math.sin(time * (isGusting ? 10 : 6) + i);
      ctx.strokeStyle = isGusting
        ? `rgba(165, 243, 252, ${actPulse.toFixed(3)})`
        : `rgba(56, 189, 248, ${actPulse.toFixed(3)})`;
      ctx.lineWidth = isGusting ? 2.1 : 1.6;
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

    // 1b. Inner pulsing amber ring before a wind-direction shift
    if (isActive && isShifting) {
      const shiftPulse = 0.45 + 0.45 * Math.sin(time * 9 + i);
      ctx.strokeStyle = `rgba(251, 191, 36, ${shiftPulse.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(storm.x, storm.y, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Dark layered storm cloud shading
    const cloudGrad = ctx.createRadialGradient(
      storm.x,
      storm.y,
      r * 0.15,
      storm.x,
      storm.y,
      r
    );
    const gustAlphaBoost = isGusting ? 0.1 : 0;
    const coreAlpha = Math.min(0.75, 0.12 + intensity * 0.44 + gustAlphaBoost).toFixed(3);
    const midAlpha = Math.min(0.55, 0.08 + intensity * 0.28 + gustAlphaBoost * 0.6).toFixed(3);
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
      const ang =
        time * (isGusting ? 0.65 : 0.35) * (i % 2 === 0 ? 1 : -1) +
        (p * Math.PI * 2) / puffCount;
      const px = storm.x + Math.cos(ang) * (r * 0.34);
      const py = storm.y + Math.sin(ang) * (r * 0.34);
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.1 + intensity * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Lightweight animated rain & wind streaks (stronger during gusts)
    if (isActive || isWarning) {
      const streakCount = isActive ? (isGusting ? 16 : 10) : 4;
      const windSkew = (storm.effectiveWindDirection || storm.windDirection) * (isGusting ? 9 : 6);
      ctx.strokeStyle = isGusting
        ? "rgba(207, 250, 254, 0.56)"
        : isActive
        ? "rgba(165, 243, 252, 0.38)"
        : "rgba(251, 191, 36, 0.22)";
      ctx.lineWidth = isGusting ? 1.25 : 1;

      for (let s = 0; s < streakCount; s++) {
        const phase = (time * (isGusting ? 2.6 : 1.9) + s * 0.37 + i) % 1;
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

    // 5. Wind-direction indicator inside active storm core
    if (isActive) {
      const effDir = Number.isFinite(storm.effectiveWindDirection)
        ? storm.effectiveWindDirection
        : storm.windDirection;
      const windSign = effDir >= 0 ? 1 : -1;
      const windArrowAngle = Math.atan2(storm.ty, storm.tx) + (windSign * Math.PI) / 2;

      ctx.save();
      ctx.translate(storm.x, storm.y);
      ctx.rotate(windArrowAngle);
      ctx.strokeStyle = isShifting
        ? "#fbbf24"
        : isGusting
        ? "#ffffff"
        : "rgba(103, 232, 249, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(3, -4);
      ctx.lineTo(8, 0);
      ctx.lineTo(3, 4);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Storm movement direction chevron on perimeter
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

  // Draw Level 4 tidal cross-current surges
  if (Array.isArray(stormSystemState.surges)) {
    for (let s = 0; s < stormSystemState.surges.length; s++) {
      const surge = stormSystemState.surges[s];
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.8 + s * 1.9);
      const r = surge.radius;

      ctx.save();
      const grad = ctx.createRadialGradient(surge.x, surge.y, 2, surge.x, surge.y, r);
      grad.addColorStop(0, "rgba(34, 211, 238, 0.24)");
      grad.addColorStop(0.7, "rgba(251, 191, 36, 0.12)");
      grad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(surge.x, surge.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.42 + 0.35 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(surge.x, surge.y, r - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cross-current directional arrow perpendicular to route tangent
      const nx = -surge.ty * surge.windDirection;
      const ny = surge.tx * surge.windDirection;
      const angle = Math.atan2(ny, nx);
      ctx.translate(surge.x, surge.y);
      ctx.rotate(angle);
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(3, -4);
      ctx.lineTo(8, 0);
      ctx.lineTo(3, 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw The Tempest Eye (Level 5 centerpiece vortex)
  const eye = stormSystemState.tempestEye;
  if (eye) {
    const victoryFade =
      typeof finalVictoryState !== "undefined" && finalVictoryState.active
        ? Math.max(0, 1 - finalVictoryState.calmProgress)
        : 1;
    if (victoryFade > 0.02) {
      ctx.save();
      ctx.globalAlpha = victoryFade;
      const spinDir = eye.effectiveWindDirection >= 0 ? 1 : -1;
      const spin = time * 1.45 * spinDir;

      const vortexGrad = ctx.createRadialGradient(
        eye.x,
        eye.y,
        eye.eyeRadius * 0.45,
        eye.x,
        eye.y,
        eye.outerRadius
      );
      vortexGrad.addColorStop(0, "rgba(16, 185, 129, 0.12)");
      vortexGrad.addColorStop(0.32, "rgba(14, 116, 144, 0.28)");
      vortexGrad.addColorStop(0.66, "rgba(88, 28, 135, 0.24)");
      vortexGrad.addColorStop(0.88, "rgba(15, 23, 42, 0.36)");
      vortexGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = vortexGrad;
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eye.outerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Three distinct rotating vortex layers (cyan inner, indigo-violet mid, deep blue outer)
      const bandColors = eye.windShiftWarning
        ? [
            "rgba(251, 191, 36, 0.52)",
            "rgba(249, 115, 22, 0.42)",
            "rgba(251, 191, 36, 0.32)",
          ]
        : [
            "rgba(103, 232, 249, 0.42)",
            "rgba(167, 139, 250, 0.34)",
            "rgba(56, 189, 248, 0.26)",
          ];
      for (let b = 0; b < 3; b++) {
        const bandR = eye.eyeRadius + 18 + b * 27;
        ctx.strokeStyle = bandColors[b];
        ctx.lineWidth = b === 0 ? 1.8 : 1.5;
        for (let a = 0; a < 3; a++) {
          const sa = spin * (1.15 - b * 0.16) + a * ((Math.PI * 2) / 3) + b * 0.65;
          ctx.beginPath();
          ctx.arc(eye.x, eye.y, bandR, sa, sa + 0.92);
          ctx.stroke();
        }
      }

      // Rotating wind-direction chevrons on the outer wall
      for (let w = 0; w < 2; w++) {
        const wa = spin * 0.75 + w * Math.PI;
        const wr = eye.outerRadius - 14;
        const wx = eye.x + Math.cos(wa) * wr;
        const wy = eye.y + Math.sin(wa) * wr;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(wa + (spinDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5));
        ctx.strokeStyle = eye.windShiftWarning ? "#fde047" : "#67e8f9";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, -3.5);
        ctx.lineTo(3, 0);
        ctx.lineTo(-4, 3.5);
        ctx.stroke();
        ctx.restore();
      }

      // High-contrast safer central eye boundary
      ctx.strokeStyle = "rgba(52, 211, 153, 0.82)";
      ctx.lineWidth = 1.7;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eye.eyeRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 7px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "rgba(167, 243, 208, 0.86)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SAFE EYE", eye.x, eye.y - eye.eyeRadius - 8);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws a subtle atmospheric storm darkening overlay across the viewport.
 */
function drawStormScreenEffect(ctx, viewWidth, viewHeight) {
  const eye = stormSystemState.tempestEye;
  const victoryFade =
    typeof finalVictoryState !== "undefined" && finalVictoryState.active
      ? Math.max(0, 1 - finalVictoryState.calmProgress)
      : 1;

  if (stormSystemState.screenTintAlpha > 0.005 && victoryFade > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(2, 8, 20, ${(stormSystemState.screenTintAlpha * victoryFade).toFixed(3)})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.restore();
  }

  if (eye && eye.lightningFlash > 0.05 && victoryFade > 0.2) {
    ctx.save();
    ctx.fillStyle = `rgba(224, 242, 254, ${(eye.lightningFlash * 0.22 * victoryFade).toFixed(3)})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.restore();
  }
}

/**
 * Draws the compact Storm Forecast HUD pill on the Route Screen.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawStormHUD(ctx, viewWidth, time) {
  ctx.save();

  const centerX = viewWidth * 0.5;
  const stormsDisabledForLevel =
    typeof currentLevelConfig !== "undefined" &&
    currentLevelConfig.stormsEnabled === false;

  const pillW = stormsDisabledForLevel ? 224 : 292;
  const pillH = 20;
  const pillX = centerX - pillW * 0.5;
  const pillY = 48;

  let text = "WEATHER: CALM SEAS";
  let textColor = "rgba(186, 230, 253, 0.85)";
  let strokeRgb = "56, 189, 248";
  let pulse = 0.5;

  if (stormsDisabledForLevel) {
    text = `LVL ${currentLevelConfig.id}: CLEAR SEAS`;
    textColor = "rgba(186, 230, 253, 0.88)";
    strokeRgb = "52, 211, 153";
    pulse = 0.5;
  } else {
    const dirLabel = stormSystemState.windDirection >= 0 ? "STBD \u25B6" : "\u25C0 PORT";
    const intensityPct = Math.round((stormSystemState.windIntensityRatio || 0) * 100);
    const phaseSec = Math.ceil(stormSystemState.stateTimeRemaining || 0);
    const phaseTag =
      stormSystemState.overallStatus === "ACTIVE"
        ? `ACTIVE ${phaseSec}s`
        : stormSystemState.overallStatus === "WARNING"
        ? `WARN ${phaseSec}s`
        : `CLEAR ${phaseSec}s`;

    let forecastTag = "";
    if (stormSystemState.windShiftWarning) {
      const nextDir = stormSystemState.nextWindDirection >= 0 ? "STBD" : "PORT";
      const shiftSec = Math.max(1, Math.ceil(stormSystemState.windShiftCountdown || 1));
      forecastTag = ` \u2022 SHIFT ${nextDir} ${shiftSec}s`;
    } else if (stormSystemState.gustActive) {
      forecastTag = " \u2022 GUST!";
    }

    if (stormSystemState.inTempestEye) {
      text = `TEMPEST EYE (SAFE) \u2022 ${dirLabel}${forecastTag}`;
      textColor = "#6ee7b7";
      strokeRgb = "52, 211, 153";
      pulse = 0.55;
    } else if (stormSystemState.cargoInStorm) {
      text = `IN STORM (${phaseTag}) \u2022 ${dirLabel} ${intensityPct}%${forecastTag}`;
      textColor = stormSystemState.gustActive ? "#fecaca" : "#fca5a5";
      strokeRgb = "239, 68, 68";
      pulse = 0.65 + 0.35 * Math.sin(time * (stormSystemState.gustActive ? 10 : 8));
    } else if (stormSystemState.cargoNearStorm || stormSystemState.windShiftWarning) {
      text = `${phaseTag} \u2022 ${dirLabel} ${intensityPct}%${forecastTag}`;
      textColor = "#fde68a";
      strokeRgb = "245, 158, 11";
      pulse = 0.65 + 0.25 * Math.sin(time * 4.5);
    } else {
      text = `${phaseTag} \u2022 ${dirLabel} ${intensityPct}%`;
      textColor = "#67e8f9";
      strokeRgb = "34, 211, 238";
      pulse = 0.6;
    }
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
