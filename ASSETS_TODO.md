# Placeholder assets to replace

A running list of things in the game that are drawn in code, faked with existing art, or missing,
and need final assets. Update it as placeholders are added or replaced.

## Scene 1: inside the house and the family photo

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Kiss heart | `InsideHouseScene.js` (`kiss`) | Pink heart drawn in code | Heart (or kiss) sprite |
| Egg "nod" | `InsideHouseScene.js` (`eggNod`) | Whole egg tilts | Optional: egg nod animation |
| Mum holding Jane | `Character.carry` | Jane placed in front of Mum | Optional: holding pose |
| Camera viewfinder | `systems/Viewfinder.js` | White brackets drawn in code | Optional: viewfinder overlay art |

## Scene 2: the portal and the drones

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Wires the drones hang from | `systems/drones.js` (`drawWires`) | Plain red-orange lines drawn in code, coming out of the portal, with a slight wave and quiver | Wire/cable art |
| Passing through the portal | `systems/portal.js` (`createPlaneMask`, `ripple`) | Things fade out above the portal's middle line (a gradient mask); drawn white rings ripple where they cross | Optional: portal ripple art |
| Portal opening | `systems/portal.js` (`open`) | Sky portal art scaled up from nothing | Optional: opening animation |
| Drone dying | `systems/drones.js` (`kill`) | Drone flashes white, then tinted grey and tilted | Dead drone art |
| Drone spirit | `systems/drones.js` (`kill`) | Glowing white copy of the drone, then a drawn spark that runs up the wire | Spirit art |
| Drones grabbing Jane | `OutsideHouseScene.js` (`invasion`) | Drone just hangs over Jane | Optional: grabbing pose |
| Joe on Dad's back | `Character.carryOnBack` | Joe placed on Dad's back | Piggyback pose |
| Ground shake | `OutsideHouseScene.js` (`groundShake`) | Camera shake only | Rumble sound |

## Scene 3: the shed (not built)

A "Scene 3, coming soon" card (`TitleCardScene.js`) stands in for the whole scene.

Art now exported (not used yet): the shed backdrop (`scenes/shed`, drawn area 1152x720 of a
1152x796 canvas), the shovel (`items/shovel`) and the safe (`items/safe`: body + dial).
Still not drawn: the garden, the other things Mum throws out of the shed, and Mum taking off
(the activated jetpack exists).

## Scene 4: Mum and Dad go into the portal

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Wearing the jetpack | `systems/Jetpack.js` (`equip`) | Jetpack art placed behind the body | Optional: wearing pose |
| Jetpack flames | `systems/Jetpack.js` (`ignite`) | Flames layer flickering (scale and fade) | Optional: flame animation |
| Mum's loud cluck | `PortalScene.js` | Dialogue line plus a camera shake | Cluck/screech sound |

## Scene 5: Jellyfish Central (not built)

Not built yet: Scene 4 ends with a white flash as Dad goes through the portal.

Art now exported (not used yet): the level (`scenes/jellyfish-central`, 7130x4417, layers:
background, blue-portal, cage-back, props, walls, fire, cage-spit, door), plus the pan
(`items/pan`), egg yolk (`items/egg-yolk`) and dead Dad (`characters/dead-dad`). The level is
wider than some GPUs' largest texture (often 4096px), so it'll need splitting or scaling to load.

## Everywhere

| What | Placeholder right now | Needs |
|---|---|---|
| Walking | Legs swing (Character.js); egg and drones bob/waddle | Optional: walk cycles |
| Speaking marker | Triangle drawn in code | Optional: speech marker art |
| Sound effects | None (only the credits music exists) | Footsteps, portal, drones, jetpack, etc. |
| Music in the story scenes | None | Scene music (e.g. `town_and_title_screen.mp3`) |