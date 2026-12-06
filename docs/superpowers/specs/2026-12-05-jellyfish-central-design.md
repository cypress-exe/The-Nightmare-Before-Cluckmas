# Scenes 5 & 6: Jellyfish Central (design)

Approved in chat on 2026-12-05.

## Goal

Build Scenes 5 and 6 of the script as one level, `JellyfishCentralScene`, on the Jellyfish Central art
(7130x4417, 8 layers). The level is dark: it is lit only by light sources (Dad, torches, the cooking
fire, portals), and walls block light, so it's "light around Dad, dark around corners".

## Story flow

1. **Arrival (Scene 5).** Scene 4's white flash fades into Dad tumbling out of the blue portal at the
   top right. Dad: "It looks like I only have enough fuel for one more burst." The fuel meter shows a low maximum.
2. **Torch hallway.** The player walks Dad left. He inspects warm chains and golden feathers (drawn in
   code, placeholders), which triggers the script's two lines.
3. **The peek (Scene 6).** At the end of the hallway floor, a cutscene starts: Dad peers down, and the
   camera pans left through the gap in the wall into Papa's room:
   - Papa Jellyfish sits in the big chair, not working, and says his line.
   - A dead (grey) drone turns the spit, with the dead-dad art cooking over the fire.
   - Mum and Jane are in the hanging cage, between the `cage-back` and `cage-spit` layers.
   - Drones patrol the room, with wires running from their heads to Papa. They're scenery, out of Dad's
     reach, not hazards.
   - Dad says his line, then the camera comes back.
4. **First drop.** The camera pulls back so the drop and the floor below are visible before the player
   commits. Hint: walk off the edge, then hold SPACE before you land.
5. **Paintings.** The paintings level, walking right. The jellyfish paintings (from the `props` layer)
   get experiment numbers and dates as code-drawn labels, plus one or two lines from Dad.
6. **The QTE fall.** Distracted by the paintings, Dad walks into the right-hand shaft and falls. Time
   slows and a big "HOLD SPACE!" prompt appears, with a generous window.
   - Success: he lands on the bottom floor, then a "Scene 7: coming soon" card, then the menu.
   - Failure: the death screen.
7. **Death (either drop).** "WELP, you died a stupid death ;)" and "Ending 1/3", then CreditsScene
   starts with `{ ending: 1 }`. CreditsScene accepts the data now; using it is for later.

## Systems

- **Big image tiles.** `tools/export_paint.py` writes the full-size layers at half resolution as tiles of
  at most 2048px, plus `tiles.json`. `systems/BigImage.js` loads and places them as one layer.
- **Solidity grid.** The exporter also writes `solid.png` (walls alpha, one pixel per 8 art pixels).
  `systems/SolidGrid.js` reads it and answers `isSolid(x, y)`, `groundBelow(x, y)` and grid `raycast`. It
  holds pure logic only (no Phaser) and has unit tests.
- **World scale.** World units are art pixels × `LEVEL_SCALE`, chosen so Dad (84 units tall) is about
  half the torch hallway's height. The camera follows Dad with bounds set to the level; zoom is tunable.
- **Platformer + jetpack.** `systems/PlatformerController.js`:
  - Gravity, walking on uneven ground (steps up small bumps), and wall and ceiling collision.
  - Hold Space / W / ↑ to thrust, which drains fuel; fuel refills on the ground. A low `maxFuel` in this
    level.
  - E / Enter interacts.
  - Landing faster than `LETHAL_SPEED` calls `onDeath`. The leeway is generous, so failure has to be
    intentional.
  - The physics rules (`stepBody`, the fuel rule, the landing verdict) are pure functions with unit tests.
- **Fuel meter.** A small HUD bar drawn in code (placeholder).
- **Lighting.** `systems/Lighting.js`:
  - A screen-space darkness RenderTexture at reduced resolution (soft edges).
  - Each light near the camera gets a visibility polygon from about 360 grid raycasts, drawn as a
    triangle fan with alpha fading by distance and erased from the darkness.
  - Static lights cache their polygons.
  - Lights: Dad (large), the three torches (flickering), the fire (big and warm), the portals (tinted).
  - Optional additive colour glows.
- **Drones.** `DroneSwarm` gets an option for where wires start (Papa instead of the sky portal).
- **Wiring.**
  - Number keys 5 and 6 jump to the arrival and to the peek.
  - PortalScene's ending starts the new scene.
  - All placeholders are listed in `ASSETS_TODO.md`.

## Testing

- `node --test` unit tests for SolidGrid (`isSolid`, ground probe, raycast) and for the physics rules
  (fuel drain and refill, the landing verdict).
- A headless Firefox run with Playwright that takes screenshots of the arrival darkness, the peek, the
  first drop, and both QTE outcomes.
