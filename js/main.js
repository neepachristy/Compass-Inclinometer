/**
 * Azimuth Needle Inclinometer - Phase 2: Canvas & Game Loop
 * Sets up a responsive, HiDPI-aware HTML5 Canvas and a continuous
 * requestAnimationFrame loop with separate update(deltaTime) and draw() steps.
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

/**
 * Resizes the canvas to fit inside its container while preserving the 4:3
 * aspect ratio and scaling the backing store for sharp HiDPI rendering.
 */
function resizeCanvas() {
  if (!container || !canvas) {
    return;
  }

  // Measure the available inner space inside #game-container
  const styles = window.getComputedStyle(container);
  const horizontalPadding =
    parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
  const verticalPadding =
    parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);

  const availableWidth = Math.max(container.clientWidth - horizontalPadding, 1);
  const availableHeight = Math.max(container.clientHeight - verticalPadding, 1);

  // Pick the largest uniform scale factor that fits both width and height
  const scale = Math.max(
    Math.min(availableWidth / LOGICAL_WIDTH, availableHeight / LOGICAL_HEIGHT),
    0.25
  );

  const displayWidth = Math.floor(LOGICAL_WIDTH * scale);
  const displayHeight = Math.floor(LOGICAL_HEIGHT * scale);

  // Set CSS display dimensions
  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;

  // Scale the internal pixel buffer by devicePixelRatio to prevent blurry rendering
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(displayWidth * dpr);
  canvas.height = Math.round(displayHeight * dpr);
}

/**
 * Updates time-based state for the current frame.
 * Gameplay logic will be added here in later phases.
 *
 * @param {number} deltaTime - Elapsed time since the previous frame, in seconds.
 */
function update(deltaTime) {
  // Placeholder for future frame-rate-independent updates (deltaTime in seconds)
  void deltaTime;
}

/**
 * Clears the canvas and renders the current frame.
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

  // Draw a simple dark background
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Draw the temporary initialization label
  ctx.fillStyle = "#e6edf3";
  ctx.font = '500 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "Azimuth Needle Inclinometer \u2013 Game Initializing",
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2
  );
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

  // Convert elapsed milliseconds to seconds and clamp to avoid huge spikes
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

  // Perform initial sizing and keep the canvas responsive on window resize
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  console.info(
    `Azimuth Needle Inclinometer initialized: logical canvas (${LOGICAL_WIDTH}x${LOGICAL_HEIGHT}) and game loop started.`
  );

  // Start the continuous requestAnimationFrame loop
  if (animationFrameId === null) {
    animationFrameId = window.requestAnimationFrame(gameLoop);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeGameCanvas);
} else {
  initializeGameCanvas();
}
