# Azimuth Needle Inclinometer

A 2D browser-based game project built with HTML5 Canvas, CSS3, and vanilla JavaScript.

## Project Structure

```text
.
├── index.html   # Valid HTML5 entry point with game container and canvas
├── style.css    # Browser reset and layout styling for the game container and canvas
├── js/
│   ├── audio.js         # Web Audio API procedural nautical music, SFX, and audio settings persistence
│   ├── balance.js       # Plumb-bob visualization, trigonometric displacement, and balance status HUD
│   ├── collisions.js    # Route boundary collision detection (hull vertices & edges) and markers
│   ├── controls.js      # Keyboard (ArrowUp/Down, A/D, W/S, Q/C/E, F, R) and mouse drag input handling
│   ├── currents.js      # Rotating ocean current zones, periodic reversals, and swirl visuals (Level 5)
│   ├── final-victory.js # Level 5 TEMPEST CONQUERED victory sequence and action buttons
│   ├── friction.js      # High-Friction & Zero-Friction movement profiles, zones, and HUD badge
│   ├── inclinometer.js  # Inclinometer rig, azimuth needle, degree readout, and warning states
│   ├── levels.js        # Level 1–5 configurations, 3-branch/multi-target objectives, and reset helpers
│   ├── load.js          # Cargo load object, spline & branch path following, acceleration/deceleration, and HUD
│   ├── passage-events.js# Collapsing passage gate state machine and countdown HUD (Level 5)
│   ├── progression.js   # Sequential level unlocking (1–5) and localStorage progress persistence
│   ├── scoring.js       # Scoring foundation: SCORING_CONFIG, shared scoringState, and run lifecycle
│   ├── scoring-logic.js # Timer, stable-movement points, combo streaks, mistake penalties, and 3-star logic
│   ├── scoring-renderer.js # Route Screen Score/Timer/Combo/Stars HUD and Voyage Complete overlay
│   ├── sea-hazards.js   # Drifting buoys and floating sea debris obstacles (Level 5)
│   ├── storm-physics.js # Storm transitions, patrol movement, dynamic gusts, wind shifts, Tempest Eye & torque
│   ├── storm-renderer.js# Storm clouds, rain/gust streaks, Tempest Eye vortex, lightning, and forecast HUD
│   ├── storms.js        # Storm, tidal surge, and Tempest Eye definitions, telemetry, and initStorms()
│   ├── tipping.js       # Cargo stability states (stable/warning/tipping/tipped), roll, drift, and recovery
│   └── main.js          # Entry script, full-screen canvas, map, switchback & forked routes, and game loop
└── README.md            # Project documentation and setup instructions
```

## Current Status (Phase 18: Level 5 – Chart 05: Tempest Crown)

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

- Keyboard & Mouse Controls (`js/controls.js`):
  - `ArrowUp` / `D`: Increase rig inclination; `ArrowDown` / `A`: Decrease rig inclination.
  - Mouse click-and-drag on the Inclinometer dial or Plumb-Bob HUD panel to adjust inclination smoothly.
  - `W` / `S`: Move cargo load forward / backward along the switchback route.
  - `F`: Switch between **HIGH FRICTION** and **ZERO FRICTION** modes (without key-repeat toggling).
- High-Friction & Zero-Friction System (`js/friction.js`):
  - **HIGH FRICTION**: Responsive acceleration and strong deceleration (`320`) for controlled stopping.
  - **ZERO FRICTION**: Very low deceleration (`18`) so cargo retains momentum and requires natural opposite-direction braking/reversing.
  - Top-center `[F]` friction mode HUD pill with brief highlight flash on mode change.
- Load Movement & Path Following (`js/load.js`), active on the Route Screen:
  - Top-down nautical cargo vessel initialized at the route `START` point and aligned to the route tangent along `ROUTE_GEOMETRY.centerline`.
  - Smooth `deltaTime` acceleration and deceleration, strictly clamped between `START` and `FINISH`.
  - Top-center `CARGO` status pill (`MOVING` / `STOPPED`, direction, and route progress `%`) plus bottom controls legend.

