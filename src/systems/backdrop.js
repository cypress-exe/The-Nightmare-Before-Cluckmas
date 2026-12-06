import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

// Adds a scene backdrop (e.g. "outside-house") scaled to cover the whole view, anchored to the
// bottom so the ground stays in view (the top of the sky gets cropped).
// Layers of the same scene line up when added the same way.
export function addBackdrop(scene, key) {
    const image = scene.add.image(VIEW_WIDTH / 2, VIEW_HEIGHT, key).setOrigin(0.5, 1);
    image.setScale(Math.max(VIEW_WIDTH / image.width, VIEW_HEIGHT / image.height));
    return image;
}