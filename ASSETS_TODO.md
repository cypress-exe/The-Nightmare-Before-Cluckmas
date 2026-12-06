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
| Ground shake | `OutsideHouseScene.js` (`groundShake`) | Camera shake, with `foreboding_rumble.mp3` | Done |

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


## Scene 7: the basement (Jellyfish Central)

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Guard jellyfish | `jellyfishBasement.js` (`buildGuards`) | The drone art, drifting side to side, no wires | Guard jellyfish art (and maybe a zap glow) |
| Getting zapped | `jellyfishBasement.js` (`zap`) | Dad flashes yellow, a spark circle, a shake, then flickers | Optional: zap art and sound |
| The shelf of eggs and hats | the `door` and `shelf-items` layers in `Jellyfish_Central.paint` | Drawn: the brown shelf, with hats, bows and eggs on it | Done |
| Fuel can and Jelly Juice can | `jellyfishBasement.js` (`buildEggRoom`) | Two red cans drawn in code, labelled FUEL and JELLY | Can art (the same can twice, different labels) |
| Climbing the ladder | `PlatformerController.js`, `ladder.js` | Standing pose, legs swinging | Optional: climbing pose |
| The green portal shut | `jellyfishBasement.js` (`buildPortal`) | An ellipse in the cave's colour over the portal, with a faint ring | Optional: a shut-portal look |
| The green portal opening | `jellyfishBasement.js` (`openPortal`) | The cover shrinks away, a green flash, a shake | Optional |
| Dad going into the green portal | `JellyfishCentralScene.js` (`intoGreenPortal`) | Dad walks in and fades | Optional |

## Scene 8: Jelly Papa (Jellyfish Central)

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Jane in the frying pan | `jellyfishPapaFight.js` (`setUpRoom`) | The fried egg (`items/egg-yolk`) in the pan art, in the flames, with steam puffs drawn in code | Optional |
| Joe on the spit | `jellyfishPapaFight.js` (`setUpRoom`) | Joe's whole art turned on its side and flipped back and forth | Joe-on-a-spit art |
| Drones carrying Mum | `jellyfishPapaFight.js` (`reveal`) | Two drones beside her head; she moves with them | Optional: carried pose |
| Mum cooked (Ending 2) | `jellyfishPapaFight.js` (`dropMumInFire`) | Dropped into the fire: a flash, then the dead rooster art (`dead-dad`) tinted roast-brown, flipped | Cooked Mum art |
| Jelly Mama's voice overriding the drones | `jellyfishPapaFight.js` (`mamaOverrides`) | Her binary line in the dialogue box, sparks where the wires drop | Optional |
| Cutting a wire | `jellyfishPapaFight.js` (`cutWire`) | A spark; the drone goes grey and drops | Optional: snapping wire art |
| Drone swooping | `jellyfishPapaFight.js` (`swoop`) | The drone tints orange, shivers, and dives | Optional: attack pose |
| Pointing out Jane, Joe and Mum | `systems/pointer.js` | A bouncing arrow with their name, drawn in code | Optional: arrow art |
| Boss fight banner and bar | `systems/bossUI.js` | Text banners, and a segmented bar drawn in code | Optional: boss bar art |
| Arrows on what to hit | `jellyfishPapaFight.js` (`point`) | The same pointer arrows, over each drone and over Papa | Optional |
| Pouring the Jelly Juice | `jellyfishPapaFight.js` (`burnPapa`) | The code-drawn JELLY can, tipped up, with green-yellow drops; Papa tinted green | Optional: can and juice art |
| Papa burning up | `jellyfishPapaFight.js` (`setPapaOnFire`, `burnDown`) | Fireball and flames drawn in code; Papa tinted orange, then charred black and squashed into a heap, with smoke | Burning and burnt Papa art |
| Scene 9 (the ending) | `JellyfishCentralScene.js` (`finish`) | If EndingScene isn't in the build, an "Ending 2/3 or 3/3, Scene 9: coming soon" card | Merge Scene 9 |

## Scene 7.1: Jelly Mama (in the Lair)

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Booting up / glitching | `systems/JellyComputer.js` (`bootUp`, `glitch`) | Flicker, 0s and 1s drawn as text, a shudder; the hum swells up while it boots, and she beeps in her mood | Optional: art, a glitch sound |
| Cables from the ceiling | `JellyMamaScene.js` (`drawCables`) | Dark curves drawn in code | Optional: cable art |
| Dad coming out of / going into the portal | `JellyMamaScene.js` (`tumbleOut`, `intoPortal`) | Dad spinning and growing / shrinking | Optional |
| The portal coming down to the floor | `JellyMamaScene.js` (`lowerPortal`) | The portal layer slides down (my idea: Mama's override) | Optional |
| Jelly Mama's mini-game | `JellyMamaScene.js` (`miniGame`), `systems/MiniGame.js` | `Christmas_Jellyfish_vs_Benny_Boy_Game.html` in a frame over the game (Esc or the bar's button comes back), with `yay_benny_boy_song` over it | Done |
| Coming back out | `JellyMamaScene.js` (`leave`) | A white fade, then back to the green portal in Jellyfish Central (Scene 8) | Optional |

## Scene 9: the ending and the credits

| What | Where | Placeholder right now | Needs |
|---|---|---|---|
| Sunset and nightfall | `EndingScene.js` (`sunsetTexture`, `night`) | A gradient and a dark layer multiplied over the outside-house art | Optional: sunset sky / night layers |
| Christmas morning | `EndingScene.js` (`story`) | The normal outside-house art, still snowing | Optional: morning variant |
| Looking sad | `EndingScene.js` (`slump`) | The whole rig tilts and squashes a little | Optional: sad faces / poses |
| The portal closing | `EndingScene.js` (`closePortal`) | The portal shrinks away | Optional |
| Coming out of the portal | `EndingScene.js` (`comeHome`) | Dad flies down with Mum held beside him | Scene 8 decides who's there (`{ ending: 3 }` or `2`) |
| Cast portraits | `CreditsScene.js` (`CAST`) | Each character's whole art (`characters/<key>/<key>.png`) | Add any new characters (e.g. from Scenes 5-6) to `CAST` |
| Credits music | `sounds/music/roll_credits_long.mp3` (2:20, one repeat of the theme cut; starts in Scene 9 and carries on into the credits) and `roll_credits.mp3` (1:55, two repeats cut; for credits that start cold, e.g. the stupid death). The original is in git history (before 48d27da) | Done |

## Everywhere

| What | Placeholder right now | Needs |
|---|---|---|
| Walking | Legs swing (Character.js); egg and drones bob/waddle | Optional: walk cycles |
| Speaking marker | Triangle drawn in code | Optional: speech marker art |
| Sound effects | Every file in `sounds/sfx` is wired up except `clock_ticking_*`, `digging_full`, `generic_click` and `pause`. The list and mix volumes are in `systems/audio.js`; run `tools/normalize-audio.sh` after adding or replacing a file | Optional: the splat, the zap, Mum's cluck |
| Music in the story scenes | `town_and_title_screen` (Scenes 1-4), `jellyfish_central` (Scenes 5-8, carrying on through the lair in 7.1; if Scene 8 starts without it, it fades in under the reveal), the credits song (Scene 9 and the credits). `yay_benny_boy_song` over Jelly Mama's mini-game | Optional: menu music |