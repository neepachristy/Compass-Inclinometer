/**
 * Azimuth Needle Inclinometer - Phase 3: Nautical Map Environment
 * Renders a layered deep-ocean chart with bathymetric contours, naturally shaped
 * islands, coastlines, rocky formations, shallow-water reefs, buoy markers,
 * compass rose, and title typography using the HTML5 Canvas 2D API.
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

// Natural island definitions (organic control points in 800x600 logical space)
const ISLANDS = [
  {
    name: "Emerald Atoll",
    labelPos: { x: 145, y: 318 },
    points: [
      { x: 90, y: 210 },
      { x: 132, y: 184 },
      { x: 182, y: 196 },
      { x: 208, y: 232 },
      { x: 194, y: 274 },
      { x: 152, y: 294 },
      { x: 108, y: 282 },
      { x: 78, y: 248 },
    ],
    centroid: { x: 144, y: 240 },
    ridgeOffset: { x: -4, y: -4 },
  },
  {
    name: "Satellite Islet",
    labelPos: null,
    points: [
      { x: 198, y: 312 },
      { x: 222, y: 304 },
      { x: 234, y: 322 },
      { x: 220, y: 338 },
      { x: 196, y: 332 },
    ],
    centroid: { x: 214, y: 322 },
    ridgeOffset: { x: -2, y: -2 },
  },
  {
    name: "Beacon Cay",
    labelPos: { x: 676, y: 274 },
    points: [
      { x: 618, y: 176 },
      { x: 662, y: 154 },
      { x: 718, y: 162 },
      { x: 740, y: 198 },
      { x: 726, y: 238 },
      { x: 682, y: 252 },
      { x: 636, y: 236 },
      { x: 604, y: 208 },
    ],
    centroid: { x: 674, y: 204 },
    ridgeOffset: { x: -5, y: -4 },
  },
  {
    name: "Saffron Shoal",
    labelPos: { x: 664, y: 526 },
    points: [
      { x: 588, y: 420 },
      { x: 640, y: 392 },
      { x: 704, y: 400 },
      { x: 742, y: 438 },
      { x: 732, y: 484 },
      { x: 686, y: 506 },
      { x: 626, y: 496 },
      { x: 578, y: 462 },
    ],
    centroid: { x: 660, y: 450 },
    ridgeOffset: { x: -5, y: -5 },
  },
  {
    name: "Basalt Outcrop",
    labelPos: { x: 138, y: 522 },
    points: [
      { x: 88, y: 432 },
      { x: 132, y: 414 },
      { x: 174, y: 430 },
      { x: 184, y: 468 },
      { x: 156, y: 496 },
      { x: 108, y: 492 },
      { x: 78, y: 464 },
    ],
    centroid: { x: 132, y: 456 },
    ridgeOffset: { x: -3, y: -3 },
  },
];

// Small rocky formations & sea stacks
const ROCK_FORMATIONS = [
  { x: 268, y: 192, scale: 1.0, phase: 0.4 },
  { x: 536, y: 288, scale: 0.9, phase: 1.8 },
  { x: 546, y: 382, scale: 0.75, phase: 3.1 },
  { x: 248, y: 446, scale: 0.8, phase: 4.5 },
];

// Navigation buoy markers placed along navigable channels
const NAVIGATION_BUOYS = [
  { x: 294, y: 274, color: "#34d399", glow: "52, 211, 153", label: "B-1", phase: 0.2 },
  { x: 510, y: 218, color: "#f87171", glow: "248, 113, 113", label: "R-2", phase: 1.5 },
  { x: 518, y: 452, color: "#fbbf24", glow: "251, 191, 36", label: "C-3", phase: 2.7 },
  { x: 286, y: 398, color: "#38bdf8", glow: "56, 189, 248", label: "N-4", phase: 3.9 },
];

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
      baseAlpha: isGold ? 0.22 : 0.16,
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
 * Traces a smooth closed organic curve through an array of {x, y} points
 * using midpoint quadratic Bezier interpolation.
 *
 * @param {Array<{x: number, y: number}>} points - Polygon control vertices.
 */
