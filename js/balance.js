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
  testMode: true,
  testTime: 0,
};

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
  balanceState.inclinationAngle = Number.isFinite(initialInclination)
    ? initialInclination
    : 0;
  balanceState.horizontalDisplacement = 0;
  balanceState.verticalDisplacement = balanceState.suspensionLength;
  balanceState.verticalRise = 0;
  balanceState.stabilityPercent = 100;
  balanceState.balanceStatus = "STABLE";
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