- Collision Detection (`js/collisions.js`) & Tipping Mechanics (`js/tipping.js`), active on the Route Screen:
  - `checkRouteBoundaryCollision(...)` checks both the cargo vessel's oriented hull vertices and hull-edge intersections against `ROUTE_GEOMETRY.leftBoundary` and `ROUTE_GEOMETRY.rightBoundary`, rendering pulsing contact markers on boundary hits.
  - `updateTippingMechanics(...)` reuses `balanceState.balanceStatus`, `inclinationAngle`, and balance thresholds to drive gradual tipping (`stable`, `warning`, `tipping`, `tipped`), lateral drift, hull roll, alert HUD feedback, and smooth recovery when stability is restored.

- Dynamic Declination Storms (`js/storms.js`, `js/storm-physics.js`, `js/storm-renderer.js`), active on Level 3 (`stormsEnabled: true`, `id === 3`):
  - `js/storms.js`: Defines `Western Squall` and `Eastern Gale` patrol hazards, gust/shift cycle timings, shared `stormSystemState` telemetry, and `initStorms(route)` reset.
  - `js/storm-physics.js`: Drives `warning`/`active`/`clearing` cycles, deterministic periodic wind gusts (`+35%` peak), gradual wind-direction shifts (`2.2s` advance warning, smooth slew), and Level 3 route-progress difficulty scaling (`1.0x`–`1.35x`) applied to `balanceState` and `inclinometerState`.
  - `js/storm-renderer.js`: Renders storm clouds, gust-boosted rain streaks, wind-direction arrows, pulsing amber shift-warning rings, atmospheric tint, and a compact Storm Forecast HUD (phase countdown, wind direction/intensity %, and gust/shift alerts). Levels 1 & 2 continue suppressing storms cleanly.

- Scoring, Timer, Stars & Combo System (`js/scoring.js`, `js/scoring-logic.js`, `js/scoring-renderer.js`), active during Route Screen runs:
  - `js/scoring.js`: Holds `SCORING_CONFIG`, `scoringState`, and run lifecycle helpers (`initScoring`, `startScoringRun`, `stopScoringRun`).
  - `js/scoring-logic.js`: Computes elapsed run time, stable-movement points, combo multipliers (`x1`–`x5`), edge-detected mistake penalties, completion bonus, and 1–3 star evaluation.
  - `js/scoring-renderer.js`: Renders the bottom HUD bar (`SCORE`, timer, combo, stars), feedback banners, and the **VOYAGE COMPLETE** summary card (`R` to replay).

