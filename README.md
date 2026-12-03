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

## Phase 1 Status

Phase 1 (Project Setup and Initialization) is complete:
- Valid HTML5 document (`index.html`) with `#game-container` and `#game-canvas` (`800x600`).
- Stylesheet (`style.css`) connected with default margin/padding reset and centered layout.
- JavaScript (`js/main.js`) connected via `defer` and verifying `#game-canvas` and its 2D context.

No gameplay mechanics, background rendering, player, inclinometer, physics, or levels are implemented yet.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Open the browser Developer Tools Console (`F12` -> Console) to confirm the initialization message:
   `Azimuth Needle Inclinometer initialized: canvas (800x600) and 2D context ready.`
