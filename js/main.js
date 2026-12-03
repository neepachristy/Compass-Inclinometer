/**
 * Azimuth Needle Inclinometer - Visual Design & Game Loop
 * Renders a layered nautical cartography background, animated ocean waves,
 * compass rose decoration, and title typography using the HTML5 Canvas 2D API.
 */

// Logical (virtual) game resolution in pixels (4:3 aspect ratio)
const LOGICAL_WIDTH = 800;
const LOGICAL_HEIGHT = 600;

// Maximum deltaTime (in seconds) to prevent large jumps if the tab loses focus
const MAX_DELTA_TIME = 0.1;

// Canvas and rendering context references
let container = null;
let canvas = null;
let ctx = null;

// Timing state for the game loop
let lastTimestamp = null;
let animationFrameId = null;
let elapsedTime = 0;

// Pre-initialized atmospheric particles for smooth 60fps performance
const atmosphericMotes = createAtmosphericMotes(26);

/**
 * Creates a fixed pool of subtle drifting atmospheric motes.
 *
 * @param {number} count - Number of motes to generate.
 * @returns {Array<Object>} Array of mote state objects.
 */
function createAtmosphericMotes(count) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    const isGold = i % 4 === 0;
    motes.push({
      x: (i * 97 + 43) % LOGICAL_WIDTH,
      y: (i * 71 + 29) % LOGICAL_HEIGHT,
      radius: 0.9 + (i % 3) * 0.55,
      speedY: 4 + (i % 5) * 1.8,
      driftAmp: 6 + (i % 4) * 3,
      phase: i * 0.85,
      baseAlpha: isGold ? 0.22 : 0.18,
      color: isGold ? "245, 208, 97" : "103, 232, 249",
    });
  }
  return motes;
}

/**
 * Resizes the canvas to fit inside its container while preserving the 4:3
 * aspect ratio and scaling the backing store for sharp HiDPI rendering.
 */
function resizeCanvas() {
  if (!container || !canvas) {
    return;
  }

  const styles = window.getComputedStyle(container);
  const horizontalPadding =
    parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
  const verticalPadding =
    parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);

  const availableWidth = Math.max(container.clientWidth - horizontalPadding, 1);
  const availableHeight = Math.max(container.clientHeight - verticalPadding, 1);

  const scale = Math.max(
    Math.min(availableWidth / LOGICAL_WIDTH, availableHeight / LOGICAL_HEIGHT),
    0.25
  );

  const displayWidth = Math.floor(LOGICAL_WIDTH * scale);
  const displayHeight = Math.floor(LOGICAL_HEIGHT * scale);

  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(displayWidth * dpr);
  canvas.height = Math.round(displayHeight * dpr);
}

/**
 * Updates subtle ambient animations using deltaTime.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function update(deltaTime) {
  elapsedTime += deltaTime;

  for (let i = 0; i < atmosphericMotes.length; i++) {
    const mote = atmosphericMotes[i];
    mote.y -= mote.speedY * deltaTime;
    if (mote.y < -10) {
      mote.y = LOGICAL_HEIGHT + 10;
    }
  }
}

/**
 * Draws the layered deep-navy and midnight-blue ocean background with
 * soft turquoise/cyan atmospheric lighting and an edge vignette.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawOceanBackground(time) {
  // Base vertical ocean depth gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  baseGrad.addColorStop(0, "#040b18");
  baseGrad.addColorStop(0.38, "#081a33");
  baseGrad.addColorStop(0.75, "#0b2444");
  baseGrad.addColorStop(1, "#051124");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Soft pulsing turquoise/cyan ambient glow behind the compass centerpiece
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.7);
  const centerGlow = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.55,
    20,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.55,
    330
  );
  centerGlow.addColorStop(0, `rgba(34, 211, 238, ${0.13 + pulse * 0.04})`);
  centerGlow.addColorStop(0.45, `rgba(20, 184, 166, ${0.07 + pulse * 0.02})`);
  centerGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Secondary upper-horizon cyan wash for title readability and depth
  const upperGlow = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.16,
    10,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.16,
    290
  );
  upperGlow.addColorStop(0, "rgba(56, 189, 248, 0.1)");
  upperGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = upperGlow;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle edge vignette to frame the chart
  const vignette = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    220,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    500
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(2, 6, 14, 0.55)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}

/**
 * Draws a faint nautical latitude/longitude grid with intersection crosshairs
 * and subtle coordinate markings.
 */
