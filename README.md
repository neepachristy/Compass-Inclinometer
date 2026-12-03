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

## Current Status (Visual Design & Game Loop)

- Responsive `800x600` (4:3) logical canvas in `js/main.js` that resizes with the browser window while preserving aspect ratio and scaling for `devicePixelRatio`.
- Continuous `requestAnimationFrame` game loop with `deltaTime` calculation and separate `update(deltaTime)` and `draw()` functions.
- Layered nautical cartography visual theme drawn with modular Canvas 2D functions:
  - Deep navy & midnight-blue ocean gradients with soft pulsing turquoise/cyan lighting and edge vignette.
  - Faint latitude/longitude navigation grid, rhumb lines, and organic bathymetric contour lines.
  - Gently animated ocean wave ribbons and drifting atmospheric motes.
  - Large golden & cyan 16-point compass rose centerpiece with 360° graduation ticks and cardinal markers.
  - Double-ruled golden chart frame, corner ornaments, scale bar, and prominent title/subtitle (`AZIMUTH NEEDLE INCLINOMETER` — *Navigate the Waters. Master the Balance.*).

No player, enemies, movement, physics, collisions, levels, scoring, or hazards are implemented yet.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Confirm the nautical chart, animated waves, compass rose, and title render cleanly and resize smoothly without distortion when the window is resized.
