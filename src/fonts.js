// Shared colors and text styles so every scene looks consistent.
// Fonts are declared in style.css and loaded in preloader.js before any scene starts.

import { RENDER_SCALE } from "./view";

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
};

// Default body text (Special Elite). Dark outline + shadow keeps it readable on any background.
export const textStyle = (size, extra = {}) => ({
    fontFamily: '"Special Elite", serif',
    fontSize: `${size}px`,
    resolution: RENDER_SCALE, // draw text at the canvas's real detail, not the 960x540 view's
    color: COLORS.bone,
    stroke: COLORS.ink,
    strokeThickness: Math.max(3, Math.round(size / 6)),
    // shadow: { offsetX: 0, offsetY: 2, color: "#000000", blur: 4, stroke: true, fill: true },
    ...extra,
});

// Display text for titles (Tapestry), with a red glow.
export const titleStyle = (size, extra = {}) => ({
    fontFamily: '"Tapestry", serif',
    fontSize: `${size}px`,
    resolution: RENDER_SCALE, // draw text at the canvas's real detail, not the 960x540 view's
    color: COLORS.bone,
    stroke: COLORS.ink,
    strokeThickness: Math.max(4, Math.round(size / 9)),
    // shadow: { offsetX: 0, offsetY: 0, color: "#000000", blur: 4, stroke: true, fill: false },
    ...extra,
});