function traceSmoothClosedPath(points) {
  const len = points.length;
  if (len < 3) {
    return;
  }

  const firstMidX = (points[len - 1].x + points[0].x) * 0.5;
  const firstMidY = (points[len - 1].y + points[0].y) * 0.5;

  ctx.beginPath();
  ctx.moveTo(firstMidX, firstMidY);

  for (let i = 0; i < len; i++) {
    const curr = points[i];
    const next = points[(i + 1) % len];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

/**
 * Returns a scaled copy of island points relative to its centroid.
 *
 * @param {Array<{x: number, y: number}>} points - Original vertices.
 * @param {{x: number, y: number}} center - Scaling origin.
 * @param {number} factor - Scale multiplier.
 * @param {number} offsetX - Optional X shift.
 * @param {number} offsetY - Optional Y shift.
 * @returns {Array<{x: number, y: number}>} Scaled vertices.
 */
function scalePointsFromCenter(points, center, factor, offsetX = 0, offsetY = 0) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    result.push({
      x: center.x + (points[i].x - center.x) * factor + offsetX,
      y: center.y + (points[i].y - center.y) * factor + offsetY,
    });
  }
  return result;
}

/**
 * Draws the layered deep-navy and midnight-blue ocean background with
 * submarine depth basins, soft turquoise/cyan lighting, and an edge vignette.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawOceanBackground(time) {
  // Base vertical ocean depth gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  baseGrad.addColorStop(0, "#040b18");
  baseGrad.addColorStop(0.35, "#071830");
  baseGrad.addColorStop(0.7, "#0a2240");
  baseGrad.addColorStop(1, "#051124");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Deep ocean trench & basin shading for non-flat water depth
  const basins = [
    { x: 400, y: 345, r: 240, color: "rgba(14, 116, 144, 0.14)" },
    { x: 350, y: 205, r: 170, color: "rgba(3, 10, 24, 0.32)" },
    { x: 420, y: 495, r: 190, color: "rgba(3, 12, 28, 0.28)" },
  ];
  for (let i = 0; i < basins.length; i++) {
    const b = basins[i];
    const g = ctx.createRadialGradient(b.x, b.y, 12, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, "rgba(4, 11, 24, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  // Soft pulsing turquoise/cyan ambient glow in the central sea channel
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.7);
  const centerGlow = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.57,
    20,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.57,
    310
  );
  centerGlow.addColorStop(0, `rgba(34, 211, 238, ${0.11 + pulse * 0.035})`);
  centerGlow.addColorStop(0.5, `rgba(20, 184, 166, ${0.06 + pulse * 0.02})`);
  centerGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle edge vignette to frame the nautical chart
  const vignette = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    230,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    510
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(2, 6, 14, 0.52)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}

/**
 * Draws a faint nautical latitude/longitude grid with intersection crosshairs,
 * radiating rhumb lines, and subtle coordinate markings.
 */
