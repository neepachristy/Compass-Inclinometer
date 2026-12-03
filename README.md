# Azimuth Needle Inclinometer

A 2D browser-based game project built with HTML5 Canvas, CSS3, and vanilla JavaScript.

## Project Structure

```text
.
├── index.html   # Valid HTML5 entry point with game container and canvas
├── style.css    # Browser reset and layout styling for the game container and canvas
├── js/
│   ├── balance.js       # Plumb-bob visualization, trigonometric displacement, and balance status HUD
│   ├── inclinometer.js  # Inclinometer rig, azimuth needle, degree readout, and warning states
│   └── main.js          # Entry script, full-screen canvas, map, switchback route, and game loop
└── README.md            # Project documentation and setup instructions
```

## Current Status (Phase 6: Plumb-Bob and Balance Calculations)

- Full-window (`100vw` x `100vh`) edge-to-edge responsive canvas in `js/main.js` and `style.css` with zero outer margins, borders, or scrollbars, and crisp `devicePixelRatio` scaling.
- Uniform proportional scaling keeps the `800x600` core map (islands, compass rose, buoys, switchback route, title) uncropped and undistorted on any aspect ratio while extending the ocean, grid, bathymetric contours, and waves across the full screen.
- Continuous `requestAnimationFrame` game loop with `deltaTime` calculation and separate `update(deltaTime)` and `draw()` functions.
- Two-screen navigation flow managed in `js/main.js` (`"title"` and `"route"` states) with smooth fade transitions and a single `requestAnimationFrame` loop:
  - **Opening / Title Screen (`"title"`)**: Displays the full-screen nautical map environment, golden game title, subtitle, and the **ENTER ROUTE** button (`index.html`, `style.css`).
  - **Route Screen (`"route"`)**: Displays the winding switchback track, continuous left/right boundaries, directional arrows, `START`/`FINISH` markers, and the **BACK TO MAP** button.
  - `buildRouteGeometry(...)` precomputes a smooth Catmull-Rom centerline with tangents, normals, arc-length distances, and continuous left/right boundaries (`ROUTE_GEOMETRY`) ready for future movement and collision checks.
  - `drawTrackSurface(...)` renders the slate-teal playable channel, seabed drop shadow, inner highlight, and dashed golden centerline.
  - `drawRouteBoundaries(...)` renders continuous gold (left) and cyan (right) boundary rails.
  - `drawDirectionIndicators(...)` and `drawStartAndFinishMarkers(...)` render animated travel chevrons and `START` / `FINISH` harbor medallions.
- Retains all Phase 3 nautical map environment features (ocean depth shading, organic islands, shallow-water reefs, rocky formations, chart grid/soundings, compass rose, and buoys).

- Inclinometer Rig & Azimuth Needle (`js/inclinometer.js`), displayed exclusively on the Route Screen in the upper-right HUD area:
  - Circular dark-navy instrument with gold outer bezel, calibration arc bands, `-60°` to `+60°` degree markings, `0°` reference, and `PORT`/`STBD` indicators.
  - Smoothly rotating azimuth needle with central pivot, digital degree readout pill, and visual feedback states (`STABLE` turquoise `< 18°`, `CAUTION` amber `18°–36°`, `CRITICAL` red `>= 36°`).

- Plumb-Bob & Balance Calculations (`js/balance.js`), displayed on the Route Screen below **BACK TO MAP**:
  - Nautical plumb-bob rig with suspension point, string, and weighted brass/turquoise bob responding smoothly to `balanceState.inclinationAngle` (kept separate from `azimuthHeading`).
  - Trigonometric displacement (`horizontalDisplacement`, `verticalDisplacement`, `verticalRise`), stability percentage (`0%`–`100%`), and balance status (`STABLE` turquoise, `CAUTION` amber, `UNSTABLE` red).

Keyboard and mouse controls are implemented for adjusting the inclinometer's inclination. Player/load movement, collision detection, friction mechanics, declination storms, and scoring are planned for upcoming phases.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Confirm the nautical chart, animated waves, compass rose, and title render cleanly and resize smoothly without distortion when the window is resized.
