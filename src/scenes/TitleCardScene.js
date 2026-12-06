import { Scene } from "phaser";
import { COLORS, textStyle, titleStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";

// A black card with a title, e.g. between scenes or as a placeholder for a scene that isn't built yet.
//
//   this.scene.start("TitleCardScene", { title: "Scene 3", subtitle: "Coming soon", next: "SomeScene" });
//
// With `next`, it continues there after a few seconds (or on click / Space / Enter), passing it
// `nextData` if given. Without `next`, it stays on the card. `titleSize` shrinks long titles.
export class TitleCardScene extends Scene {
    constructor() {
        super("TitleCardScene");
    }

    init(data) {
        setupCamera(this);
        this.card = data;
    }

    create() {
        const { title, subtitle = "", next = null, nextData = undefined, hold = 2600, titleSize = 64 } = this.card;
        this.cameras.main.setBackgroundColor(COLORS.ink);

        this.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 18, title, titleStyle(titleSize, { color: COLORS.gold }))
            .setOrigin(0.5, 1);
        this.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 10, subtitle, textStyle(22, { color: COLORS.mist }))
            .setOrigin(0.5, 0);

        this.cameras.main.fadeIn(700, 0, 0, 0);
        if (!next) return;

        let leaving = false;
        const leave = () => {
            if (leaving) return;
            leaving = true;
            this.cameras.main.fadeOut(600, 0, 0, 0);
            this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start(next, nextData));
        };
        this.time.delayedCall(hold, leave);
        this.time.delayedCall(700, () => {
            this.input.once("pointerdown", leave);
            this.input.keyboard.once("keydown-SPACE", leave);
            this.input.keyboard.once("keydown-ENTER", leave);
        });
    }
}