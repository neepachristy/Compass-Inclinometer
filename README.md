# Azimuth Needle Inclinometer

A 2D browser-based game project built with HTML5 Canvas, CSS3, and vanilla JavaScript.

## Project Structure

```text
.
├── index.html   # Valid HTML5 entry point with game container and canvas
├── style.css    # Browser reset and layout styling for the game container and canvas
├── js/
│   └── main.js  # Entry script that verifies DOM and 2D canvas context initialization
└── README.md    # Project documentation and setup instructions
```

## Current Status (Phase 3: Full-Window Nautical Map Environment)

- Full-window (`100vw` x `100vh`) edge-to-edge responsive canvas in `js/main.js` and `style.css` with zero outer margins, borders, or scrollbars, and crisp `devicePixelRatio` scaling.
- Uniform proportional scaling keeps the `800x600` core map (islands, compass rose, buoys, title) uncropped and undistorted on any aspect ratio while extending the ocean, grid, bathymetric contours, and waves across the full screen.
- Continuous `requestAnimationFrame` game loop with `deltaTime` calculation and separate `update(deltaTime)` and `draw()` functions.
- Detailed nautical map environment rendered with reusable Canvas 2D functions:
  - Layered deep-navy & midnight-blue ocean gradients with submarine basin shading, animated wave ribbons, and current ripples.
  - Naturally shaped islands (`Emerald Atoll`, `Beacon Cay`, `Saffron Shoal`, `Basalt Outcrop`, and satellite islet) with smooth organic coastlines, sandy beaches, and multi-tier terrain elevation shading.
  - Turquoise shallow-water reef halos with gently pulsing surf rings and jagged rocky formations.
  - Latitude/longitude grid, rhumb lines, bathymetric depth contours, sounding depth labels (`18m`–`210m`), chart annotations, and bobbing navigation buoy markers (`B-1`, `R-2`, `C-3`, `N-4`) with beacon pulses.
  - Retained 16-point golden & cyan compass rose centerpiece, double-ruled chart frame, and title header (`AZIMUTH NEEDLE INCLINOMETER` — *Navigate the Waters. Master the Balance.*).

No player, enemies, tracks, loads, plumb-bobs, physics, collisions, storms, or gameplay mechanics are implemented yet.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Confirm the nautical chart, animated waves, compass rose, and title render cleanly and resize smoothly without distortion when the window is resized.
