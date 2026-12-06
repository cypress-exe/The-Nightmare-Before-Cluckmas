import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";
import { HEX } from "../fonts";

// Camera viewfinder overlay: corner brackets and centre focus marks, as if the player is looking
// through the (off-screen) photographer's camera. Lives in UIScene so it doesn't zoom with the scene.
//
//   ui.viewfinder.setVisible(true);
//
// inset: distance of the corner brackets from the screen edge. Kept smaller than the dialogue box's
// margin (18) so the brackets sit outside the box instead of under it.
export class Viewfinder {
    constructor(scene, { inset = 8, length = 48, thickness = 4 } = {}) {
        this.scene = scene;
        this.graphics = scene.add.graphics().setDepth(90).setVisible(false);
        const g = this.graphics;
        const l = inset, r = VIEW_WIDTH - inset, t = inset, b = VIEW_HEIGHT - inset;
        const cx = VIEW_WIDTH / 2, cy = VIEW_HEIGHT / 2;

        const draw = (width, color, alpha) => {
            g.lineStyle(width, color, alpha);
            // Corner brackets
            for (const [x, y, dx, dy] of [[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]]) {
                g.beginPath();
                g.moveTo(x + dx * length, y);
                g.lineTo(x, y);
                g.lineTo(x, y + dy * length);
                g.strokePath();
            }
            // Centre focus marks: small bracketed box with a dot
            const fw = 34, fh = 24, fl = 10;
            for (const [x, y, dx, dy] of [[cx - fw, cy - fh, 1, 1], [cx + fw, cy - fh, -1, 1],
                [cx - fw, cy + fh, 1, -1], [cx + fw, cy + fh, -1, -1]]) {
                g.beginPath();
                g.moveTo(x + dx * fl, y);
                g.lineTo(x, y);
                g.lineTo(x, y + dy * fl);
                g.strokePath();
            }
        };
        draw(thickness + 3, HEX.ink, 0.5);   // dark outline so it shows on snow and sky
        draw(thickness, 0xffffff, 0.9);
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(cx, cy, 2.5);
    }

    setVisible(on) {
        this.scene.tweens.killTweensOf(this.graphics);
        this.graphics.setVisible(on).setAlpha(1);
        return this;
    }

    fadeOut(duration = 600) {
        this.scene.tweens.add({
            targets: this.graphics,
            alpha: 0,
            duration,
            onComplete: () => this.setVisible(false),
        });
    }
}