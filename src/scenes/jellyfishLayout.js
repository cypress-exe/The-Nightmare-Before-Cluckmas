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
// holds SPACE all the way down (see jetpackPhysics.js).
export const FULL_FUEL = 6;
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
