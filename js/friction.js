/**
 * Azimuth Needle Inclinometer - Phase 10: High-Friction & Zero-Friction System
 * Manages selectable friction modes, movement acceleration/deceleration profiles,
 * mode switching feedback, and Route Screen HUD display.
 */

const FRICTION_MODE_HIGH = "HIGH_FRICTION";
const FRICTION_MODE_ZERO = "ZERO_FRICTION";
const FRICTION_FLASH_DURATION = 0.75; // Seconds of highlight pulse on mode switch

// Configurable movement profiles for each friction mode
const FRICTION_PROFILES = {
  [FRICTION_MODE_HIGH]: {
    id: FRICTION_MODE_HIGH,
    label: "HIGH FRICTION",
    acceleration: 260,
    brakeAcceleration: 340,
    deceleration: 320,
    primaryColor: "#fbbf24",
    glowRgb: "245, 158, 11",
  },
  [FRICTION_MODE_ZERO]: {
    id: FRICTION_MODE_ZERO,
    label: "ZERO FRICTION",
    acceleration: 210,
    brakeAcceleration: 240,
    deceleration: 18,
    primaryColor: "#67e8f9",
    glowRgb: "34, 211, 238",
  },
};

// Reusable friction state
const frictionState = {
  mode: FRICTION_MODE_HIGH,
  switchFlashTimer: 0,
};

/**
 * Initializes the friction system to the specified starting mode.
 *
 * @param {string} [initialMode=FRICTION_MODE_HIGH] - Starting friction mode ID.
 */
function initFriction(initialMode = FRICTION_MODE_HIGH) {
  frictionState.mode = FRICTION_PROFILES[initialMode]
    ? initialMode
    : FRICTION_MODE_HIGH;
  frictionState.switchFlashTimer = 0;
}

/**
 * Returns the active friction profile settings.
 *
 * @returns {Object} Active friction profile (acceleration, brakeAcceleration, deceleration, styling).
 */
function getFrictionSettings() {
  return (
    FRICTION_PROFILES[frictionState.mode] ||
    FRICTION_PROFILES[FRICTION_MODE_HIGH]
  );
}

/**
 * Returns the active level friction zone containing the given route progress,
 * or null if outside all zones or if the active level has no frictionZones.
 *
 * @param {number} progress - Normalized route progress in [0, 1].
 * @returns {Object|null} Active friction zone definition or null.
 */
function getActiveFrictionZone(progress) {
  if (
    !Number.isFinite(progress) ||
    typeof currentLevelConfig === "undefined" ||
    !Array.isArray(currentLevelConfig.frictionZones)
  ) {
    return null;
  }

  for (let i = 0; i < currentLevelConfig.frictionZones.length; i++) {
    const zone = currentLevelConfig.frictionZones[i];
    if (progress >= zone.startProgress && progress <= zone.endProgress) {
      return zone;
    }
  }

  return null;
}

/**
 * Returns the effective friction profile for the cargo's current progress,
 * applying any active zone override while preserving manual F-key selection.
 *
 * @param {number} progress - Normalized route progress in [0, 1].
 * @returns {Object} Effective friction profile.
 */
function getEffectiveFrictionSettings(progress) {
  const activeZone = getActiveFrictionZone(progress);
  if (activeZone && FRICTION_PROFILES[activeZone.mode]) {
    return FRICTION_PROFILES[activeZone.mode];
  }
  return getFrictionSettings();
}

/**
 * Returns the next upcoming friction zone ahead of the given progress, or null.
 *
 * @param {number} progress - Normalized route progress in [0, 1].
 * @returns {Object|null} Upcoming friction zone or null.
 */
function getNextFrictionZone(progress) {
  if (
    !Number.isFinite(progress) ||
    typeof currentLevelConfig === "undefined" ||
    !Array.isArray(currentLevelConfig.frictionZones)
  ) {
    return null;
  }
  for (let i = 0; i < currentLevelConfig.frictionZones.length; i++) {
    const zone = currentLevelConfig.frictionZones[i];
    if (zone.startProgress > progress) {
      return zone;
    }
  }
  return null;
}

