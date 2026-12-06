import { BlendModes } from "phaser";
import { visibilityPolygon } from "./visibility";

// Darkness with line of sight, plus fog over what Dad hasn't seen yet.
//
//   const lighting = new Lighting(this, grid, { width, height, depth: 40 });
//   lighting.addLight({ follow: dad, offsetY: -45, radius: 300 });       // moves with Dad
//   lighting.addLight({ x: 1330, y: 86, radius: 200, glow: 0xff9a3c });  // a torch (doesn't move)
//   lighting.setSight({ follow: dad, offsetY: -45, radius: 520 });       // what he can see clears the fog
//   lighting.reveal(x, y, radius);                                        // e.g. a cutscene shows a room
//   lighting.revealAll();                                                 // no fog anywhere
//   const portal = lighting.addLight({ x, y, on: false }); ... lighting.setLightOn(portal, true);
//
// Three layers, back to front:
//   - Coloured glows (additive) around torches, fire and portals, under the darkness.
//   - Darkness: a texture covering the camera's view, filled near-black, with each light's lit area
//     erased out of it. A light's lit area is what its rays reach before hitting a wall
//     (visibility.js), so walls cast shadows and corners stay dark.
//   - Fog: a texture covering the whole level, fully black, that gets erased wherever Dad has had
//     line of sight. So a torch or the fire can't show a room he hasn't looked into yet, and
//     places he's been stay visible (dark, but not black).
//
// Getting it clean:
//   - Brightness falls off with distance in rings (drawBands), so the falloff is a true circle. One
//     triangle per ray would smear the brightness between neighbouring rays of very different
//     lengths, giving streaks and odd edges.
//   - Lights that don't move are drawn once into a level-sized texture ("baked") and copied in each
//     frame, so their edges can't shimmer.
//   - The darkness texture is one texel per world unit, and its position is snapped to whole world
//     units, so its pixels stay put as the camera glides instead of crawling and flickering.
//   - Flicker only changes the glows' brightness (smoothly), never the shape of the light.
const VIEW_COVER = { width: 1440, height: 810 };   // world units: more than the widest camera view
const FOG_TEXEL = 2;                                // world units per fog texel
const GLOW_TEXTURE = "lighting-glow";
const BANDS = 12;                                   // rings per light, for a smooth round falloff

let bakedCount = 0;

export class Lighting {
    constructor(scene, grid, { width, height, depth = 40, darkness = 0.9, color = 0x07030c } = {}) {
        this.scene = scene;
        this.grid = grid;
        this.darkness = darkness;
        this.color = color;
        this.lights = [];       // { x, y, radius, intensity, follow, offsetX, offsetY, glowImage, ... }
        this.sight = null;
        this.lastSight = null;

        this.dark = scene.add.renderTexture(0, 0, VIEW_COVER.width, VIEW_COVER.height)
            .setOrigin(0)
            .setDepth(depth);
        this.fog = scene.add.renderTexture(0, 0, Math.ceil(width / FOG_TEXEL), Math.ceil(height / FOG_TEXEL))
            .setOrigin(0)
            .setDisplaySize(Math.ceil(width / FOG_TEXEL) * FOG_TEXEL, Math.ceil(height / FOG_TEXEL) * FOG_TEXEL)
            .setDepth(depth + 1);
        this.fog.fill(0x000000, 1);

        // Every static light, drawn once into a level-sized texture
        this.bakedKey = `lighting-baked-${bakedCount++}`;
        this.baked = scene.textures.addDynamicTexture(this.bakedKey, Math.ceil(width), Math.ceil(height));
        this.bakeNeeded = true;

        this.brush = scene.make.graphics({ add: false });
        makeGlowTexture(scene);

        scene.events.on("postupdate", this.update, this);
        scene.events.once("shutdown", () => {
            scene.events.off("postupdate", this.update, this);
            scene.textures.remove(this.bakedKey);
        });
    }

