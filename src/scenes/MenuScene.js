import { Scene, Textures } from "phaser";
import { COLORS, HEX, textStyle, titleStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";
import { stopMusic } from "../systems/audio";

export class MenuScene extends Scene {
    constructor() {
        super("MenuScene");
    }

    init() {
        setupCamera(this);
        this.cameras.main.fadeIn(1000, 0, 0, 0);
    }

    create() {
        // Whatever was playing when the last run ended (e.g. Jellyfish Central's music after dying)
        stopMusic();
        const width = VIEW_WIDTH, height = VIEW_HEIGHT;
        const center_y = height / 2 - 20;

        // Backdrop: the outside-house scene, scaled to cover the screen and anchored to the bottom
        // so the ground stays in view. Smooth filtering because it's hand-drawn, not pixel art.
        const backdrop = this.add.image(width / 2, height, "outside-house").setOrigin(0.5, 1);
        backdrop.texture.setFilter(Textures.FilterMode.LINEAR);
        backdrop.setScale(Math.max(width / backdrop.width, height / backdrop.height));

        // Dim the backdrop so the text stands out
        this.add.rectangle(0, 0, width, height, HEX.ink)
            .setAlpha(0.5)
            .setOrigin(0, 0);

        // Dark band behind the title, with thin red trim lines
        this.add.rectangle(0, center_y, width, 190, HEX.ink)
            .setAlpha(0.8)
            .setOrigin(0, 0.5);
        // this.add.rectangle(0, center_y - 95, width, 2, HEX.blood).setOrigin(0, 0.5);
        // this.add.rectangle(0, center_y + 95, width, 2, HEX.blood).setOrigin(0, 0.5);

        // Logo
        const logo_game = this.add.text(
            width / 2,
            center_y,
            "The Nightmare\nBefore Cluckmas",
            titleStyle(64, { align: "center" })
        )
        logo_game.setOrigin(0.5, 0.5);

        // Dark pill behind the prompt so it reads over the scenery
        this.add.rectangle(width / 2, center_y + 135, 300, 46, HEX.ink)
            .setAlpha(0.75)
            // .setStrokeStyle(1, HEX.blood, 0.8);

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
            "F  fullscreen",
            textStyle(16, { color: COLORS.mist, strokeThickness: 3 })
        ).setOrigin(0.5, 1);

        // Click to start: fade out, then go to the first scene
        this.input.once("pointerdown", () => {
            this.cameras.main.fadeOut(800, 0, 0, 0);
            this.cameras.main.once("camerafadeoutcomplete", () => {
                this.scene.start("InsideHouseScene");
            });
        });
    }
}