- Levels 1–5 (`js/levels.js`), selectable from the Title Screen (`LVL 1 • CALM HARBOR` default through `LVL 5 • TEMPEST CROWN`):
  - **Level 1 (Beginner)**: Wide switchback (`trackHalfWidth: 26`), single `TARGET`, `HIGH FRICTION` start, forgiving balance (`22° / 36° / 48°`), storms disabled, and generous 3-star time (`<= 60s`).
  - **Level 2 (Moderate – Divided Currents)**: Split-lane switchback (`trackHalfWidth: 30`, `Q` Port `-13` / `E` Starboard `+13` lane switching), two independent targets (`T1` Port, `T2` Starboard) both required before `FINISH`, `HIGH`/`ZERO` friction switching (`F`), stricter balance (`17° / 29° / 42°`), storms disabled, and faster 3-star time (`<= 48s`).
  - **Level 3 (Advanced – Narrow Passages)**: Narrow switchback (`trackHalfWidth: 18`), two required targets (`T1` at `0.32`, `T2` at `0.72`), active moving storms (`Western Squall` & `Eastern Gale`), alternating friction zones (`0.18–0.36` Zero, `0.42–0.60` High, `0.66–0.84` Zero) with `F`-key preservation outside zones, strict balance (`14° / 24° / 36°`), and tight 3-star thresholds (`<= 42s`, `>= 82%` stability, `0` mistakes).
  - **Level 4 (Master – Forked Tides)**: Tight branching switchback (`trackHalfWidth: 17`) splitting at the fork (`0.24`) into **Port (`Q`)** and **Starboard (`E`)** branches before rejoining at the merge (`0.74`). Branch selection locks while inside a branch to prevent mid-route jumping; players can reverse (`S`) back to the fork to traverse the other branch. Features three required targets (`T1` on Port branch, `T2` on Starboard branch, `T3` on the post-merge narrows), 3 dynamic storms (`Western Squall`, `Eastern Gale`, `Maelstrom Eddy`) plus 2 tidal cross-current surges (`Port Cross-Surge`, `Starboard Cross-Surge`), alternating friction zones (`0.14–0.24` High, `0.32–0.64` Zero across both branches, `0.78–0.90` High) with `F`-key preservation outside zones, strict balance (`12° / 21° / 32°`), and Master star thresholds (`3★ <= 52s, >= 84% stability, 0 mistakes`; `2★ <= 78s, >= 68% stability, <= 2 mistakes`).
  - **Level 5 (Extreme – Chart 05: Tempest Crown – Final Challenge)**:
    - **Three-Branch Dynamic Route (`trackHalfWidth: 16`)**: Splits at the fork into **Port (`Q` – Outer Current)**, **Center (`C` – The Tempest Eye)**, and **Starboard (`E` – Reef Channel)** before merging back before `FINISH`. Branch switching locks while inside the fork and unlocks upon reversing (`S`) or merging.
    - **Rotating Ocean Currents (`js/currents.js`)**: `Outer Spiral Current` and `Crown Rip Current` pull cargo laterally with periodic reversals (`2.0s` advance warning) and circular vortex visuals.
    - **The Tempest Eye (`js/storms.js`, `js/storm-physics.js`, `js/storm-renderer.js`)**: Large central rotating storm vortex with multi-band storm walls (`maxWindForce: 21`), lightning flashes, periodic wind-direction reversals, and a safer central eye (`0.14x` wind torque), paired with `Maelstrom Eddy` patrolling the eastern stretch.
    - **Collapsing Passages (`js/passage-events.js`)**: `West Reef Gate` and `Crown Narrows Gate` cycle through `OPEN → WARNING → CLOSING → CLOSED → REOPENING → OPEN` with countdowns and fair obstruction without softlocks.
    - **Floating Sea Hazards (`js/sea-hazards.js`)**: Deterministic drifting hazard buoys and sea debris patrolling lanes, triggering mistake penalties and inclination jolts on hull contact.
    - **Rapid Friction Transitions (`js/friction.js`)**: Five rapid alternating High/Zero friction zones (`0.10–0.20`, `0.26–0.38`, `0.42–0.56`, `0.60–0.72`, `0.78–0.90`) with `NEXT:0` / `NEXT:HI` transition warnings and `F`-key preservation outside zones.
    - **Final Cargo Recovery & Expert Balance/Scoring**: Three required targets (`T1` Outer Current, `T2` Tempest Eye, `T3` Final Recovery), strictest balance (`10° / 18° / 29°`), and Extreme star thresholds (`3★ <= 58s, >= 86% stability, 0 mistakes`; `2★ <= 88s, >= 70% stability, <= 2 mistakes`).
    - **Final Victory Experience (`js/final-victory.js`)**: Completing Level 5 triggers **TEMPEST CONQUERED — THE FINAL VOYAGE IS COMPLETE** with clearing storm clouds, golden-dawn ocean transition, illuminated golden route path, full run stats, and **REPLAY FINAL CHART** / **RETURN TO WORLD MAP** buttons.