function drawCartographyGrid() {
  const stepX = 80;
  const stepY = 75;
  const margin = 24;

  ctx.save();
  ctx.strokeStyle = "rgba(125, 211, 252, 0.065)";
  ctx.lineWidth = 1;

  // Vertical longitude lines
  for (let x = stepX; x < LOGICAL_WIDTH; x += stepX) {
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, LOGICAL_HEIGHT - margin);
    ctx.stroke();
  }

  // Horizontal latitude lines
  for (let y = stepY; y < LOGICAL_HEIGHT; y += stepY) {
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(LOGICAL_WIDTH - margin, y);
    ctx.stroke();
  }

  // Tiny cartographic crosshairs at grid intersections
  ctx.strokeStyle = "rgba(186, 230, 253, 0.14)";
  for (let x = stepX; x < LOGICAL_WIDTH; x += stepX) {
    for (let y = stepY; y < LOGICAL_HEIGHT; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y);
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x, y + 3);
      ctx.stroke();
    }
  }

  // Faint rhumb lines radiating from the compass rose center
  const cx = LOGICAL_WIDTH * 0.5;
  const cy = LOGICAL_HEIGHT * 0.56;
  ctx.strokeStyle = "rgba(212, 175, 55, 0.055)";
  ctx.setLineDash([4, 8]);
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 60);
    ctx.lineTo(cx + Math.cos(angle) * 520, cy + Math.sin(angle) * 520);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Subtle latitude and longitude coordinate labels along the inner margin
  ctx.fillStyle = "rgba(148, 210, 235, 0.34)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const latLabels = ["45\u00B0N", "30\u00B0N", "15\u00B0N", "00\u00B0", "15\u00B0S", "30\u00B0S"];
  for (let i = 0; i < latLabels.length; i++) {
    const y = stepY * (i + 1);
    if (y < LOGICAL_HEIGHT - 36) {
      ctx.fillText(latLabels[i], 28, y - 8);
    }
  }

  ctx.textAlign = "center";
  const lonLabels = ["120\u00B0W", "090\u00B0W", "060\u00B0W", "030\u00B0W", "000\u00B0", "030\u00B0E"];
  for (let i = 0; i < lonLabels.length; i++) {
    const x = stepX * (i + 2);
    if (x < LOGICAL_WIDTH - 48) {
      ctx.fillText(lonLabels[i], x, LOGICAL_HEIGHT - 30);
    }
  }

  ctx.restore();
}

/**
 * Draws organic nautical bathymetric contour lines across the chart.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawContourLines(time) {
  ctx.save();
  const contourSets = [
    { baseY: 230, amp1: 18, amp2: 9, freq: 0.0085, color: "rgba(56, 189, 248, 0.08)", phase: 0 },
    { baseY: 255, amp1: 22, amp2: 11, freq: 0.0078, color: "rgba(45, 212, 191, 0.065)", phase: 0.9 },
    { baseY: 282, amp1: 25, amp2: 12, freq: 0.0072, color: "rgba(56, 189, 248, 0.055)", phase: 1.7 },
    { baseY: 420, amp1: 20, amp2: 10, freq: 0.009, color: "rgba(45, 212, 191, 0.075)", phase: 2.4 },
    { baseY: 446, amp1: 24, amp2: 12, freq: 0.0082, color: "rgba(56, 189, 248, 0.06)", phase: 3.1 },
  ];

  ctx.lineWidth = 1.1;
  for (let c = 0; c < contourSets.length; c++) {
    const set = contourSets[c];
    ctx.strokeStyle = set.color;
    ctx.beginPath();
    for (let x = 20; x <= LOGICAL_WIDTH - 20; x += 12) {
      const y =
        set.baseY +
        Math.sin(x * set.freq + set.phase + time * 0.12) * set.amp1 +
        Math.cos(x * set.freq * 1.9 - set.phase) * set.amp2;
      if (x === 20) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws layered, gently animated ocean wave ribbons in the lower sea area.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawOceanWaves(time) {
  ctx.save();
  const waves = [
    {
      y: 470,
      amp: 9,
      wavelength: 0.014,
      speed: 0.85,
      fill: "rgba(14, 116, 144, 0.10)",
      crest: "rgba(103, 232, 249, 0.11)",
    },
    {
      y: 505,
      amp: 11,
      wavelength: 0.011,
      speed: -0.65,
      fill: "rgba(8, 145, 178, 0.11)",
      crest: "rgba(56, 189, 248, 0.13)",
    },
    {
      y: 540,
      amp: 8,
      wavelength: 0.017,
      speed: 1.05,
      fill: "rgba(6, 78, 115, 0.16)",
      crest: "rgba(165, 243, 252, 0.12)",
    },
  ];

  for (let w = 0; w < waves.length; w++) {
    const wave = waves[w];

    // Translucent wave body
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    for (let x = 0; x <= LOGICAL_WIDTH; x += 10) {
      const y =
        wave.y +
        Math.sin(x * wave.wavelength + time * wave.speed) * wave.amp +
        Math.cos(x * wave.wavelength * 0.5 - time * wave.speed * 0.6) * (wave.amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fillStyle = wave.fill;
    ctx.fill();

    // Soft glowing wave crest highlight
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += 10) {
      const y =
        wave.y +
        Math.sin(x * wave.wavelength + time * wave.speed) * wave.amp +
        Math.cos(x * wave.wavelength * 0.5 - time * wave.speed * 0.6) * (wave.amp * 0.4);
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = wave.crest;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws gentle drifting cyan and gold atmospheric motes.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawAtmosphericMotes(time) {
  ctx.save();
  for (let i = 0; i < atmosphericMotes.length; i++) {
    const mote = atmosphericMotes[i];
    const xOffset = Math.sin(time * 0.6 + mote.phase) * mote.driftAmp;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + mote.phase);
    const alpha = mote.baseAlpha * twinkle;

    ctx.fillStyle = `rgba(${mote.color}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mote.x + xOffset, mote.y, mote.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a single faceted compass star point (split light/dark gold halves).
 *
 * @param {number} cx - Center X coordinate.
 * @param {number} cy - Center Y coordinate.
 * @param {number} angle - Point direction in radians.
 * @param {number} length - Tip distance from center.
 * @param {number} halfWidth - Base half-width of the point.
 * @param {string} lightColor - Fill color for the lit facet.
 * @param {string} darkColor - Fill color for the shaded facet.
 */
