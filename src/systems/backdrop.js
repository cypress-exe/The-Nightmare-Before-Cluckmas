import { BlendModes, Geom } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";
import { addSnow } from "./snow";

// Adds a scene backdrop (e.g. "outside-house") scaled to cover the whole view, anchored to the
// bottom so the ground stays in view (the top of the sky gets cropped).
// Layers of the same scene line up when added the same way.
//
// mirrorEdges: also put mirrored copies just past the left and right edges, so a camera shake
// shows more of the scene instead of black.
export function addBackdrop(scene, key, { mirrorEdges = false } = {}) {
    const image = scene.add.image(VIEW_WIDTH / 2, VIEW_HEIGHT, key).setOrigin(0.5, 1);
    image.setScale(Math.max(VIEW_WIDTH / image.width, VIEW_HEIGHT / image.height));
    if (mirrorEdges) {
        for (const side of [-1, 1]) {
            scene.add.image(image.x + side * image.displayWidth, image.y, key)
                .setOrigin(0.5, 1)
                .setScale(image.scaleX)
                .setFlipX(true);
        }
    }
    return image;
}

// A rectangle given in a backdrop's art pixels (e.g. from a layers.json bbox), in view pixels
export function artRect(backdrop, { x, y, width, height }) {
    const s = backdrop.scaleX;
    const left = backdrop.x - backdrop.displayWidth * backdrop.originX;
    const top = backdrop.y - backdrop.displayHeight * backdrop.originY;
    return new Geom.Rectangle(left + x * s, top + y * s, width * s, height * s);
}

// The snowy street outside the family's house (Scenes 1, 2 and 4): backdrop, twinkling tree lights
// and falling snow in front of everything.
export function addOutsideHouse(scene) {
    // Extra snow below the backdrop, so a camera shake never shows past its bottom edge
    scene.add.rectangle(VIEW_WIDTH / 2, VIEW_HEIGHT, VIEW_WIDTH * 3, 120, 0xffffff).setOrigin(0.5, 0);
    addBackdrop(scene, "outside-house", { mirrorEdges: true });

    // Make the tree lights twinkle by pulsing a glowing copy of the lights layer
    const lights = addBackdrop(scene, "outside-house-lights").setBlendMode(BlendModes.ADD).setAlpha(0);
    scene.tweens.add({ targets: lights, alpha: 0.8, duration: 900, yoyo: true, repeat: -1, ease: "Sine.InOut" });

    addSnow(scene, { alpha: { min: 0.45, max: 0.95 }, scale: { min: 0.6, max: 1.4 }, frequency: 45 }).setDepth(10);
}