function drawCartographyGrid() {
  const stepX = 80;
  const stepY = 75;
  const margin = 24;

  ctx.save();
  ctx.strokeStyle = "rgba(125, 211, 252, 0.065)";
  ctx.lineWidth = 1;

  for (let x = stepX; x < LOGICAL_WIDTH; x += stepX) {
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, LOGICAL_HEIGHT - margin);
    ctx.stroke();
  }

  for (let y = stepY; y < LOGICAL_HEIGHT; y += stepY) {
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(LOGICAL_WIDTH - margin, y);
    ctx.stroke();
  }

  // Cartographic crosshairs at grid intersections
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
  const cy = LOGICAL_HEIGHT * 0.58;
  ctx.strokeStyle = "rgba(212, 175, 55, 0.05)";
  ctx.setLineDash([4, 8]);
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 55, cy + Math.sin(angle) * 55);
    ctx.lineTo(cx + Math.cos(angle) * 520, cy + Math.sin(angle) * 520);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Latitude & longitude coordinate labels along inner chart edges
  ctx.fillStyle = "rgba(148, 210, 235, 0.36)";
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
 * Draws organic bathymetric depth contour lines across the ocean basins.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawContourLines(time) {
  ctx.save();
  const contourSets = [
    { baseY: 195, amp1: 16, amp2: 8, freq: 0.0085, color: "rgba(56, 189, 248, 0.075)", phase: 0 },
    { baseY: 225, amp1: 20, amp2: 10, freq: 0.0078, color: "rgba(45, 212, 191, 0.06)", phase: 0.9 },
    { baseY: 365, amp1: 18, amp2: 9, freq: 0.0088, color: "rgba(45, 212, 191, 0.065)", phase: 2.1 },
    { baseY: 400, amp1: 22, amp2: 11, freq: 0.008, color: "rgba(56, 189, 248, 0.06)", phase: 2.9 },
  ];

  ctx.lineWidth = 1;
  for (let c = 0; c < contourSets.length; c++) {
    const set = contourSets[c];
    ctx.strokeStyle = set.color;
    ctx.beginPath();
    for (let x = 22; x <= LOGICAL_WIDTH - 22; x += 12) {
      const y =
        set.baseY +
        Math.sin(x * set.freq + set.phase + time * 0.1) * set.amp1 +
        Math.cos(x * set.freq * 1.9 - set.phase) * set.amp2;
      if (x === 22) {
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
 * Draws subtle animated ocean surface wave lines and shimmering ripples.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawOceanWaves(time) {
  ctx.save();
  const waves = [
    {
      y: 486,
      amp: 7,
      wavelength: 0.015,
      speed: 0.75,
      fill: "rgba(14, 116, 144, 0.08)",
      crest: "rgba(103, 232, 249, 0.11)",
    },
    {
      y: 522,
      amp: 9,
      wavelength: 0.012,
      speed: -0.55,
      fill: "rgba(8, 145, 178, 0.09)",
      crest: "rgba(56, 189, 248, 0.12)",
    },
    {
      y: 554,
      amp: 6,
      wavelength: 0.018,
      speed: 0.9,
      fill: "rgba(6, 78, 115, 0.14)",
      crest: "rgba(165, 243, 252, 0.10)",
    },
  ];

  for (let w = 0; w < waves.length; w++) {
    const wave = waves[w];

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
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Subtle short open-water current ripples in the central sea
  ctx.strokeStyle = "rgba(125, 211, 252, 0.12)";
  ctx.lineWidth = 1;
  const ripplePositions = [
    { x: 325, y: 235 },
    { x: 472, y: 255 },
    { x: 312, y: 455 },
    { x: 486, y: 428 },
  ];
  for (let i = 0; i < ripplePositions.length; i++) {
    const rp = ripplePositions[i];
    const drift = Math.sin(time * 0.8 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(rp.x - 14 + drift, rp.y);
    ctx.quadraticCurveTo(rp.x + drift, rp.y - 3, rp.x + 14 + drift, rp.y);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws turquoise shallow-water reef halos and gently animated surf rings
 * around each island.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawShallowWaterRegions(time) {
  ctx.save();
  for (let i = 0; i < ISLANDS.length; i++) {
    const island = ISLANDS[i];
    const surfPulse = Math.sin(time * 1.3 + i * 1.1) * 0.025;

    // Outer turquoise shelf
    const outerShoal = scalePointsFromCenter(island.points, island.centroid, 1.34 + surfPulse);
    traceSmoothClosedPath(outerShoal);
    ctx.fillStyle = "rgba(20, 184, 166, 0.11)";
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.13)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner bright cyan-teal lagoon ring
    const innerShoal = scalePointsFromCenter(island.points, island.centroid, 1.16 + surfPulse * 0.6);
    traceSmoothClosedPath(innerShoal);
    ctx.fillStyle = "rgba(34, 211, 238, 0.13)";
    ctx.fill();

    // Soft animated shoreline surf highlight
    const surfRing = scalePointsFromCenter(island.points, island.centroid, 1.05 + surfPulse * 0.35);
    traceSmoothClosedPath(surfRing);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a single naturally shaped island with sandy beach, coastal shadow,
 * terrain foliage, and layered elevation shading.
 *
 * @param {Object} island - Island definition object.
 */
function drawIsland(island) {
  ctx.save();

  // Subtle drop shadow onto the shallow seabed
  ctx.shadowColor = "rgba(2, 6, 18, 0.55)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;

  // Sandy beach coastline
  traceSmoothClosedPath(island.points);
  const sandGrad = ctx.createLinearGradient(
    island.centroid.x - 50,
    island.centroid.y - 50,
    island.centroid.x + 50,
    island.centroid.y + 50
  );
  sandGrad.addColorStop(0, "#e3cfa3");
  sandGrad.addColorStop(0.6, "#c8ad7a");
  sandGrad.addColorStop(1, "#9a7f52");
  ctx.fillStyle = sandGrad;
  ctx.fill();

  // Clear shadow for interior elevation layers
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Shoreline edge definition
  ctx.strokeStyle = "rgba(245, 222, 179, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Coastal vegetation / lower terrain tier
  const midTier = scalePointsFromCenter(island.points, island.centroid, 0.84);
  traceSmoothClosedPath(midTier);
  const landGrad = ctx.createLinearGradient(
    island.centroid.x - 40,
    island.centroid.y - 40,
    island.centroid.x + 40,
    island.centroid.y + 40
  );
  landGrad.addColorStop(0, "#3b7d65");
  landGrad.addColorStop(0.6, "#275948");
  landGrad.addColorStop(1, "#193c32");
  ctx.fillStyle = landGrad;
  ctx.fill();

  // Upper highland elevation plateau
  const highTier = scalePointsFromCenter(
    island.points,
    island.centroid,
    0.52,
    island.ridgeOffset.x,
    island.ridgeOffset.y
  );
  traceSmoothClosedPath(highTier);
  ctx.fillStyle = "rgba(82, 148, 118, 0.55)";
  ctx.fill();
  ctx.strokeStyle = "rgba(167, 243, 208, 0.22)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Peak ridge contour
  const peakTier = scalePointsFromCenter(
    island.points,
    island.centroid,
    0.26,
    island.ridgeOffset.x * 1.4,
    island.ridgeOffset.y * 1.4
  );
  traceSmoothClosedPath(peakTier);
  ctx.fillStyle = "rgba(134, 198, 165, 0.38)";
  ctx.fill();

  // Cartographic island name annotation
  if (island.labelPos) {
    ctx.fillStyle = "rgba(226, 232, 240, 0.52)";
    ctx.font = 'italic 500 9.5px Georgia, "Times New Roman", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(island.name, island.labelPos.x, island.labelPos.y);
  }

  ctx.restore();
}

/**
 * Draws all islands and coastlines in the nautical map.
 */
function drawIslandsAndCoastlines() {
  for (let i = 0; i < ISLANDS.length; i++) {
    drawIsland(ISLANDS[i]);
  }
}

/**
 * Draws small jagged rocky formations with shallow reef halos and surf rings.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawRockyFormations(time) {
  ctx.save();
  for (let i = 0; i < ROCK_FORMATIONS.length; i++) {
    const rock = ROCK_FORMATIONS[i];
    const s = rock.scale;
    const surfRadius = (16 + Math.sin(time * 1.5 + rock.phase) * 1.5) * s;

    // Shallow reef tint & animated surf ring
    ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, surfRadius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, surfRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Main rock crag
    ctx.fillStyle = "#3f4c5c";
    ctx.beginPath();
    ctx.moveTo(rock.x - 9 * s, rock.y + 4 * s);
    ctx.lineTo(rock.x - 4 * s, rock.y - 8 * s);
    ctx.lineTo(rock.x + 5 * s, rock.y - 6 * s);
    ctx.lineTo(rock.x + 10 * s, rock.y + 3 * s);
    ctx.lineTo(rock.x + 2 * s, rock.y + 8 * s);
    ctx.closePath();
    ctx.fill();

    // Lit upper-left rock facet
    ctx.fillStyle = "#6b7c93";
    ctx.beginPath();
    ctx.moveTo(rock.x - 9 * s, rock.y + 4 * s);
    ctx.lineTo(rock.x - 4 * s, rock.y - 8 * s);
    ctx.lineTo(rock.x + 5 * s, rock.y - 6 * s);
    ctx.lineTo(rock.x, rock.y + 1 * s);
    ctx.closePath();
    ctx.fill();

    // Small companion rock
    ctx.fillStyle = "#4b5a6d";
    ctx.beginPath();
    ctx.moveTo(rock.x + 9 * s, rock.y + 6 * s);
    ctx.lineTo(rock.x + 13 * s, rock.y + 1 * s);
    ctx.lineTo(rock.x + 16 * s, rock.y + 6 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws nautical depth soundings, sea-lane annotations, and subtle chart symbols.
 */
function drawNauticalChartDetails() {
  ctx.save();

  // Sounding depth labels (in meters)
  const soundings = [
    { x: 248, y: 245, depth: "18m" },
    { x: 334, y: 192, depth: "145m" },
    { x: 468, y: 194, depth: "160m" },
    { x: 562, y: 232, depth: "24m" },
    { x: 342, y: 486, depth: "210m" },
    { x: 466, y: 492, depth: "185m" },
    { x: 544, y: 445, depth: "28m" },
    { x: 222, y: 382, depth: "32m" },
  ];

  ctx.fillStyle = "rgba(148, 210, 235, 0.38)";
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < soundings.length; i++) {
    ctx.fillText(soundings[i].depth, soundings[i].x, soundings[i].y);
  }

  // Subtle cartographic sea-region annotations
  ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
  ctx.font = 'italic 500 10px Georgia, "Times New Roman", serif';
  ctx.fillText("NORTHERN BASIN", 400, 166);
  ctx.fillText("ABYSSAL CHANNEL", 400, 526);

  // Small shoal-hazard "+" symbols near rocky reefs
  ctx.strokeStyle = "rgba(245, 208, 97, 0.35)";
  ctx.lineWidth = 1;
  const markers = [
    { x: 268, y: 168 },
    { x: 536, y: 264 },
  ];
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    ctx.beginPath();
    ctx.moveTo(m.x - 4, m.y);
    ctx.lineTo(m.x + 4, m.y);
    ctx.moveTo(m.x, m.y - 4);
    ctx.lineTo(m.x, m.y + 4);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws small animated navigation buoy markers with soft beacon pulses.
 *
 * @param {number} time - Elapsed animation time in seconds.
 */
function drawNavigationBuoys(time) {
  ctx.save();
  for (let i = 0; i < NAVIGATION_BUOYS.length; i++) {
    const buoy = NAVIGATION_BUOYS[i];
    const bobY = Math.sin(time * 2.0 + buoy.phase) * 1.4;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + buoy.phase);
    const bx = buoy.x;
    const by = buoy.y + bobY;

    // Soft pulsing beacon halo
    const halo = ctx.createRadialGradient(bx, by - 4, 1, bx, by - 4, 13 + pulse * 4);
    halo.addColorStop(0, `rgba(${buoy.glow}, ${0.35 + pulse * 0.2})`);
    halo.addColorStop(1, `rgba(${buoy.glow}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by - 4, 17, 0, Math.PI * 2);
    ctx.fill();

    // Waterline ripple ring
    ctx.strokeStyle = "rgba(186, 230, 253, 0.26)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(bx, buoy.y + 3, 6.5, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Buoy body
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(bx - 4, buoy.y + 2);
    ctx.lineTo(bx - 2, by - 5);
    ctx.lineTo(bx + 2, by - 5);
    ctx.lineTo(bx + 4, buoy.y + 2);
    ctx.closePath();
    ctx.fill();

    // Beacon light cap
    ctx.fillStyle = buoy.color;
    ctx.beginPath();
    ctx.arc(bx, by - 6, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Small chart buoy label
    ctx.fillStyle = "rgba(226, 232, 240, 0.42)";
    ctx.font = '500 8px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(buoy.label, bx, buoy.y + 7);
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

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(leftX, leftY);
  ctx.closePath();
  ctx.fillStyle = lightColor;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fillStyle = darkColor;
  ctx.fill();
}

/**
 * Draws the ornate nautical compass rose integrated into the central sea channel.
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

  // Slowly rotating dashed outer vernier ring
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

  // 360-degree graduation ticks
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMedium = deg % 10 === 0;
    const innerR = isMajor ? radius * 0.87 : isMedium ? radius * 0.91 : radius * 0.94;
    const outerR = radius * 0.985;

    ctx.strokeStyle = isMajor
      ? "rgba(245, 208, 97, 0.36)"
      : "rgba(148, 210, 235, 0.18)";
    ctx.lineWidth = isMajor ? 1.3 : 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.stroke();
  }

  // 8 minor secondary points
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

  // 4 intercardinal points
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

  // 4 cardinal points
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
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(253, 224, 71, 0.65)";
  ctx.fill();

  // Cardinal labels
  const cardinals = [
    { label: "N", angle: -Math.PI / 2 },
    { label: "E", angle: 0 },
    { label: "S", angle: Math.PI / 2 },
    { label: "W", angle: Math.PI },
  ];
  ctx.fillStyle = "rgba(245, 208, 97, 0.52)";
  ctx.font = '700 12px Georgia, "Times New Roman", serif';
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

  ctx.strokeStyle = "rgba(212, 175, 55, 0.32)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 14, LOGICAL_WIDTH - 28, LOGICAL_HEIGHT - 28);

  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, LOGICAL_WIDTH - 40, LOGICAL_HEIGHT - 40);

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
  const titleY = 66;

  // Soft backing glow behind the title for contrast
  const titleGlow = ctx.createRadialGradient(centerX, titleY + 12, 10, centerX, titleY + 12, 270);
  titleGlow.addColorStop(0, "rgba(4, 11, 24, 0.78)");
  titleGlow.addColorStop(1, "rgba(4, 11, 24, 0)");
  ctx.fillStyle = titleGlow;
  ctx.fillRect(centerX - 280, titleY - 38, 560, 110);

  const textGrad = ctx.createLinearGradient(0, titleY - 16, 0, titleY + 16);
  textGrad.addColorStop(0, "#fef9c3");
  textGrad.addColorStop(0.45, "#facc15");
  textGrad.addColorStop(1, "#d97706");

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 28px Georgia, "Palatino Linotype", "Times New Roman", serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "2.5px";
  }

  ctx.shadowColor = "rgba(250, 204, 21, 0.28)";
  ctx.shadowBlur = 12 + Math.sin(time * 1.2) * 3;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = textGrad;
  ctx.fillText("AZIMUTH NEEDLE INCLINOMETER", centerX, titleY);

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Ornamental golden divider line with center diamond
  const dividerY = titleY + 24;
  const lineGrad = ctx.createLinearGradient(centerX - 170, 0, centerX + 170, 0);
  lineGrad.addColorStop(0, "rgba(212, 175, 55, 0)");
  lineGrad.addColorStop(0.5, "rgba(245, 208, 97, 0.75)");
  lineGrad.addColorStop(1, "rgba(212, 175, 55, 0)");
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(centerX - 170, dividerY);
  ctx.lineTo(centerX - 10, dividerY);
  ctx.moveTo(centerX + 10, dividerY);
  ctx.lineTo(centerX + 170, dividerY);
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
  const subtitleY = dividerY + 19;
  ctx.font = '500 13px "Segoe UI", system-ui, -apple-system, sans-serif';
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "1.6px";
  }
  ctx.fillStyle = "rgba(186, 230, 253, 0.92)";
  ctx.fillText("Navigate the Waters. Master the Balance.", centerX, subtitleY);

  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0px";
  }

  ctx.restore();
}

/**
 * Clears the canvas and renders all nautical map environment layers
 * in back-to-front order.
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

  // Render layered nautical map environment
  drawOceanBackground(elapsedTime);
  drawCartographyGrid();
  drawContourLines(elapsedTime);
  drawOceanWaves(elapsedTime);
  drawCompassRose(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.58, 148, elapsedTime);
  drawShallowWaterRegions(elapsedTime);
  drawIslandsAndCoastlines();
  drawRockyFormations(elapsedTime);
  drawNauticalChartDetails();
  drawNavigationBuoys(elapsedTime);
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
