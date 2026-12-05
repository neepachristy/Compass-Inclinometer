/**
 * Azimuth Needle Inclinometer - Phase 6: Plumb-Bob & Balance Calculations
 * Provides the plumb-bob rig visualization, trigonometric displacement math,
 * stability percentage calculation, and balance status feedback.
 */

const BALANCE_MAX_INCLINATION = 45;
const BALANCE_CAUTION_THRESHOLD = 18;
const BALANCE_UNSTABLE_THRESHOLD = 32;
const PLUMB_BOB_DEFAULT_LENGTH = 44;

// Separate state for rig inclination and balance (kept independent from azimuthHeading)
const balanceState = {
  azimuthHeading: 0,
  inclinationAngle: 0,
  suspensionLength: PLUMB_BOB_DEFAULT_LENGTH,
  horizontalDisplacement: 0,
  verticalDisplacement: PLUMB_BOB_DEFAULT_LENGTH,
  verticalRise: 0,
  stabilityPercent: 100,
  balanceStatus: "STABLE",
  cautionThreshold: BALANCE_CAUTION_THRESHOLD,
  unstableThreshold: BALANCE_UNSTABLE_THRESHOLD,
  maxInclination: BALANCE_MAX_INCLINATION,
  testMode: true,
  testTime: 0,
};

/**
 * Updates active balance thresholds (e.g., beginner-friendly Level 1 settings).
 *
 * @param {Object} thresholds - { cautionThreshold, unstableThreshold, maxInclination }.
 */
function setBalanceThresholds(thresholds) {
  if (!thresholds) {
    return;
  }
  if (Number.isFinite(thresholds.cautionThreshold) && thresholds.cautionThreshold > 0) {
    balanceState.cautionThreshold = thresholds.cautionThreshold;
  }
  if (Number.isFinite(thresholds.unstableThreshold) && thresholds.unstableThreshold > 0) {
    balanceState.unstableThreshold = thresholds.unstableThreshold;
  }
  if (Number.isFinite(thresholds.maxInclination) && thresholds.maxInclination > 0) {
    balanceState.maxInclination = thresholds.maxInclination;
  }
  setInclinationAngle(balanceState.inclinationAngle);
}

/**
 * Initializes the balance & plumb-bob system with a starting inclination angle.
 *
 * @param {number} [initialInclination=0] - Starting inclination angle in degrees.
 * @param {number} [suspensionLength=PLUMB_BOB_DEFAULT_LENGTH] - String length in world units.
 */
function initBalanceSystem(
  initialInclination = 0,
  suspensionLength = PLUMB_BOB_DEFAULT_LENGTH
) {
  balanceState.testTime = 0;
  balanceState.testMode = true;
  balanceState.suspensionLength =
    Number.isFinite(suspensionLength) && suspensionLength > 0
      ? suspensionLength
      : PLUMB_BOB_DEFAULT_LENGTH;
  balanceState.inclinationAngle = 0;
  balanceState.horizontalDisplacement = 0;
  balanceState.verticalDisplacement = balanceState.suspensionLength;
  balanceState.verticalRise = 0;
  balanceState.stabilityPercent = 100;
  balanceState.balanceStatus = "STABLE";
  setInclinationAngle(initialInclination);
}

/**
 * Calculates the horizontal and vertical displacement of the plumb-bob
 * using trigonometry (sine and cosine of the inclination angle).
 *
 * @param {number} inclinationDeg - Rig inclination angle in degrees.
 * @param {number} length - Suspension string length in world units.
 * @returns {{horizontalDisplacement: number, verticalDisplacement: number, verticalRise: number}}
 */
function calculatePlumbBobDisplacement(inclinationDeg, length) {
  const safeAngle = Number.isFinite(inclinationDeg) ? inclinationDeg : 0;
  const safeLength =
    Number.isFinite(length) && length > 0 ? length : PLUMB_BOB_DEFAULT_LENGTH;

  const angleRad = (safeAngle * Math.PI) / 180;
  const horizontalDisplacement = safeLength * Math.sin(angleRad);
  const verticalDisplacement = safeLength * Math.cos(angleRad);
  const verticalRise = safeLength - verticalDisplacement;

  return {
    horizontalDisplacement,
    verticalDisplacement,
    verticalRise,
  };
}

/**
 * Calculates the current balance stability percentage (0% to 100%)
 * based on how close the inclination angle is to the maximum safe limit.
 *
 * @param {number} inclinationDeg - Rig inclination angle in degrees.
 * @returns {number} Stability percentage between 0 and 100.
 */
function calculateBalanceStability(inclinationDeg) {
  const safeAngle = Number.isFinite(inclinationDeg) ? inclinationDeg : 0;
  const maxLimit = balanceState.maxInclination || BALANCE_MAX_INCLINATION;
  const ratio = Math.min(Math.abs(safeAngle) / maxLimit, 1);
  return Math.round((1 - ratio) * 100);
}

