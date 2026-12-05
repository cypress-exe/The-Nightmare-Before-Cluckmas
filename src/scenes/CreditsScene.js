import { Scene } from "phaser";
import { COLORS, HEX, textStyle, titleStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";

// Placeholder credits: replace the lorem ipsum with real names/roles.
const CREDITS = [
    { heading: "Created By", names: ["Lorem Ipsum", "Dolor Sit", "Amet Consectetur"] },
    { heading: "Programming", names: ["Adipiscing Elit", "Sed Do Eiusmod"] },
    { heading: "Art & Animation", names: ["Tempor Incididunt", "Ut Labore"] },
    { heading: "Music & Sound", names: ["Et Dolore Magna", "Aliqua Enim"] },
    { heading: "Special Thanks", names: ["Minim Veniam", "Quis Nostrud", "Exercitation Ullamco", "Laboris Nisi"] },
];

// Scroll speed in pixels per second. 60 = one pixel per frame at 60 FPS, which looks smoothest.
const SCROLL_SPEED = 60;

export class CreditsScene extends Scene {
    credits = null;
    scroll_end_y = 0;
    finished = false;
    leaving = false;
    music = null;

    constructor() {
        super("CreditsScene");
    }

    init() {
        setupCamera(this);
        this.cameras.main.fadeIn(1000, 0, 0, 0);
        this.finished = false;
        this.leaving = false;
    }

    create() {
        const width = VIEW_WIDTH, height = VIEW_HEIGHT;

        // Dark backdrop
        this.cameras.main.setBackgroundColor(HEX.ink);
        this.createSnow();

        // Build the credits as one tall column inside a container, then scroll the container.
        this.credits = this.add.container(width / 2, 0);
        let y = 0;
        const add_line = (text_object, gap_after) => {
            text_object.setOrigin(0.5, 0);
            text_object.y = y;
            this.credits.add(text_object);
            y += text_object.height + gap_after;
            return text_object;
        };

        add_line(this.add.text(0, 0, "The Nightmare\nBefore Cluckmas", titleStyle(56, { align: "center" })), 70);
        for (const section of CREDITS) {
            add_line(this.add.text(0, 0, section.heading.toUpperCase(), textStyle(18, { color: COLORS.gold, letterSpacing: 4 })), 10);
            for (const name of section.names) {
                add_line(this.add.text(0, 0, name, textStyle(28)), 6);
            }
            y += 50;
        }
        y += 60;
        const thanks = add_line(this.add.text(0, 0, "Thanks for playing!", titleStyle(44)), 0);

        // Start just below the screen, and stop once "Thanks for playing!" reaches the middle.
        this.credits.y = height + 20;
        this.scroll_end_y = Math.round(height / 2 - (thanks.y + thanks.height / 2));

        // Fade the credits out at the top and bottom edges of the screen.
        // The bottom has a solid strip so the "click to play again" prompt never overlaps names.
        const fade_height = 90;
        const prompt_strip = 44;
        const edges = this.add.graphics();
        edges.fillGradientStyle(HEX.ink, HEX.ink, HEX.ink, HEX.ink, 1, 1, 0, 0);
        edges.fillRect(0, 0, width, fade_height);
        edges.fillGradientStyle(HEX.ink, HEX.ink, HEX.ink, HEX.ink, 0, 0, 1, 1);
        edges.fillRect(0, height - prompt_strip - fade_height, width, fade_height);
        edges.fillStyle(HEX.ink, 1);
        edges.fillRect(0, height - prompt_strip, width, prompt_strip);

        const restart_msg = this.add.text(
            width / 2,
            height - 12,
            "Click to play again",
            textStyle(18, { color: COLORS.mist, strokeThickness: 3 })
        ).setOrigin(0.5, 1).setAlpha(0);

        // Credits music, faded in
        this.music = this.sound.add("credits-music", { volume: 0 });
        this.music.play();
        this.tweens.add({ targets: this.music, volume: 0.6, duration: 2000 });
        // Sounds belong to the whole game, not the scene, so stop it ourselves when leaving.
        this.events.once("shutdown", () => {
            this.music.stop();
            this.music.destroy();
        });

        // Click to restart (after a short delay so a stray click doesn't skip the credits)
        this.time.delayedCall(1000, () => {
            this.tweens.add({ targets: restart_msg, alpha: 1, duration: 600 });
            this.input.once("pointerdown", () => this.restart());
        });
    }

    createSnow() {
        const width = VIEW_WIDTH, height = VIEW_HEIGHT;

        // Make a tiny round "snowflake" texture once
        if (!this.textures.exists("snowflake")) {
            const g = this.make.graphics({}, false);
            g.fillStyle(0xffffff, 1);
            g.fillCircle(2, 2, 2);
            g.generateTexture("snowflake", 4, 4);
            g.destroy();
        }

        // Slow, faint snowfall behind the credits
        this.add.particles(0, -8, "snowflake", {
            x: { min: 0, max: width },
            speedY: { min: 14, max: 34 },
            speedX: { min: -8, max: 8 },
            scale: { min: 0.5, max: 1 },
            alpha: { min: 0.12, max: 0.4 },
            lifespan: (height + 16) / 14 * 1000,
            frequency: 160,
            advance: 30000, // start with snow already on screen
        });
    }

    restart() {
        if (this.leaving) return;
        this.leaving = true;
        this.tweens.add({ targets: this.music, volume: 0, duration: 800 });
        this.cameras.main.fadeOut(800, 0, 0, 0);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("MenuScene");
        });
    }

    update(time, delta) {
        if (this.finished) return;

        this.credits.y -= SCROLL_SPEED * delta / 1000;
        if (this.credits.y <= this.scroll_end_y) {
            this.credits.y = this.scroll_end_y;
            this.finished = true;
        }
    }
}