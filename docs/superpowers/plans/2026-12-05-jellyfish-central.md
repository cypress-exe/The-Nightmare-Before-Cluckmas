# Jellyfish Central (Scenes 5 & 6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable, dark, line-of-sight-lit Jellyfish Central level covering Scenes 5 and 6, ending
in the QTE fall (survive: Scene 7 card; die: Ending 1/3, then credits).

**Architecture:**
- The pure logic (solidity grid, visibility polygons, jetpack physics) lives in Phaser-free modules,
  unit-tested with `node --test`.
- Thin Phaser systems (BigImage, Lighting, PlatformerController, FuelMeter) wrap that logic.
- `JellyfishCentralScene` scripts the story with the existing Cutscene, Dialogue and Character systems.

**Tech Stack:** Phaser 3.80.1 (WebGL), Vite 5, Python 3 + Pillow (asset export), Node's built-in test
runner, Playwright + Firefox for in-browser checks.

**Spec:** `docs/superpowers/specs/2026-12-05-jellyfish-central-design.md`

## Global Constraints

- Level art coordinates are full-size art pixels (7130x4417). World units = art px × `LEVEL_SCALE`
  (0.24), so Dad is 84 units tall, about half the hallway's height.
- Wall colour for solidity: RGB (88, 19, 94) ± 30, alpha > 128, one cell per 8 art px.
- Jetpack tuning (from simulation):
  - g = 1400
  - Brake mode while falling: accel 4400 down to a safe descent of 260
  - Lift mode on the ground or while rising: up to 160 upward, drains fuel 2.5× faster
  - Low fuel: 1.0s; refills on the ground in 0.8s
  - Fatal landing speed: 600
  - Jump (W / ↑): 420
- Controls in this level: ← → / A D walk, W / ↑ jump, SPACE jetpack (hold), E / Enter interact.
- Every placeholder goes into `ASSETS_TODO.md`. Scripts carry the Claude attribution header.

---

### Task 1: Export tiles and the solidity mask

**Files:** Modify `tools/export_paint.py`. Output goes to `public/assets/scenes/jellyfish-central/tiles/`
and `solid.png`.

- `TILED_SCENES = {"Jellyfish_Central": {"scale": 0.5, "tile": 2048, "solid": {"layer": "walls", "rgb": (88, 19, 94), "tolerance": 30, "cell": 8}}}`
- For each layer:
  - Crop to its bbox and scale by 0.5.
  - Cut into tiles of at most 2048px: `tiles/<layer>-<col>-<row>.png`.
  - A layer that is one flat colour gets `"color"` instead of tiles.
- `tiles.json`:
  `{size, scale, cell, layers: [{name, bbox, color?, tiles: [{file, x, y, w, h}]}]}`, with x, y, w, h in
  full-size art px.
- `solid.png`: L-mode image, one pixel per cell, 255 = solid. A cell is solid when more than half its
  pixels are the wall colour.
- CLI: `python3 tools/export_paint.py Jellyfish_Central` exports only the named items.
- Verify: run it, check the JSON and that the tiles are no more than 2048px.

### Task 2: SolidGrid and visibility (pure, TDD)

**Files:** Create `src/systems/SolidGrid.js`, `src/systems/visibility.js`, `tests/SolidGrid.test.js`,
`tests/visibility.test.js`. Add `"test": "node --test tests/"` to package.json.

**Produces:**
- `new SolidGrid(cells: Uint8Array, cols, rows, cellSize)`
- `.isSolid(x, y)`: out of bounds counts as solid.
- `.surfaceBelow(x, fromY, toY)`: the y of the top of the first solid cell, or null.
- `.ceilingAbove(x, fromY, toY)`: the y of the bottom of the first solid cell going up, or null.
- `.raycast(x, y, dx, dy, maxDist)`: distance to the first solid cell (grid DDA), capped at maxDist.
- `visibilityPolygon(grid, x, y, radius, { rays = 360, bleed = 0 })`: `[{x, y, d}]`, one point per ray.

Tests: a 10x10 grid with a wall column, checking `isSolid`, `surfaceBelow`, a raycast hitting the wall
and missing it, a polygon clipped by the wall, and the full radius in open space.

### Task 3: Jetpack physics (pure, TDD)

**Files:** Create `src/systems/jetpackPhysics.js` and `tests/jetpackPhysics.test.js`.

**Produces:**
- `JETPACK_TUNING`
- `makeBody({x, y, halfWidth, height, maxFuel})`
- `stepBody(body, input {move, jump, thrust}, grid, dt, tuning)`, which returns
  `{landed: bool, impactSpeed, thrusting: bool}`
- `isFatalLanding(speed, tuning)`

Rules:
- Walking follows the floor (step up at most 10 units, stick to the floor at most 10 units down).
- A wall (a rise of more than 10) blocks.
- Gravity applies when airborne. Landing snaps to the surface. The head stops at ceilings.
- The jetpack follows the Global Constraints.

Tests:
- Free fall over 315 units is fatal.
- Holding thrust from 150 units up survives.
- Fuel drains while thrusting and refills on the ground.
- Walking up a 6-unit step works, and a 30-unit wall blocks.
- A hop from the ground stays under 110 units high.

### Task 4: Phaser systems

**Files:**
- Create `src/systems/BigImage.js`, `Lighting.js`, `PlatformerController.js` and `FuelMeter.js`.
- Modify `PlayerController.js` (`interactKeys` option, interaction `y`/`yRange`, `updateInteractions()`
  split out) and `hint.js` (`destroy()`).

**Lighting**
- A darkness RenderTexture (480x270 px) that covers `camera.worldView` each frame.
- `addLight({x, y, radius, intensity, flicker, follow, static})`.
- Each frame: fill with dark (alpha 0.94), then for each light near the view erase a gradient triangle
  fan built from `visibilityPolygon`. Static lights cache their polygon.
- Additive coloured glow images for warmth.

**PlatformerController**
- Extends PlayerController.
- Each frame: builds input from the keys and calls `stepBody`, then syncs the Character, the jetpack
  flames and the fuel meter.
- Calls `onLand(speed)`. If fatal and `deadly`, calls `onDeath()`.
- `timeScale` for slow motion.

### Task 5: JellyfishCentralScene + wiring

**Files:**
- Create `src/scenes/JellyfishCentralScene.js` and `src/scenes/jellyfishLayout.js`.
- Modify `drones.js` (`wireFrom` option, portal optional), `PortalScene.js` (start the new scene),
  `sceneJump.js` (5 and 6), `main.js`, `TitleCardScene.js` (`nextData`), `CreditsScene.js` (accept
  `{ending}`) and `ASSETS_TODO.md`.

Beats:
1. Arrival from the blue portal.
2. Chains and feathers.
3. The peek cutscene: Papa, the spit, the cage, patrolling wired drones.
4. The previewed first drop (deadly).
5. Paintings lines.
6. The QTE fall in slow motion with a HOLD SPACE prompt.
7. Death: TitleCard "WELP, you died a stupid death ;)" / "Ending 1/3", then `CreditsScene {ending: 1}`.
8. Success: the "Scene 7: coming soon" card, then the menu.

### Task 6: Verify in the browser

- Headless Firefox with Playwright.
- Jump to scene 5 and take screenshots: the arrival darkness, the hallway, the peek, the drop preview.
- Drive input for both QTE outcomes and check the scene keys that follow.
- `npm test` and `npx vite build` must pass.