    // A light. Give { x, y } for one that stays put (it's baked), or { follow, offsetX, offsetY } for
    // one that moves. radius: how far it reaches. intensity: 0..1, how fully it clears the dark at
    // its centre. glow: colour of a soft additive tint around it (flicker: 0..1 makes that tint waver).
    addLight({ x = 0, y = 0, follow = null, offsetX = 0, offsetY = 0, radius = 250, intensity = 1,
               glow = null, glowAlpha = 0.35, flicker = 0, on = true } = {}) {
        const light = { x, y, follow, offsetX, offsetY, radius, intensity, glowAlpha, flicker, on,
                        seed: Math.random() * 1000, glowImage: null, polygon: null, at: null };
        if (glow !== null) {
            light.glowImage = this.scene.add.image(x, y, GLOW_TEXTURE)
                .setBlendMode(BlendModes.ADD)
                .setTint(glow)
                .setAlpha(glowAlpha)
                .setDisplaySize(radius * 1.4, radius * 1.4)
                .setDepth(this.dark.depth - 1)
                .setVisible(on);
        }
        this.lights.push(light);
        if (!follow) this.bakeNeeded = true;
        return light;
    }

    // Turns a light on or off (e.g. a portal opening)
    setLightOn(light, on) {
        if (light.on === on) return;
        light.on = on;
        light.glowImage?.setVisible(on);
        if (!light.follow) this.bakeNeeded = true;
    }

    // What Dad can see clears the fog as he goes
    setSight({ follow, offsetX = 0, offsetY = 0, radius = 520 }) {
        this.sight = { follow, offsetX, offsetY, radius };
        this.lastSight = null;
    }

    // Clears the fog over everything visible from (x, y) within radius
    reveal(x, y, radius) {
        const polygon = visibilityPolygon(this.grid, x, y, radius, { rays: 360, bleed: 6 });
        const brush = this.brush.clear();
        const s = 1 / FOG_TEXEL;
        // Fully clear most of the way out, fading at the far edge so the fog line isn't a hard circle
        drawBands(brush, polygon, x, y, radius, (d) => (d < radius * 0.75 ? 1 : 1 - (d - radius * 0.75) / (radius * 0.25)),
            (px) => px * s, (py) => py * s, 4);
        this.fog.erase(brush);
    }

    // Clear the fog everywhere
    revealAll() {
        this.fog.clear();
        this.lastSight = null;
    }

    // Forget what's been seen (fog everywhere again)
    resetFog() {
        this.fog.clear().fill(0x000000, 1);
        this.lastSight = null;
    }

    position(light) {
        if (!light.follow) return { x: light.x, y: light.y };
        return { x: light.follow.x + light.offsetX, y: light.follow.y + light.offsetY };
    }

    bake() {
        this.bakeNeeded = false;
        this.baked.clear();
        const brush = this.brush.clear();
        for (const light of this.lights) {
            if (light.follow || !light.on) continue;
            const polygon = visibilityPolygon(this.grid, light.x, light.y, light.radius, { rays: 720, bleed: 3 });
            drawBands(brush, polygon, light.x, light.y, light.radius, falloff(light), (px) => px, (py) => py);
        }
        this.baked.draw(brush);
    }