- **Sequential Level Progression & Persistent Progress (`js/progression.js`, Phase 20 1/3)**:
  - **Sequential Unlocking**: Level 1 is unlocked by default; each subsequent level (`2 → 3 → 4 → 5`) unlocks only upon genuinely completing the previous level (all mandatory targets collected, reaching `FINISH`, and not tipped). Completing Level 5 marks the full game as completed.
  - **Saved Progress (`localStorage`)**: Highest unlocked level, completed level IDs, and overall game completion are persisted under the dedicated `azimuth_inclinometer_progress_v1` key without affecting unrelated storage keys. Invalid or missing data safely falls back to Level 1.
  - **Title-Screen Selector**: Displays lock (`🔒`) and completion (`✓`) states on the existing level pills, allows replaying any unlocked level, and shows a clear prompt if a locked level is clicked.
  - **Replay Behavior**: Pressing `R` or clicking `REPLAY FINAL CHART` resets all gameplay state for the active level while preserving all saved progression and later unlocked levels.

- **Audio System & Gameplay Feedback (`js/audio.js`, Phase 20 2/3)**:
  - **Procedural Nautical Music**: Original Web Audio API background music with level-aware modal scales and filter moods (`Levels 1–5`), plus subtle Tempest Eye ducking on Level 5. Music starts only after the first user interaction (respecting browser autoplay restrictions) and pauses on the Title Screen.
  - **Throttled Sound Effects**: Synthesized feedback for cargo movement/stopping, boundary/hazard collisions, tipping alerts, inclinometer warnings, target collection, friction switching, storm gusts, branch/lane selection, level completion, and Level 5 final victory.
  - **Audio Settings UI & Persistence**: Compact bottom-left speaker button (`🔊` / `🔇`) and settings panel (`Music ON/OFF`, `SFX ON/OFF`, `Music Vol`, `SFX Vol`, `Mute All`), saved separately under `azimuth_inclinometer_audio_v1` in `localStorage` with safe fallback defaults.

## Technologies Used

- **HTML5 Canvas 2D**: Full-viewport nautical cartography, Catmull-Rom spline routes, instrument dials, storms, currents, and victory overlays.
- **CSS3**: Responsive layout, glassmorphic nautical action buttons, level selector pills, and audio controls.
- **Vanilla JavaScript (ES6+)**: Modular 21-file architecture using `requestAnimationFrame` with `deltaTime` physics, `localStorage` persistence, and zero external frameworks or libraries.
- **Web Audio API**: Procedural background music and throttled sound effects.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the project directory with a local static server (for example, `python -m http.server 8000` or VS Code Live Server) and visit `http://localhost:8000`.
3. Confirm the nautical chart, animated waves, compass rose, and title render cleanly and resize smoothly without distortion when the window is resized.

## Evaluation & Submission Guide

1. **Title Screen & Progression**:
   - Level 1 (`LVL 1 • CALM HARBOR`) is unlocked by default; Levels 2–5 show lock indicators (`🔒`) until the preceding level is completed.
   - Progress is persisted in `localStorage` under `azimuth_inclinometer_progress_v1`.
2. **Core Controls**:
   - `W` / `S`: Move cargo forward / backward.
   - `ArrowUp` / `D` and `ArrowDown` / `A` (or click-and-drag the Inclinometer / Plumb-Bob panel): Counteract tilt and stabilize cargo.
   - `F`: Toggle `HIGH FRICTION` / `ZERO FRICTION` (overridden inside automatic friction zones on Levels 3–5).
   - `Q` / `E`: Switch lanes on Level 2, or select Port/Starboard branches on Levels 4–5 (`C` selects the Center / Tempest Eye branch on Level 5).
   - `R`: Replay the active chart after completion.
3. **Audio Controls**:
   - Click the bottom-left speaker button (`🔊`) to toggle Music/SFX, adjust volumes, or mute all audio (`azimuth_inclinometer_audio_v1`).
4. **Completing the Final Chart (Level 5)**:
   - Collect `T1` (Port outer current), `T2` (Center Tempest Eye), and `T3` (post-merge narrows) by reversing (`S`) back to the fork as needed, then cross `FINISH` to trigger **TEMPEST CONQUERED**.
