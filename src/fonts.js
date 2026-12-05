// Shared colors and text styles so every scene looks consistent.
// Fonts are declared in style.css and loaded in preloader.js before any scene starts.

export const COLORS = {
    bone: "#f4ecd8",      // main text: warm off-white, easier on the eyes than pure white
    mist: "#b9b2c9",      // secondary text / hints
    ink: "#07060b",       // outlines and backdrops
    blood: "#c8102e",     // accent red
    ember: "#ff6b5a",     // warning red that still reads on dark backgrounds
    gold: "#e9b949",      // headings
};

// Same palette as numbers, for rectangles/graphics/tints.
export const HEX = {
    ink: 0x07060b,
    blood: 0xc8102e,
    ember: 0xff6b5a,
};

// Default body text (Special Elite). Dark outline + shadow keeps it readable on any background.
export const textStyle = (size, extra = {}) => ({
    fontFamily: '"Special Elite", serif',
    fontSize: `${size}px`,
    color: COLORS.bone,
    stroke: COLORS.ink,
    strokeThickness: Math.max(3, Math.round(size / 6)),
    shadow: { offsetX: 0, offsetY: 2, color: "#000000", blur: 4, stroke: true, fill: true },
    ...extra,
});

// Display text for titles (Tapestry), with a red glow.
export const titleStyle = (size, extra = {}) => ({
    fontFamily: '"Tapestry", serif',
    fontSize: `${size}px`,
    color: COLORS.bone,
    stroke: "#2a0610",
    strokeThickness: Math.max(4, Math.round(size / 9)),
    shadow: { offsetX: 0, offsetY: 0, color: COLORS.blood, blur: 18, stroke: true, fill: false },
    padding: { x: 12, y: 12 }, // room for the glow so it doesn't get clipped
    ...extra,
});