    update(time) {
        if (this.bakeNeeded) this.bake();

        // Fog: clear whatever Dad can see from where he is now (only when he's moved a little)
        if (this.sight) {
            const s = this.sight;
            const x = s.follow.x + s.offsetX;
            const y = s.follow.y + s.offsetY;
            if (!this.lastSight || Math.abs(x - this.lastSight.x) + Math.abs(y - this.lastSight.y) > 3) {
                this.reveal(x, y, s.radius);
                this.lastSight = { x, y };
            }
        }

        // Darkness over the camera's view, snapped to whole world units so its texels don't crawl
        const view = this.scene.cameras.main.worldView;
        const left = Math.floor(view.centerX - VIEW_COVER.width / 2);
        const top = Math.floor(view.centerY - VIEW_COVER.height / 2);
        this.dark.setPosition(left, top);
        this.dark.clear().fill(this.color, this.darkness);
        this.dark.erase(this.bakedKey, -left, -top);

        const brush = this.brush.clear();
        for (const light of this.lights) {
            const { x, y } = this.position(light);
            if (light.glowImage) {
                // Smooth waver: two slow waves out of step (no random jumps, so no strobing)
                const wobble = light.flicker
                    ? 1 - light.flicker * (0.5 + 0.3 * Math.sin(time / 170 + light.seed) + 0.2 * Math.sin(time / 67 + light.seed * 2))
                    : 1;
                light.glowImage.setPosition(x, y).setAlpha(light.glowAlpha * wobble);
            }
            if (!light.follow || !light.on) continue;
            // Moving lights: only recompute the lit area when the light has actually moved
            if (!light.at || Math.abs(x - light.at.x) > 0.25 || Math.abs(y - light.at.y) > 0.25) {
                light.polygon = visibilityPolygon(this.grid, x, y, light.radius, { rays: 540, bleed: 3 });
                light.at = { x, y };
            }
            drawBands(brush, light.polygon, x, y, light.radius, falloff(light), (px) => px - left, (py) => py - top);
        }
        this.dark.erase(brush);
    }
}

// How strongly a light clears the dark at distance d: full near the light, easing off to nothing
function falloff({ intensity, radius }) {
    return (d) => {
        const t = Math.min(1, d / radius);
        return intensity * (1 - t * t) ** 1.5;
    };
}

// Draws a light's lit area as rings: for each pair of neighbouring rays, a strip of quads at
// distances 0, r/BANDS, 2r/BANDS... each cut short where its ray hit a wall. Each vertex gets the
// brightness for its own distance, so the fade is round, and walls give clean edges.
// tx/ty convert world positions to the target texture's pixels.
function drawBands(brush, polygon, x, y, radius, strength, tx, ty, bands = BANDS) {
    const count = polygon.length;
    const step = radius / bands;
    // Precompute each ray's direction
    const dirs = polygon.map((p) => (p.d > 0 ? { dx: (p.x - x) / p.d, dy: (p.y - y) / p.d, d: p.d } : { dx: 0, dy: 0, d: 0 }));
    const cx = tx(x);
    const cy = ty(y);
    const point = (ray, r) => {
        const d = Math.min(r, ray.d);
        return { x: tx(x + ray.dx * d), y: ty(y + ray.dy * d), a: strength(d) };
    };
    for (let i = 0; i < count; i++) {
        const a = dirs[i];
        const b = dirs[(i + 1) % count];
        const reach = Math.max(a.d, b.d);
        let innerA = { x: cx, y: cy, a: strength(0) };
        let innerB = innerA;
        for (let k = 1; k <= bands; k++) {
            const r = k * step;
            const outerA = point(a, r);
            const outerB = point(b, r);
            // Two triangles per quad: (innerA, outerA, innerB) and (innerB, outerA, outerB)
            triangle(brush, innerA, outerA, innerB);
            triangle(brush, innerB, outerA, outerB);
            innerA = outerA;
            innerB = outerB;
            if (r >= reach) break;   // both rays have ended: nothing further out
        }
    }
}

function triangle(brush, p0, p1, p2) {
    // Skip slivers with (almost) no area
    const area = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y);
    if (Math.abs(area) < 0.01) return;
    // Vertex alphas: the first point gets the top-left value, the second top-right, the third bottom-left
    brush.fillGradientStyle(0xffffff, 0xffffff, 0xffffff, 0xffffff, p0.a, p1.a, p2.a, p2.a);
    brush.fillTriangle(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y);
}

// A soft white dot, fading to nothing at its edge (tinted per light)
function makeGlowTexture(scene) {
    if (scene.textures.exists(GLOW_TEXTURE)) return;
    const size = 128;
    const canvas = scene.textures.createCanvas(GLOW_TEXTURE, size, size);
    const ctx = canvas.getContext();
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    canvas.refresh();
}