function drawCompassPoint(cx, cy, angle, length, halfWidth, lightColor, darkColor) {
  const tipX = cx + Math.cos(angle) * length;
  const tipY = cy + Math.sin(angle) * length;
  const leftX = cx + Math.cos(angle - Math.PI / 2) * halfWidth;
  const leftY = cy + Math.sin(angle - Math.PI / 2) * halfWidth;
  const rightX = cx + Math.cos(angle + Math.PI / 2) * halfWidth;
  const rightY = cy + Math.sin(angle + Math.PI / 2) * halfWidth;

  // Lit half
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(leftX, leftY);
  ctx.closePath();
  ctx.fillStyle = lightColor;
  ctx.fill();

  // Shaded half
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fillStyle = darkColor;
  ctx.fill();
}

/**
 * Draws a large, ornate nautical compass rose as a subtle background centerpiece.
 *
 * @param {number} cx - Center X coordinate.
 * @param {number} cy - Center Y coordinate.
 * @param {number} radius - Outer radius of the compass rose.
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawCompassRose(cx, cy, radius, time) {
  ctx.save();

  // Subtle outer ambient halo
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.15);
  halo.addColorStop(0, "rgba(212, 175, 55, 0.08)");
  halo.addColorStop(0.6, "rgba(34, 211, 238, 0.05)");
  halo.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Concentric calibration rings
  ctx.strokeStyle = "rgba(212, 175, 55, 0.24)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(212, 175, 55, 0.18)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // Slowly rotating dashed outer vernier ring for subtle life
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.03);
  ctx.strokeStyle = "rgba(103, 232, 249, 0.15)";
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 360-degree graduation ticks (every 5 degrees)
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMedium = deg % 10 === 0;
    const innerR = isMajor ? radius * 0.87 : isMedium ? radius * 0.91 : radius * 0.94;
    const outerR = radius * 0.985;

    ctx.strokeStyle = isMajor
      ? "rgba(245, 208, 97, 0.38)"
      : "rgba(148, 210, 235, 0.18)";
    ctx.lineWidth = isMajor ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.stroke();
  }

  // 8 minor secondary points (22.5° offsets)
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.5,
      radius * 0.045,
      "rgba(125, 211, 252, 0.18)",
      "rgba(30, 58, 138, 0.22)"
    );
  }

  // 4 intercardinal points (NE, SE, SW, NW)
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.68,
      radius * 0.075,
      "rgba(245, 208, 97, 0.28)",
      "rgba(146, 64, 14, 0.26)"
    );
  }

  // 4 cardinal points (N, E, S, W)
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 - Math.PI / 2;
    drawCompassPoint(
      cx,
      cy,
      angle,
      radius * 0.86,
      radius * 0.105,
      "rgba(253, 224, 71, 0.42)",
      "rgba(180, 83, 9, 0.36)"
    );
  }

  // Center golden bezel hub
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8, 25, 47, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 208, 97, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(253, 224, 71, 0.65)";
  ctx.fill();

  // Cardinal direction labels
  const cardinals = [
    { label: "N", angle: -Math.PI / 2 },
    { label: "E", angle: 0 },
    { label: "S", angle: Math.PI / 2 },
    { label: "W", angle: Math.PI },
  ];
  ctx.fillStyle = "rgba(245, 208, 97, 0.52)";
  ctx.font = '700 13px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < cardinals.length; i++) {
    const item = cardinals[i];
    const dist = radius * 1.13;
    ctx.fillText(
      item.label,
      cx + Math.cos(item.angle) * dist,
      cy + Math.sin(item.angle) * dist
    );
  }

  ctx.restore();
}

/**
 * Draws the double-ruled golden cartographic border, corner ornaments,
 * and subtle nautical scale/navigation markings.
 */