/**
 * Switches between HIGH FRICTION and ZERO FRICTION without resetting
 * cargo position or momentum.
 *
 * @returns {string} Newly active friction mode ID.
 */
function toggleFrictionMode() {
  frictionState.mode =
    frictionState.mode === FRICTION_MODE_HIGH
      ? FRICTION_MODE_ZERO
      : FRICTION_MODE_HIGH;
  frictionState.switchFlashTimer = FRICTION_FLASH_DURATION;
  if (typeof playAudioSfx === "function") {
    playAudioSfx("friction");
  }
  return frictionState.mode;
}

/**
 * Updates the mode-switch visual flash timer using deltaTime.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 */
function updateFriction(deltaTime) {
  if (frictionState.switchFlashTimer <= 0) {
    return;
  }
  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  frictionState.switchFlashTimer = Math.max(
    0,
    frictionState.switchFlashTimer - safeDelta
  );
}

/**
 * Draws the active friction mode pill and [F] key hint (or active zone override)
 * on the Route Screen HUD.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} [progress=0] - Cargo's current normalized route progress.
 */
function drawFrictionHUD(ctx, viewWidth, progress = 0) {
  const activeZone = getActiveFrictionZone(progress);
  const settings = activeZone
    ? getEffectiveFrictionSettings(progress)
    : getFrictionSettings();
  const flashRatio =
    FRICTION_FLASH_DURATION > 0
      ? frictionState.switchFlashTimer / FRICTION_FLASH_DURATION
      : 0;

  ctx.save();

  const centerX = viewWidth * 0.5;
  const pillW = 198;
  const pillH = 26;
  const pillX = centerX + 6;
  const pillY = 18;

  // Subtle flash glow when the player toggles modes
  if (flashRatio > 0) {
    ctx.shadowColor = `rgba(${settings.glowRgb}, ${(0.75 * flashRatio).toFixed(3)})`;
    ctx.shadowBlur = 12 * flashRatio;
  }

  ctx.fillStyle =
    flashRatio > 0
      ? `rgba(${settings.glowRgb}, ${(0.18 * flashRatio).toFixed(3)})`
      : "rgba(5, 17, 36, 0.88)";
  ctx.strokeStyle = `rgba(${settings.glowRgb}, ${(0.62 + 0.35 * flashRatio).toFixed(3)})`;
  ctx.lineWidth = flashRatio > 0 ? 1.5 : 1.1;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 13);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  // Compact [F] keycap badge inside the pill
  const keyX = pillX + 10;
  const keyY = pillY + pillH * 0.5;
  ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
  ctx.strokeStyle = settings.primaryColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(keyX, keyY - 7.5, 15, 15, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = settings.primaryColor;
  ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("F", keyX + 7.5, keyY + 0.5);

  // Active mode label
  ctx.textAlign = "left";
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = settings.primaryColor;
  ctx.fillText(settings.label, keyX + 22, keyY + 0.5);

  // Short action / zone-override / upcoming transition hint
  const nextZone = !activeZone ? getNextFrictionZone(progress) : null;
  const nearNext = nextZone && nextZone.startProgress - progress <= 0.07;
  const hintLabel = activeZone
    ? "ZONE"
    : nearNext
    ? nextZone.mode === FRICTION_MODE_ZERO
      ? "NEXT:0"
      : "NEXT:HI"
    : "SWITCH";
  ctx.textAlign = "right";
  ctx.font = '600 8px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = activeZone || nearNext ? settings.primaryColor : "rgba(226, 232, 240, 0.65)";
  ctx.fillText(hintLabel, pillX + pillW - 11, keyY + 0.5);

  ctx.restore();
}