/**
 * Determines the current balance status ("STABLE", "CAUTION", or "UNSTABLE")
 * from the inclination angle.
 *
 * @param {number} inclinationDeg - Rig inclination angle in degrees.
 * @returns {string} Balance status label.
 */
function getBalanceStatus(inclinationDeg) {
  const safeAngle = Number.isFinite(inclinationDeg) ? inclinationDeg : 0;
  const absAngle = Math.abs(safeAngle);

  if (absAngle >= (balanceState.unstableThreshold || BALANCE_UNSTABLE_THRESHOLD)) {
    return "UNSTABLE";
  }
  if (absAngle >= (balanceState.cautionThreshold || BALANCE_CAUTION_THRESHOLD)) {
    return "CAUTION";
  }
  return "STABLE";
}

/**
 * Sets the rig's inclination angle (separate from azimuthHeading) and
 * recalculates plumb-bob displacement, stability percentage, and status.
 *
 * @param {number} inclinationDeg - Target inclination angle in degrees.
 */
function setInclinationAngle(inclinationDeg) {
  const validAngle = Number.isFinite(inclinationDeg) ? inclinationDeg : 0;
  const maxLimit = balanceState.maxInclination || BALANCE_MAX_INCLINATION;
  const clamped = Math.max(-maxLimit, Math.min(maxLimit, validAngle));

  const displacement = calculatePlumbBobDisplacement(
    clamped,
    balanceState.suspensionLength
  );

  balanceState.inclinationAngle = clamped;
  balanceState.horizontalDisplacement = displacement.horizontalDisplacement;
  balanceState.verticalDisplacement = displacement.verticalDisplacement;
  balanceState.verticalRise = displacement.verticalRise;
  balanceState.stabilityPercent = calculateBalanceStability(clamped);
  balanceState.balanceStatus = getBalanceStatus(clamped);
}

/**
 * Updates the separate azimuth heading variable (independent of inclination).
 *
 * @param {number} headingDeg - Azimuth compass heading in degrees.
 */
function setAzimuthHeading(headingDeg) {
  if (Number.isFinite(headingDeg)) {
    balanceState.azimuthHeading = ((headingDeg % 360) + 360) % 360;
  }
}

/**
 * Updates the controlled test inclination oscillation using deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function updateBalanceSystem(deltaTime) {
  if (!balanceState.testMode) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  balanceState.testTime += safeDelta;

  // Smooth controlled sweep (-40° to +40°) to exercise STABLE, CAUTION, and UNSTABLE
  const testInclination = 40 * Math.sin(balanceState.testTime * 0.55);
  setInclinationAngle(testInclination);
}

/**
 * Returns the nautical color palette associated with a balance status.
 *
 * @param {string} status - "STABLE", "CAUTION", or "UNSTABLE".
 * @returns {Object} Color tokens for rendering.
 */
function getBalanceVisualColors(status) {
  if (status === "UNSTABLE") {
    return {
      primary: "#f87171",
      accent: "#ef4444",
      glowRgb: "239, 68, 68",
    };
  }
  if (status === "CAUTION") {
    return {
      primary: "#fbbf24",
      accent: "#f59e0b",
      glowRgb: "245, 158, 11",
    };
  }
  return {
    primary: "#67e8f9",
    accent: "#22d3ee",
    glowRgb: "34, 211, 238",
  };
}

/**
 * Draws the plumb-bob rig: dark navy gimbal housing, reference arc,
 * suspension point, thin string, and weighted nautical brass/turquoise bob.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} pivotX - Suspension point X coordinate.
 * @param {number} pivotY - Suspension point Y coordinate.
 * @param {Object} state - Current balanceState object.
 * @param {Object} colors - Visual color tokens from getBalanceVisualColors().
 */