function drawCartographicFrame() {
  ctx.save();

  // Outer and inner chart borders
  ctx.strokeStyle = "rgba(212, 175, 55, 0.32)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 14, LOGICAL_WIDTH - 28, LOGICAL_HEIGHT - 28);

  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, LOGICAL_WIDTH - 40, LOGICAL_HEIGHT - 40);

  // Ornate golden corner brackets
  const corners = [
    [14, 14, 1, 1],
    [LOGICAL_WIDTH - 14, 14, -1, 1],
    [14, LOGICAL_HEIGHT - 14, 1, -1],
    [LOGICAL_WIDTH - 14, LOGICAL_HEIGHT - 14, -1, -1],
  ];
  ctx.strokeStyle = "rgba(245, 208, 97, 0.62)";
  ctx.lineWidth = 2;
  for (let i = 0; i < corners.length; i++) {
    const [x, y, dx, dy] = corners[i];
    ctx.beginPath();
    ctx.moveTo(x, y + dy * 18);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * 18, y);
    ctx.stroke();

    // Small corner diamond accent
    ctx.fillStyle = "rgba(245, 208, 97, 0.55)";
    ctx.beginPath();
    ctx.moveTo(x + dx * 9, y + dy * 5);
    ctx.lineTo(x + dx * 13, y + dy * 9);
    ctx.lineTo(x + dx * 9, y + dy * 13);
    ctx.lineTo(x + dx * 5, y + dy * 9);
    ctx.closePath();
    ctx.fill();
  }

  // Bottom-left nautical scale bar
  const scaleX = 34;
  const scaleY = LOGICAL_HEIGHT - 36;
  ctx.strokeStyle = "rgba(212, 175, 55, 0.42)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(scaleX, scaleY);
  ctx.lineTo(scaleX + 90, scaleY);
  ctx.moveTo(scaleX, scaleY - 4);
  ctx.lineTo(scaleX, scaleY + 4);
  ctx.moveTo(scaleX + 45, scaleY - 3);
  ctx.lineTo(scaleX + 45, scaleY + 3);
  ctx.moveTo(scaleX + 90, scaleY - 4);
  ctx.lineTo(scaleX + 90, scaleY + 4);
  ctx.stroke();

  ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText("0          50         100 NM", scaleX, scaleY - 6);

  // Bottom-right subtle chart reference tag
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(245, 208, 97, 0.45)";
  ctx.fillText("MERCATOR PROJECTION \u2022 CHART 01", LOGICAL_WIDTH - 34, scaleY - 2);

  ctx.restore();
}

