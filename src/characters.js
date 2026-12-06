// Who's who: names and theme colours (the dialogue box outline and "Name:" use them).
// Character art lives in public/assets/characters/<key>/ (exported by tools/export_paint.py).

export const CHARACTERS = {
    dad: { name: "Dad", color: "#ff5a4f" },   // main character: red, like his wattle
    mum: { name: "Mum", color: "#ffd23f" },
    joe: { name: "Joe", color: "#8f9bff" },
    jane: { name: "Jane", color: "#efe3b0" },
    mama: { name: "Jelly Mama", color: "#c9bff0" },
    papa: { name: "Papa", color: "#9ad8ec" },
    drone: { name: "Drone", color: "#ffb35a" },
};

// Voices that have no art (e.g. someone off-screen). Same shape as CHARACTERS.
export const VOICES = {
    photographer: { name: "Photographer", color: "#b9b2c9" },
};

export function speakerInfo(key) {
    const info = CHARACTERS[key] || VOICES[key];
    if (!info) {
        throw new Error(`Unknown speaker "${key}". Add it to CHARACTERS or VOICES in src/characters.js`);
    }
    return info;
}

// Parts that swing when a character walks (rotated around the top of the part, i.e. the hip).
export const LEG_PARTS = ["leg-back", "leg-front"];