function drawPlumbBob(ctx, pivotX, pivotY, state, colors) {
  const length = state.suspensionLength;
  const bobX = pivotX + state.horizontalDisplacement;
  const bobY = pivotY + state.verticalDisplacement;

  ctx.save();

  // Vertical zero-inclination reference dashed line
  ctx.strokeStyle = "rgba(186, 230, 253, 0.22)";
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(pivotX, pivotY + length + 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // Graduated swing arc beneath the suspension point
  ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, length, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();

  // Thin suspension string connected from pivot to bob top
  ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  // Suspension point bracket & pivot pin
  ctx.fillStyle = "#08192f";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Weighted plumb-bob (oriented along the string angle)
  const stringAngle = Math.atan2(
    state.horizontalDisplacement,
    state.verticalDisplacement
  );

  ctx.save();
  ctx.translate(bobX, bobY);
  ctx.rotate(-stringAngle);

  // Soft state-colored glow around the weighted bob
  ctx.shadowColor = `rgba(${colors.glowRgb}, 0.65)`;
  ctx.shadowBlur = 8;

  // Tapered teardrop / conical brass & turquoise plumb weight
  const bobGrad = ctx.createLinearGradient(-6, -4, 6, 10);
  bobGrad.addColorStop(0, "#fef08a");
  bobGrad.addColorStop(0.5, "#d4af37");
  bobGrad.addColorStop(1, colors.primary);

  ctx.fillStyle = bobGrad;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(6, 2);
  ctx.lineTo(0, 11);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(4, 11, 24, 0.8)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Small turquoise collar ring on the bob
  ctx.fillStyle = colors.primary;
  ctx.beginPath();
  ctx.arc(0, 2, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/**
 * Computes responsive layout coordinates for the Plumb-Bob & Balance HUD panel.
 *
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @returns {{panelX: number, panelY: number, panelW: number, panelH: number, compact: boolean}}
 */
function getBalanceHUDLayout(viewWidth, viewHeight) {
  const compact = viewWidth < 680 || viewHeight < 480;
  return {
    panelX: compact ? 16 : 22,
    panelY: compact ? 64 : 74,
    panelW: compact ? 176 : 196,
    panelH: compact ? 84 : 92,
    compact,
  };
}

/**
 * Draws the Plumb-Bob & Balance Status HUD panel on the Route Screen.
 * Positioned in the upper-left HUD area below BACK TO MAP without covering the route.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D rendering context.
 * @param {number} viewWidth - Virtual viewport width.
 * @param {number} viewHeight - Virtual viewport height.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawBalanceStatusHUD(ctx, viewWidth, viewHeight, time) {
  const colors = getBalanceVisualColors(balanceState.balanceStatus);
  const { panelX, panelY, panelW, panelH, compact } = getBalanceHUDLayout(
    viewWidth,
    viewHeight
  );

  ctx.save();

  // Subtle pulse on UNSTABLE border
  const pulse =
    balanceState.balanceStatus === "UNSTABLE"
      ? 0.65 + 0.35 * Math.sin(time * 7.0)
      : 0.75;

  // Dark navy instrument housing
  ctx.shadowColor = "rgba(2, 6, 18, 0.75)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = "rgba(5, 17, 36, 0.9)";
  ctx.strokeStyle = `rgba(${colors.glowRgb}, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.stroke();

  // Inner gold trim hairline
  ctx.strokeStyle = "rgba(212, 175, 55, 0.28)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(panelX + 3, panelY + 3, panelW - 6, panelH - 6, 6);
  ctx.stroke();

  // Vertical divider between plumb-bob rig and balance metrics
  const splitX = panelX + (compact ? 78 : 86);
  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(splitX, panelY + 8);
  ctx.lineTo(splitX, panelY + panelH - 8);
  ctx.stroke();

  // Left side: Plumb-Bob visualization
  const pivotX = panelX + (compact ? 39 : 43);
  const pivotY = panelY + 18;
  drawPlumbBob(ctx, pivotX, pivotY, balanceState, colors);

  // Right side: Balance Status & Calculated Readouts
  const textX = splitX + 10;
  const rightW = panelX + panelW - textX - 10;

  // Status badge pill
  ctx.fillStyle = `rgba(${colors.glowRgb}, 0.16)`;
  ctx.strokeStyle = `rgba(${colors.glowRgb}, 0.75)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(textX, panelY + 10, rightW, 18, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colors.primary;
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(balanceState.balanceStatus, textX + rightW * 0.5, panelY + 19.5);

  // Inclination angle readout
  const sign = balanceState.inclinationAngle > 0.05 ? "+" : "";
  const inclText = `${sign}${balanceState.inclinationAngle.toFixed(1)}°`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(186, 230, 253, 0.72)";
  ctx.font = '600 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText("INCL", textX, panelY + 39);

  ctx.textAlign = "right";
  ctx.fillStyle = "#fef3c7";
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(inclText, textX + rightW, panelY + 39);

  // Stability percentage + mini progress bar
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(186, 230, 253, 0.72)";
  ctx.font = '600 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText("BAL", textX, panelY + 54);

  ctx.textAlign = "right";
  ctx.fillStyle = colors.primary;
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${balanceState.stabilityPercent}%`, textX + rightW, panelY + 54);

  // Stability bar track & fill
  const barY = panelY + 63;
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.beginPath();
  ctx.roundRect(textX, barY, rightW, 5, 2.5);
  ctx.fill();

  const fillW = Math.max(0, (rightW * balanceState.stabilityPercent) / 100);
  if (fillW > 0) {
    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(textX, barY, fillW, 5, 2.5);
    ctx.fill();
  }

  // Calculated dx / dy displacement readout
  const dxSign = balanceState.horizontalDisplacement >= 0 ? "+" : "";
  const dispText = `dx ${dxSign}${balanceState.horizontalDisplacement.toFixed(0)}  dy ${balanceState.verticalDisplacement.toFixed(0)}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(148, 210, 235, 0.62)";
  ctx.font = '500 8px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(dispText, textX, panelY + 78);

  ctx.restore();
}
