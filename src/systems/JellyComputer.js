import { BlendModes, GameObjects } from "phaser";
import { RENDER_SCALE } from "../view";
import { addLoop, playSound, volumeOf } from "./audio";

// Jelly Mama's art (characters/mama) is in layers: frame, text-panel (BEEP • • BOOP), screen (the
// jellyfish), face (her neutral eyes and mouth), and a face for each mood: face-displeased,
// face-sympathetic, face-sad. Sizes and boxes come from its parts.json.
const OFF_COLOR = 0x17141d;     // a dead screen
const CODE_COLOR = "#7dff9a";   // the 0s and 1s racing across the screen while it thinks
// Her beep for each mood
const BEEPS = {
    neutral: "mama-beep-happy",
    sympathetic: "mama-beep-happy",
    displeased: "mama-beep-angry",
    sad: "mama-beep-sad",
};
const BEEP_GAP = 1500;          // ms: a line straight after a mood beep doesn't beep again
const BOOT_HUM = 2;             // how much louder she hums while she boots (her scream to life)

// A computer like Jelly Mama, positioned by its bottom middle (like Characters), so it stands on
// the floor at y. Starts switched off.
//
//   const mama = new JellyComputer(this, 600, FLOOR_Y, { height: 130 });
//   await mama.bootUp();          // screams to life: flicker, then code racing across the screen
//   mama.setMood("sad");          // "neutral", "displeased", "sympathetic" or "sad"
//   await mama.glitch();          // a burst of static
//
// It has setSpeaking() like a Character, so it can go in a Cutscene's cast: her BEEP BOOP panel
// lights up while she talks. Once she's on she hums, and beeps (in her mood) when she starts a
// line or her face changes.
export class JellyComputer extends GameObjects.Container {
    constructor(scene, x, y, { height = 130 } = {}) {
        super(scene, x, y);
        const manifest = scene.cache.json.get("mama-parts");
        const boxes = Object.fromEntries(manifest.parts.map((part) => [part.name, part.bbox]));
        [this.art_width, this.art_height] = manifest.size;
        const s = height / this.art_height;
        this.art_scale = s;
        this.computer_height = height;
        this.mood = "neutral";
        this.on = false;
        this.beeped_at = -Infinity;

        const layer = (part) => scene.add.image(0, 0, `mama-${part}`).setOrigin(0.5, 1).setScale(s);
        this.frame = layer("frame");
        this.panel = layer("text-panel");
        this.screen = layer("screen");
        this.face = layer("face").setVisible(false);
        // A glowing copy of the panel, pulsing while she talks
        this.panel_glow = layer("text-panel").setBlendMode(BlendModes.ADD).setAlpha(0);

        this.screen_box = this.artBox(boxes.screen);
        this.panel_box = this.artBox(boxes["text-panel"]);

        // The code racing across the screen while it boots
        this.code = scene.add.text(this.screen_box.x + 3, this.screen_box.y + 2, "", {
            fontFamily: '"Courier New", monospace',
            fontSize: "8px",
            color: CODE_COLOR,
            lineSpacing: -1,
            resolution: RENDER_SCALE * 2,
        }).setAlpha(0);
        this.code_columns = Math.floor((this.screen_box.width - 6) / 4.85);
        this.code_rows = Math.floor((this.screen_box.height - 4) / 8.4);

        // Dark covers over the screen and the panel while it's off
        this.screen_cover = this.boxRect(this.screen_box, OFF_COLOR);
        this.panel_cover = this.boxRect(this.panel_box, OFF_COLOR).setAlpha(0.85);

        this.add([this.frame, this.panel, this.panel_glow, this.screen, this.face, this.code, this.screen_cover, this.panel_cover]);
        scene.add.existing(this);
    }

    get displayHeight() {
        return this.computer_height;
    }

    // A box in the art's pixels, in this container's units (view pixels from the bottom middle)
    artBox([x0, y0, x1, y1]) {
        const s = this.art_scale;
        return {
            x: (x0 - this.art_width / 2) * s,
            y: (y0 - this.art_height) * s,
            width: (x1 - x0) * s,
            height: (y1 - y0) * s,
        };
    }

    boxRect(box, color) {
        return this.scene.add.rectangle(box.x, box.y, box.width, box.height, color).setOrigin(0);
    }

