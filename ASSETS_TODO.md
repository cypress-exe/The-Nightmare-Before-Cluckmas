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

## Scene 3: the shed

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Garden | `ShedScene.js` (`dig`) | Mum digs in the open snow left of the shed | Garden art |
| Hole and dirt pile | `ShedScene.js` (`drawHole`, `drawPile`) | Brown shapes drawn in code, growing as she digs | Hole/dirt art |
| Junk thrown out of the shed | `ShedScene.js` (`throwJunk`) | The pan, plus a crate, tire and bucket drawn in code | Junk art (and the shed shaking/rummaging) |
| Shed door swinging open | `ShedScene.js` (`swingDoor`) | The door art squashed around its hinge, tinted darker for its back | Optional: open-door art |
| Mum inside the shed | `ShedScene.js` (`story`) | She steps into the doorway; the door rattles, then she throws the junk out | Optional: rummaging animation or sound |
| Rusty shovel | `ShedScene.js` (`holdShovel`) | The shovel art (not rusty), tucked between Mum's body and wing | Optional: rusty shovel art, holding pose |
| Digging | `ShedScene.js` (`dig`) | The shovel tilts and dips; dirt clods drawn in code | Optional: digging animation |
| Open safe | `systems/Safe.js` | The front art squashed around its hinge as the door, a darker copy as the shell, and a dark box drawn in code as the inside | Open-safe art (door, inside) |
| Nested safes | `ShedScene.js` (`popOutSafe`) | The same safe art at smaller sizes | Optional |
| Jetpack in the smallest safe | `ShedScene.js` (`popOutJetpack`) | The jetpack art growing from tiny to full size | Optional |

## Scene 4: Mum and Dad go into the portal

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Wearing the jetpack | `systems/Jetpack.js` (`equip`) | Jetpack art placed behind the body | Optional: wearing pose |
| Jetpack flames | `systems/Jetpack.js` (`ignite`) | Flames layer flickering (scale and fade) | Optional: flame animation |
| Mum's loud cluck | `PortalScene.js` | Dialogue line plus a camera shake | Cluck/screech sound |

## Scenes 5 and 6: Jellyfish Central

The level art loads as half-size tiles (`scenes/jellyfish-central/tiles/`, made by
`tools/export_paint.py`). Re-export after editing `Jellyfish_Central.paint`, because collision and
light-blocking come from the walls layer (`solid.png`).

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Darkness and light | `systems/Lighting.js` | Light and shadow worked out in code from the walls; torches, fire and portals get a coloured glow drawn in code | Optional: light/glow art |
| Warm chains and golden feathers | `JellyfishCentralScene.js` (`buildHallwayClues`) | Grey ellipse links with an orange glow, gold ellipses for feathers | Chains and feather art |
| Jetpack fuel meter | `systems/FuelMeter.js` | Bar drawn in code beside Dad | Optional: fuel gauge art |
| Experiment numbers on the paintings | `JellyfishCentralScene.js` (`buildLevel`) | Gold text under each painting | Optional: plaques drawn into the art |
| Dad roasting on the spit | `JellyfishCentralScene.js` (`buildPapaRoom`) | Dead-dad art, flipped back and forth to look like it's turning | Optional: roasting/turning art |
| Dead drone turning the spit | `JellyfishCentralScene.js`, `drones.js` (`setDead`) | Drone art tinted grey, rocking | Dead drone art, cranking pose |
| Wires from Papa's head to the drones | `systems/drones.js` (`wireFrom`) | Same code-drawn wires as Scene 2 | Wire art |
| Papa sitting on his throne | `JellyfishCentralScene.js` | Papa art placed in front of the throne, bobbing | Optional: sitting pose |
| Mum and Jane in the cage | `JellyfishCentralScene.js` | Standing art between the cage's back and front layers | Optional: sad/caged poses |
| Dad falling and braking | `PlatformerController.js` | Standing pose; jetpack flames on while braking | Optional: falling/flailing pose |
| Splat (stupid death) | `JellyfishCentralScene.js` (`die`) | Dad squashed flat, a red flash and a shake | Splat art and sound |
| HOLD SPACE prompt | `JellyfishCentralScene.js` (`buildFallPrompt`) | Pulsing text up top while Dad falls without the jetpack | Optional |
| Scene 7 | after the shaft drop | "Scene 7: coming soon" card | The scene |

Exported but not used yet: the pan (`items/pan`) and egg yolk (`items/egg-yolk`).

## Scene 7.1: Jelly Mama (in the Lair)

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Booting up / glitching | `systems/JellyComputer.js` (`bootUp`, `glitch`) | Flicker, 0s and 1s drawn as text, a shudder | Optional: sound, art |
| Cables from the ceiling | `JellyMamaScene.js` (`drawCables`) | Dark curves drawn in code | Optional: cable art |
| Dad coming out of / going into the portal | `JellyMamaScene.js` (`tumbleOut`, `intoPortal`) | Dad spinning and growing / shrinking | Optional |
| The portal coming down to the floor | `JellyMamaScene.js` (`lowerPortal`) | The portal layer slides down (my idea: Mama's override) | Optional |
| Jelly Mama's mini-game | `JellyMamaScene.js` (`miniGameCard`) | A "Coming soon" card | The mini-game itself (not designed yet) |
| What comes after | `JellyMamaScene.js` (`conversation`) | A white flash, then nothing (TODO: Scene 8) | Scene 8 |

## Scene 9: the ending and the credits

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Sunset and nightfall | `EndingScene.js` (`sunsetTexture`, `night`) | A gradient and a dark layer multiplied over the outside-house art | Optional: sunset sky / night layers |
| Christmas morning | `EndingScene.js` (`story`) | The normal outside-house art, still snowing | Optional: morning variant |
| Looking sad | `EndingScene.js` (`slump`) | The whole rig tilts and squashes a little | Optional: sad faces / poses |
| The portal closing | `EndingScene.js` (`closePortal`) | The portal shrinks away | Optional |
| Coming out of the portal | `EndingScene.js` (`comeHome`) | Dad flies down with Mum held beside him | Scene 8 decides who's there (`{ ending: 3 }` or `2`) |
| Cast portraits | `CreditsScene.js` (`CAST`) | Each character's whole art (`characters/<key>/<key>.png`) | Add any new characters (e.g. from Scenes 5-6) to `CAST` |
| Credits music | `sounds/music/roll_credits.mp3` | Trimmed to 1:55 (two repeats of the main theme cut out; the original is in git history) | Done |

## Everywhere

| What | Placeholder right now | Needs |
|---|---|---|
| Walking | Legs swing (Character.js); egg and drones bob/waddle | Optional: walk cycles |
| Speaking marker | Triangle drawn in code | Optional: speech marker art |
| Sound effects | None (only the credits music exists) | Footsteps, portal, drones, jetpack, etc. |
| Music in the story scenes | None | Scene music (e.g. `town_and_title_screen.mp3`) |