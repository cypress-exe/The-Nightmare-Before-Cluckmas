import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

// Falling snow across the whole view. Returns the particle emitter (e.g. to setDepth or stop it).
//
//   addSnow(this);                                     // faint background snow (credits)
//   addSnow(this, { alpha: { min: 0.5, max: 0.9 } });  // heavier, brighter snow
export function addSnow(scene, {
    speedY = { min: 14, max: 34 },
    alpha = { min: 0.12, max: 0.4 },
    scale = { min: 0.5, max: 1 },
    frequency = 160, // ms between flakes; lower = heavier snow
} = {}) {
    // Make a tiny round "snowflake" texture once
    if (!scene.textures.exists("snowflake")) {
        const g = scene.make.graphics({}, false);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(4, 4, 4);
        g.generateTexture("snowflake", 8, 8);
        g.destroy();
    }

    return scene.add.particles(0, -8, "snowflake", {
        x: { min: 0, max: VIEW_WIDTH },
        speedY,
        speedX: { min: -8, max: 8 },
        scale: { min: scale.min / 2, max: scale.max / 2 }, // texture is 8px; scale 1 = 4px flake
        alpha,
        lifespan: (VIEW_HEIGHT + 16) / speedY.min * 1000,
        frequency,
        advance: 30000, // start with snow already on screen
    });
}