    // Screams to life: the screen flickers on, code races across it (with the whole thing shaking
    // from the effort), then her face appears.
    async bootUp() {
        const scene = this.scene;
        const x = this.x;
        // The hum swells up as she boots, and settles once she's done thinking
        this.hum = addLoop(scene, "mama-hum", { volume: 0 });
        if (this.hum) scene.tweens.add({ targets: this.hum, volume: volumeOf("mama-hum", BOOT_HUM), duration: 1200 });
        for (const ms of [70, 90, 60, 160]) {
            this.screen_cover.setAlpha(0.15);
            await this.wait(ms);
            this.screen_cover.setAlpha(1);
            await this.wait(ms * 0.8);
        }
        this.screen_cover.setAlpha(0);
        this.panel_cover.setAlpha(0);
        this.screen.setTint(0x2b3a2e);
        this.code.setAlpha(1);
        const racing = scene.time.addEvent({ delay: 45, loop: true, callback: () => this.scrollCode() });
        const shaking = scene.tweens.add({ targets: this, x: { from: x - 1.3, to: x + 1.3 }, duration: 40, yoyo: true, repeat: -1 });
        const flashing = scene.tweens.add({ targets: this.panel_glow, alpha: { from: 0, to: 0.7 }, duration: 110, yoyo: true, repeat: -1 });
        await this.wait(2200);

        // Done thinking
        if (this.hum) scene.tweens.add({ targets: this.hum, volume: volumeOf("mama-hum"), duration: 900 });
        shaking.remove();
        flashing.remove();
        this.setX(x);
        this.panel_glow.setAlpha(0);
        await this.tween({ targets: this.code, alpha: 0, duration: 300 });
        racing.remove();
        this.screen.clearTint();
        this.on = true;
        this.face.setVisible(true).setScale(this.art_scale * 0.2);
        await this.tween({ targets: this.face, scale: this.art_scale, duration: 350, ease: "Back.Out" });
        // Bobbing gently, like a jellyfish
        scene.tweens.add({ targets: this.face, y: -1.5, duration: 1100, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    }

    // Lines of 0s and 1s, a new one each tick, as if it's scrolling
    scrollCode() {
        const lines = this.code.text ? this.code.text.split("\n") : [];
        let line = "";
        for (let i = 0; i < this.code_columns; i++) line += Math.random() < 0.5 ? "0" : "1";
        lines.push(line);
        while (lines.length > this.code_rows) lines.shift();
        this.code.setText(lines.join("\n"));
    }

    setSpeaking(on) {
        this.speaking_tween?.remove();
        this.speaking_tween = null;
        this.panel_glow.setAlpha(0);
        if (on && this.on) {
            if (this.scene.time.now - this.beeped_at > BEEP_GAP) this.beep();
            this.speaking_tween = this.scene.tweens.add({
                targets: this.panel_glow,
                alpha: { from: 0.05, to: 0.45 },
                duration: 260,
                yoyo: true,
                repeat: -1,
            });
        }
        return this;
    }

    // Swaps her face, with a quick flicker. Returns a promise for when it's done.
    async setMood(mood) {
        if (this.on && mood !== this.mood) {
            this.mood = mood;
            this.beep();
        }
        this.mood = mood;
        const face = mood === "neutral" ? "mama-face" : `mama-face-${mood}`;
        for (const ms of [60, 50]) {
            this.face.setVisible(false);
            await this.wait(ms);
            this.face.setVisible(true);
            await this.wait(ms);
        }
        this.face.setTexture(this.scene.textures.exists(face) ? face : "mama-face");
    }

    beep() {
        this.beeped_at = this.scene.time.now;
        playSound(this.scene, BEEPS[this.mood] ?? BEEPS.neutral);
    }

    // A burst of static: the face flickers, a flash of code, and a shudder
    async glitch(duration = 700) {
        const x = this.x;
        const racing = this.scene.time.addEvent({ delay: 40, loop: true, callback: () => this.scrollCode() });
        const shaking = this.scene.tweens.add({ targets: this, x: { from: x - 1.5, to: x + 1.5 }, duration: 35, yoyo: true, repeat: -1 });
        const steps = Math.round(duration / 70);
        for (let i = 0; i < steps; i++) {
            this.face.setVisible(Math.random() < 0.6).setX((Math.random() - 0.5) * 4);
            this.code.setAlpha(Math.random() < 0.5 ? 0.8 : 0);
            await this.wait(70);
        }
        shaking.remove();
        racing.remove();
        this.setX(x);
        this.face.setVisible(true).setX(0);
        this.code.setAlpha(0);
    }

    wait(ms) {
        return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
    }

    tween(config) {
        return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: resolve }));
    }
}