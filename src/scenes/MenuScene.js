import { Scene } from "phaser";
import { COLORS, HEX, textStyle, titleStyle } from "../fonts";

export class MenuScene extends Scene {
    constructor() {
        super("MenuScene");
    }

    init() {
        this.cameras.main.fadeIn(1000, 0, 0, 0);
    }

    create() {
        const { width, height } = this.scale;
        const center_y = height / 2 - 20;

        // Dim the game behind the menu so the text stands out
        this.add.rectangle(0, 0, width, height, HEX.ink)
            .setAlpha(0.45)
            .setOrigin(0, 0);

        // Dark band behind the title, with thin red trim lines
        this.add.rectangle(0, center_y, width, 190, HEX.ink)
            .setAlpha(0.8)
            .setOrigin(0, 0.5);
        this.add.rectangle(0, center_y - 95, width, 2, HEX.blood).setOrigin(0, 0.5);
        this.add.rectangle(0, center_y + 95, width, 2, HEX.blood).setOrigin(0, 0.5);

        // Logo
        const logo_game = this.add.text(
            width / 2,
            center_y,
            "The Nightmare\nBefore Cluckmas",
            titleStyle(64, { align: "center" })
        )
        logo_game.setOrigin(0.5, 0.5);
        logo_game.postFX.addShine(0.5, 0.2, 5);

        // Dark pill behind the prompt so it reads over the scenery
        this.add.rectangle(width / 2, center_y + 135, 300, 46, HEX.ink)
            .setAlpha(0.75)
            .setStrokeStyle(1, HEX.blood, 0.8);

        const start_msg = this.add.text(
            width / 2,
            center_y + 135,
            "CLICK TO START",
            textStyle(28, { color: COLORS.bone })
        ).setOrigin(0.5, 0.5);

        // Gentle pulse instead of a hard on/off blink
        this.tweens.add({
            targets: start_msg,
            alpha: 0.5,
            duration: 900,
            ease: "Sine.InOut",
            yoyo: true,
            repeat: -1
        });

        // Controls hint
        this.add.text(
            width / 2,
            height - 22,
            "↑ ↓  move     Click / Space  fire     F  fullscreen",
            textStyle(16, { color: COLORS.mist, strokeThickness: 3 })
        ).setOrigin(0.5, 1);

        // Send start-game event when user clicks
        this.input.on("pointerdown", () => {
            this.game.events.emit("start-game");
        });
    }
}