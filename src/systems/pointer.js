import { COLORS, HEX, textStyle } from "../fonts";
import { RENDER_SCALE } from "../view";

// A bouncing arrow pointing down at something important, with an optional label over it, drawn in
// the world (it zooms with the camera). It can follow a moving target.
//
//   const pointer = new Pointer(scene, { x, y, label: "Jane", color: "#efe3b0", depth: 41 });
//   const pointer = new Pointer(scene, { target: drone, offsetY: -60 });   // follows the drone
//   pointer.destroy();      // fades out
//
// PLACEHOLDER: the arrow is drawn in code (see ASSETS_TODO.md).
export class Pointer {
    constructor(scene, { x = 0, y = 0, target = null, offsetX = 0, offsetY = 0, label = null,
                         color = COLORS.gold, depth = 41, size = 1 } = {}) {
        this.scene = scene;
        this.target = target;
        this.offsetX = offsetX;
        this.offsetY = offsetY;
        this.container = scene.add.container(x, y).setDepth(depth).setScale(size).setAlpha(0);

        // The arrow: its tip at (0, 0), pointing down
        const fill = parseInt(color.slice(1), 16);
        const g = scene.add.graphics();
        g.fillStyle(fill, 1).lineStyle(2, HEX.ink, 1);
        const shape = [
            { x: 0, y: 0 }, { x: -11, y: -13 }, { x: -4.5, y: -13 }, { x: -4.5, y: -27 },
            { x: 4.5, y: -27 }, { x: 4.5, y: -13 }, { x: 11, y: -13 },
        ];
        g.fillPoints(shape, true).strokePoints(shape, true);
        this.arrow = scene.add.container(0, 0, [g]);
        this.container.add(this.arrow);
        if (label) {
            const text = scene.add.text(0, -32, label, textStyle(13, { color, resolution: RENDER_SCALE * 3 }))
                .setOrigin(0.5, 1);
            this.arrow.add(text);
        }

        scene.tweens.add({ targets: this.container, alpha: 1, duration: 350 });
        this.bounce = scene.tweens.add({ targets: this.arrow, y: -7, duration: 420, ease: "Sine.InOut", yoyo: true, repeat: -1 });
        this.follow();
        if (target) {
            scene.events.on("update", this.follow, this);
        }
    }

    follow() {
        if (!this.target) return;
        this.container.setPosition(this.target.x + this.offsetX, this.target.y + this.offsetY);
    }

    destroy({ fade = 300 } = {}) {
        if (this.destroyed) return;
        this.destroyed = true;
        this.scene.events.off("update", this.follow, this);
        this.scene.tweens.add({
            targets: this.container,
            alpha: 0,
            duration: fade,
            onComplete: () => {
                this.bounce.remove();
                this.container.destroy();
            },
        });
    }
}
