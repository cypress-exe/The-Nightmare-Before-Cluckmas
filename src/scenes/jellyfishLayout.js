// Where things are in Jellyfish Central (Scenes 5 and 6).
//
// Positions are in full-size ART pixels (the 7130x4417 Jellyfish_Central.paint canvas), so they
// can be checked against the art directly; art(...) turns them into world units.
// World units are art pixels x LEVEL_SCALE, picked so Dad (84 units tall) is about half the
// torch hallway's height.
export const LEVEL_SCALE = 0.24;
export const art = (v) => v * LEVEL_SCALE;
export const artPoint = ({ x, y }) => ({ x: art(x), y: art(y) });

export const CAMERA_ZOOM = 1.3;     // relative to normal: the level is shown cropped around Dad
export const DAD_HEIGHT = 84;

// Full-tank jetpack fuel in seconds of burn. Here Dad only has LOW_FUEL of it (he finds more in
// Scene 7), so the meter shows a mostly empty tank. 1.6s is enough to brake either drop if he
// holds SPACE all the way down (see jetpackPhysics.js). With the full tank the jetpack can also lift
// him mid-air (airLift), so he can fly over the guard jellyfish in the basement: simulated, a full
// tank gets him across with a quarter or more to spare; the low tank can't get him over them.
export const FULL_FUEL = 16;
export const LOW_FUEL = 1.6;
export const SIGHT_RADIUS = 520;    // how far Dad can see into the dark (clears the fog)

export const ARRIVAL = {
    portal: { x: 6732, y: 448 },        // the blue portal Dad tumbles out of (top right)
    landX: 6430,
};

// The torch hallway along the top right
export const HALLWAY = {
    floorY: 790,
    torches: [{ x: 5538, y: 372 }, { x: 5934, y: 374 }, { x: 6322, y: 368 }],
    chains: { x: 5860 },                // warm chains and golden feathers on the floor (E to look)
    edge: 5160,                         // the hallway floor ends here: the drop
    barrier: 5236,                      // walking up to here (the ledge) starts the peek; he can't
                                        // go past it until he's peeked
    lookDownFrom: 5750,                 // nearer the edge than this, the camera pulls back to show the drop
};

// Papa's room (left), seen through the gap in the wall when Dad peers down
export const PAPA_ROOM = {
    view: { x: 2420, y: 1560 },
    papa: { x: 1372, y: 2330 },         // sitting on the throne
    cage: { x: 2600, y: 800 },
    mum: { x: 2470, y: 1100 },
    jane: { x: 2760, y: 1100 },
    spit: { x: 2490, y: 1990 },         // the dead dad roasting on the spit
    spitTurner: { x: 3030, y: 2080 },   // the dead drone that turns it
    fire: { x: 2510, y: 2330 },
    greenPortal: { x: 1282, y: 2946 },
    // Drones patrolling back and forth: from x1 to x2 at height y (the bottom of the drone's
    // tentacles). Each path is clear of the rock and the cage (cage-back covers art x 2051-3165,
    // y 491-1126) for the drone's whole body, including its bob and sway.
    patrols: [
        { x1: 1750, x2: 2150, y: 1450 },
        { x1: 2950, x2: 3600, y: 1450 },    // under the cage, not through it
        { x1: 3150, x2: 3650, y: 1900 },
        { x1: 1420, x2: 1900, y: 900 },     // the rock wall comes out to x 1250 at this height
    ],
};

// Below the hallway: the jellyfish paintings (E to look at each), then the shaft down (the QTE fall)
export const PAINTINGS = {
    level: 1700,                        // Dad is on this level once he's below this y
    glow: { x: 4950, y: 1912 },         // a dim light over the paintings
    frames: [4616, 4896, 5184, 5480, 5792],
    floorY: 2150,
    labelY: 1912,
    labels: ["EXP. 012 · 1987", "EXP. 047 · 1994", "EXP. 113 · 2003", "EXP. 256 · 2015", "EXP. 404 · 2026"],
    // What Dad says reading each one
    lines: [
        "\"Experiment 12. 1987.\" A jellyfish... in a frame?",
        "\"Experiment 47. 1994.\" Experiments?! So that's where all these jellyfish come from.",
        "\"Experiment 113. 2003.\" They've been growing them for years.",
        "\"Experiment 256. 2015.\" This one looks just like the ones that took Jane.",
        "\"Experiment 404. 2026.\" ...That's this year. I wonder what number Papa is.",
    ],
    edge: 6230,                         // the roof ends: the shaft down to the basement
    shaftMiddle: 6500,                  // falling down the shaft, Dad drifts out to here, clear of
                                        // the ledge partway down its left wall
    lookDownFrom: 5750,                 // nearer the shaft than this, the camera pulls back to show it
    bottomY: 4200,
};