/**
 * Draws the prominent game title, ornamental divider, and subtitle.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawTitleHeader(time) {
  ctx.save();

  const centerX = LOGICAL_WIDTH / 2;
  const titleY = 92;

  // Soft backing glow behind the title for contrast
  const titleGlow = ctx.createRadialGradient(centerX, titleY + 12, 10, centerX, titleY + 12, 270);
  titleGlow.addColorStop(0, "rgba(8, 25, 47, 0.72)");
  titleGlow.addColorStop(1, "rgba(8, 25, 47, 0)");
  ctx.fillStyle = titleGlow;
  ctx.fillRect(centerX - 280, titleY - 40, 560, 120);

  // Golden metallic gradient for the main title
  const textGrad = ctx.createLinearGradient(0, titleY - 18, 0, titleY + 18);
  textGrad.addColorStop(0, "#fef9c3");
  textGrad.addColorStop(0.45, "#facc15");
  textGrad.addColorStop(1, "#d97706");

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 32px Georgia, "Palatino Linotype", "Times New Roman", serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "3px";
  }

  // Layered shadow and gentle golden glow
  ctx.shadowColor = "rgba(250, 204, 21, 0.28)";
  ctx.shadowBlur = 14 + Math.sin(time * 1.2) * 3;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = textGrad;
  ctx.fillText("AZIMUTH NEEDLE INCLINOMETER", centerX, titleY);

  // Reset shadow for crisp divider and subtitle
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Ornamental golden divider line with center diamond
  const dividerY = titleY + 28;
  const lineGrad = ctx.createLinearGradient(centerX - 180, 0, centerX + 180, 0);
  lineGrad.addColorStop(0, "rgba(212, 175, 55, 0)");
  lineGrad.addColorStop(0.5, "rgba(245, 208, 97, 0.75)");
  lineGrad.addColorStop(1, "rgba(212, 175, 55, 0)");
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(centerX - 180, dividerY);
  ctx.lineTo(centerX - 10, dividerY);
  ctx.moveTo(centerX + 10, dividerY);
  ctx.lineTo(centerX + 180, dividerY);
  ctx.stroke();

  ctx.fillStyle = "#67e8f9";
  ctx.beginPath();
  ctx.moveTo(centerX, dividerY - 4);
  ctx.lineTo(centerX + 4, dividerY);
  ctx.lineTo(centerX, dividerY + 4);
  ctx.lineTo(centerX - 4, dividerY);
  ctx.closePath();
  ctx.fill();

  // Subtitle
  const subtitleY = dividerY + 22;
  ctx.font = '500 14px "Segoe UI", system-ui, -apple-system, sans-serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "1.8px";
  }
  ctx.fillStyle = "rgba(186, 230, 253, 0.92)";
  ctx.fillText("Navigate the Waters. Master the Balance.", centerX, subtitleY);

  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0px";
  }

  ctx.restore();
}

/**
 * Clears the canvas and renders all visual layers in back-to-front order.
 */
function draw() {
  if (!ctx || !canvas) {
    return;
  }

  // Reset transform and clear the entire physical pixel buffer before drawing
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Scale drawing coordinates from logical (800x600) space to physical pixels
  const scaleX = canvas.width / LOGICAL_WIDTH;
  const scaleY = canvas.height / LOGICAL_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  // Render layered nautical cartography scene
  drawOceanBackground(elapsedTime);
  drawCartographyGrid();
  drawContourLines(elapsedTime);
  drawOceanWaves(elapsedTime);
  drawCompassRose(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.56, 175, elapsedTime);
  drawAtmosphericMotes(elapsedTime);
  drawCartographicFrame();
  drawTitleHeader(elapsedTime);
}

/**
 * Main animation loop driven by requestAnimationFrame.
 *
 * @param {number} timestamp - High-resolution timestamp provided by the browser (ms).
 */
function gameLoop(timestamp) {
  if (lastTimestamp === null) {
    lastTimestamp = timestamp;
  }

  const rawDelta = (timestamp - lastTimestamp) / 1000;
  const deltaTime = Math.min(Math.max(rawDelta, 0), MAX_DELTA_TIME);
  lastTimestamp = timestamp;

  update(deltaTime);
  draw();

  animationFrameId = window.requestAnimationFrame(gameLoop);
}

/**
 * Initializes the canvas, registers resize handling, and starts the game loop.
 */
function initializeGameCanvas() {
  container = document.getElementById("game-container");
  canvas = document.getElementById("game-canvas");

  if (!container) {
    console.error("Initialization failed: #game-container element not found.");
    return;
  }

  if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
    console.error("Initialization failed: #game-canvas element not found.");
    return;
  }

  ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Initialization failed: 2D rendering context is unavailable.");
    return;
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  console.info(
    `Azimuth Needle Inclinometer initialized: logical canvas (${LOGICAL_WIDTH}x${LOGICAL_HEIGHT}) and game loop started.`
  );

  if (animationFrameId === null) {
    animationFrameId = window.requestAnimationFrame(gameLoop);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeGameCanvas);
} else {
  initializeGameCanvas();
}
