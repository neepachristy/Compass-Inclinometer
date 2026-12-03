/**
 * Azimuth Needle Inclinometer - Phase 1 Initialization
 * Verifies DOM, CSS, and HTML5 Canvas 2D context connection.
 */

function initializeGameCanvas() {
  const container = document.getElementById("game-container");
  const canvas = document.getElementById("game-canvas");

  if (!container) {
    console.error("Initialization failed: #game-container element not found.");
    return;
  }

  if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
    console.error("Initialization failed: #game-canvas element not found.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Initialization failed: 2D rendering context is unavailable.");
    return;
  }

  console.info(
    `Azimuth Needle Inclinometer initialized: canvas (${canvas.width}x${canvas.height}) and 2D context ready.`
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeGameCanvas);
} else {
  initializeGameCanvas();
}
