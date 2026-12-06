import { COLORS, textStyle } from "../fonts";
import { VIEW_WIDTH } from "../view";

// A one-line instruction at the top of the screen, e.g. "Walk Dad to the front door".
// Starts hidden.
//
//   const hint = new Hint(this, "Walk Dad to the door   ( ← →  /  A D )");
//   hint.show();
export class Hint {
    constructor(scene, text) {
        this.scene = scene;
        this.text = scene.add.text(VIEW_WIDTH / 2, 36, text, textStyle(18, { color: COLORS.bone }))
            .setOrigin(0.5, 0.5)
            .setDepth(60)
            .setAlpha(0);
    }

    show() {
        this.scene.tweens.add({ targets: this.text, alpha: 1, duration: 600 });
    }

    hide() {
        this.scene.tweens.add({ targets: this.text, alpha: 0, duration: 300 });
    }

    setText(text) {
        this.text.setText(text);
        return this;
    }

    // For a hint made on another scene (e.g. the UI overlay): remove it when you're done
    destroy() {
        this.scene.tweens.killTweensOf(this.text);
        this.text.destroy();
    }
}