// Scene 7: the basement. The shaft drops Dad onto the bottom floor of the level. Walking left, the
// guard jellyfish fill the big chamber under Papa's floor; with his little fuel he can't get over
// them. The ladder goes up through a hole into the eggs-and-hats room, where the full fuel and the
// Jelly Juice are. With a full tank he flies over the guards, and the green portal opens.
export const BASEMENT = {
    landing: { x: 6500, y: 4216 },      // the bottom of the shaft
    // The ladder: rungs around x 5543-5891, through the hole in the eggs room's floor (x 5496-5912)
    ladder: { x: 5717, halfWidth: 120, top: 3656, bottom: 4280, exitLeft: 5440, exitRight: 5960 },
    eggRoom: { x1: 4150, x2: 6000, floorY: 3656 },
    shelf: { x: 4487 },                 // the brown "door" layer: a shelf of eggs and hats
    cans: { x: 4880, gap: 70 },         // the fuel can and the Jelly Juice can, side by side
    // The guards: a block of jellyfish hovering in the chamber, feet at these heights (every other
    // row shifted left by stagger). Right of them there's room to fly straight up before crossing;
    // above them, room to fly under the fire floor (mind the bump hanging from it at x 2840-2970).
    guards: { columns: [2300, 2700, 3100, 3450], rows: [4165, 4030, 3895], stagger: -90 },
    guardLight: { x: 2900, y: 3700 },
    pastGuards: 2150,                   // left of this (with a full tank), he's got over them
    // The green portal to Jelly Mama, on the shelf left of the guards
    portal: { x: 1280, y: 2947, rx: 128, ry: 208 },
    portalFloorY: 3272,                 // the shelf it stands on
    portalLanding: 1480,                // where he lands coming back out of it
};

// Scene 8: Jelly Papa. The only way up to Papa's room is the tall shaft on the far left (ledges to
// jetpack up), over the top of the wall column, and down onto his floor.
export const PAPA_FIGHT = {
    // Standing on top of the rock at the top of the left shaft (looking down into the room) starts
    // Scene 8; so does landing on Papa's floor, for a player who flies straight past it
    ledgeTop: { x1: 560, x2: 1250, maxY: 820 },
    room: { x1: 1150, x2: 3850, floorFrom: 2380, floorTo: 2700 },
    start: { x: 880, y: 700 },          // the "papa" test start: on top of that rock
    overFire: 1750,                     // flying over the fire to Mum at the end, Dad goes this high
    pan: { x: 2480, y: 2545 },          // Jane's frying pan, in the flames
    mumDrop: { x: 3300 },               // where the overridden drones set Mum down (Ending 3)
    carriersFrom: { x: 2600, y: 250 },  // the drones that come for Mum fly in from up here
    // Ending 2: they carry her over the fire to here (right of Joe on the spit) and drop her in it
    fireDrop: { x: 2650, above: 1750 },
    // The end: Dad jetpacks home through the blue portal he arrived by. The route (his feet), after
    // lifting off: up out of Papa's room, through the gap in its right wall (y 1050-1550), up past
    // the end of the torch hallway, and along it to the portal
    // (checked against the walls for Dad, and for Mum carried in front, from both endings' starts:
    // low through the gap and along the hallway, so their heads clear the rock)
    flightHome: [
        { x: 3450, y: 1650 }, { x: 4000, y: 1530 }, { x: 4500, y: 1300 }, { x: 4650, y: 900 },
        { x: 4800, y: 700 }, { x: 5800, y: 700 }, { x: 6650, y: 690 },
    ],
};
