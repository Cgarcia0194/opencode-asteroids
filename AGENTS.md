# AGENTS.md

Zero-dependency HTML5 Canvas Asteroids clone: `index.html` loads `game.js` as a classic script (no modules, bundler, package.json, or test/lint/build scripts). All gameplay lives in `game.js`; `index.html` holds the CSS and the `<canvas id="canvas" width="800" height="600">`.

## Run / verify
- Open `index.html` directly in a browser, or `npx serve .` → `http://localhost:3000`.
- No automated tests or typechecker; verify manually in a browser. `game.js` touches `document` at top level (`game.js:3`) and drives `update`/`draw` from `requestAnimationFrame` with `dt` clamped to 0.05s (`game.js:806`), so logic isn't directly runnable in Node.

## Gotchas
- `W`/`H` in `game.js:5-6` must match the canvas dimensions in `index.html:23` (800x600); entities wrap toroidally via `wrap()`.
- Asteroid sizes are 1..3 indexing 1-based arrays `RADII`, `SPEEDS`, `POINTS` (`game.js:120-122`, index 0 unused; small = 100 pts); `split()` stops at size 1.
- Input uses `KeyboardEvent.code` (`Space`, `Arrow*`, `ShiftLeft`/`ShiftRight` for shield, `KeyS`/`Digit1`–`Digit5` for skins) with edge-triggered `pressed()` consumed in `update()`; `Space` restarts on `gameover`.
- Single module-level `state`: `'playing' | 'dead' | 'gameover'`; `initGame()` and `requestAnimationFrame(loop)` run on load (`game.js:813-814`).
- Keep HUD/overlay strings and code comments in Spanish (`README.md`, `index.html lang="es"`).

## Docs vs code
- `README.md` documents the implemented `game.js` features (power-ups de velocidad, triple disparo y escudo; skins; estrella fugaz).
