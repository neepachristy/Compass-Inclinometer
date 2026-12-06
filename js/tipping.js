/**
 * Azimuth Needle Inclinometer - Phase 9 (Part 2): Tipping Mechanics
 * Manages cargo vessel stability states (stable, warning, tipping, tipped),
 * gradual tipping animation, lateral drift, roll angle, recovery, and HUD feedback,
 * reusing balanceState and thresholds from js/balance.js.
 */

const TIP_ADVANCE_RATE = 0.55; // Progress per second while UNSTABLE
const TIP_RECOVERY_RATE = 0.72; // Recovery rate per second when stability improves
const TIP_MAX_LATERAL_DRIFT = 15.5; // Max lateral shift toward tilted side (world units)
const TIP_MAX_ROLL_RAD = 0.52; // Visual roll/lean angle at full tip (radians)

// Reusable tipping state
const tippingState = {
  tipState: "stable", // "stable" | "warning" | "tipping" | "tipped"
  tipProgress: 0, // 0 (upright) to 1 (fully tipped)
  tipDirection: 1, // 1 = starboard (right), -1 = port (left)
  tipRollAngle: 0, // Current visual lean in radians
  lateralOffset: 0, // Current lateral shift from route centerline
  hasTipped: false,
};

/**
 * Initializes or resets tipping mechanics to the upright, stable state.
 */
function initTipping() {
  tippingState.tipState = "stable";
  tippingState.tipProgress = 0;
  tippingState.tipDirection = 1;
  tippingState.tipRollAngle = 0;
  tippingState.lateralOffset = 0;
  tippingState.hasTipped = false;
}

/**
 * Updates gradual tipping animation and recovery based on the existing
 * balanceState (reusing inclinationAngle, balanceStatus, and balance constants).
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} balance - Current balanceState from js/balance.js.
 */
function updateTippingMechanics(deltaTime, balance) {
  if (!balance || !Number.isFinite(balance.inclinationAngle)) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  const prevTipState = tippingState.tipState;
  const status = balance.balanceStatus; // "STABLE" | "CAUTION" | "UNSTABLE"
  const angle = balance.inclinationAngle;

  if (Math.abs(angle) > 0.5) {
    tippingState.tipDirection = angle >= 0 ? 1 : -1;
  }

  const unstableThreshold =
    balance.unstableThreshold || BALANCE_UNSTABLE_THRESHOLD;
  const maxInclination = balance.maxInclination || BALANCE_MAX_INCLINATION;

  if (status === "UNSTABLE") {
    // Scale tipping speed by how far past unstableThreshold we are
    const excessRatio = Math.max(
      0.5,
      (Math.abs(angle) - unstableThreshold) /
        Math.max(1, maxInclination - unstableThreshold) +
        0.65
    );
    tippingState.tipProgress = Math.min(
      1,
      tippingState.tipProgress + TIP_ADVANCE_RATE * excessRatio * safeDelta
    );

    if (tippingState.tipProgress >= 1) {
      tippingState.tipState = "tipped";
      tippingState.hasTipped = true;
    } else {
      tippingState.tipState = "tipping";
    }
  } else if (status === "CAUTION") {
    // Remain tipped if capsized until STABLE is restored; otherwise recover slowly
    if (tippingState.hasTipped) {
      tippingState.tipState = "tipped";
    } else {
      tippingState.tipProgress = Math.max(
        0,
        tippingState.tipProgress - TIP_RECOVERY_RATE * 0.55 * safeDelta
      );
      tippingState.tipState = "warning";
    }
  } else {
    // STABLE: gradually right the vessel back to upright
    tippingState.tipProgress = Math.max(
      0,
      tippingState.tipProgress - TIP_RECOVERY_RATE * safeDelta
    );

    if (tippingState.tipProgress <= 0.01) {
      tippingState.tipProgress = 0;
      tippingState.hasTipped = false;
      tippingState.tipState = "stable";
    } else {
      tippingState.tipState = tippingState.hasTipped ? "tipping" : "warning";
    }
  }

  // Smoothstep easing for natural roll angle and lateral drift
  const p = tippingState.tipProgress;
  const easedTip = p * p * (3 - 2 * p);
  const cautionLean =
    status === "CAUTION" && p === 0
      ? (angle / BALANCE_MAX_INCLINATION) * 0.14
      : 0;

  tippingState.tipRollAngle =
    tippingState.tipDirection * easedTip * TIP_MAX_ROLL_RAD + cautionLean;
  tippingState.lateralOffset =
    tippingState.tipDirection * easedTip * TIP_MAX_LATERAL_DRIFT;

  if (
    tippingState.tipState !== prevTipState &&
    (tippingState.tipState === "tipping" || tippingState.tipState === "tipped") &&
    typeof playAudioSfx === "function"
  ) {
    playAudioSfx("tipping");
  }
}

/**
 * Draws compact tipping and collision status feedback on the Route Screen HUD.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawTippingAndCollisionHUD(ctx, viewWidth, time) {
  const isColliding =
    typeof collisionState !== "undefined" && Boolean(collisionState.isColliding);
  const collidedSide =
    typeof collisionState !== "undefined" ? collisionState.collidedSide : "none";

  const showAlert = isColliding || tippingState.tipState !== "stable";
  if (!showAlert) {
    return;
  }

  ctx.save();
  const centerX = viewWidth * 0.5;
  const pillW = 246;
  const pillH = 22;
  const pillX = centerX - pillW * 0.5;
  const pillY = 72;

  const isCritical =
    isColliding ||
    tippingState.tipState === "tipping" ||
    tippingState.tipState === "tipped";

  const pulse = isCritical ? 0.65 + 0.35 * Math.sin(time * 8) : 0.8;
  const strokeRgb = isCritical ? "239, 68, 68" : "245, 158, 11";
  const textColor = isCritical ? "#fca5a5" : "#fde68a";

  let message = "CAUTION: APPROACHING LIMIT";
  if (tippingState.tipState === "tipped" && isColliding) {
    message = "CAPSIZED & BOUNDARY HIT \u2022 LEVEL RIG";
  } else if (tippingState.tipState === "tipped") {
    message = "CARGO TIPPED \u2022 RESTORE BALANCE";
  } else if (isColliding) {
    message = `BOUNDARY CONTACT (${collidedSide.toUpperCase()})`;
  } else if (tippingState.tipState === "tipping") {
    message = "WARNING: VESSEL TIPPING!";
  }

  ctx.fillStyle = "rgba(15, 10, 18, 0.9)";
  ctx.strokeStyle = `rgba(${strokeRgb}, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(message, centerX, pillY + pillH * 0.5 + 0.5);

  ctx.restore();
}
