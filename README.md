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

## Phase 2 Status

Phase 2 (Canvas and Game Loop) is complete:
- Responsive `800x600` (4:3) logical canvas in `js/main.js` that resizes with the browser window while preserving aspect ratio and scaling for `devicePixelRatio`.
- Continuous `requestAnimationFrame` game loop with `deltaTime` calculation and separate `update(deltaTime)` and `draw()` functions.
- Canvas cleared every frame, rendering a dark background and the temporary label `Azimuth Needle Inclinometer – Game Initializing`.

No player, enemies, movement, physics, collisions, levels, scoring, or hazards are implemented yet.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Confirm the canvas displays `"Azimuth Needle Inclinometer – Game Initializing"` centered on a dark background and resizes smoothly when the window is resized.
4. Open the browser Developer Tools Console (`F12` -> Console) to confirm:
   `Azimuth Needle Inclinometer initialized: logical canvas (800x600) and game loop started.`
