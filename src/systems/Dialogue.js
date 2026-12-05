import { Input } from "phaser";
import { COLORS, HEX, textStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

const TYPE_SPEED = 45;      // characters per second
const INPUT_GRACE_MS = 150; // ignore clicks/keys right after a line appears (avoids double-skips)

// Dialogue box shown at the bottom of the screen. Lives in UIScene so camera zooms don't affect it.
//
//   await dialogue.say({ name: "Mum", color: "#ffd23f", text: "Hello!" });
//   await dialogue.say({ name: "Photographer", color: "#b9b2c9", text: "Smile!", offscreen: "right" });
//   await dialogue.narrate("Jane just sits there because she is an egg.");
//   dialogue.setPlacement("top");   // move the box to the top of the screen (default "bottom")
//
// Each call resolves when the player advances (click, Space or Enter). The first press while text
// is still typing shows the whole line; the next press continues.
export class Dialogue {
    constructor(scene) {
        this.scene = scene;
        this.active = false;
        this.typing = false;
        this.full_text = "";
        this.shown_chars = 0;
        this.line_started = 0;
        this.resolve_line = null;

        const margin = 18;
        const box_h = 104;
        this.margin = margin;
        this.box = { x: margin, y: VIEW_HEIGHT - margin - box_h, w: VIEW_WIDTH - margin * 2, h: box_h };

        this.root = scene.add.container(0, 0).setDepth(100).setVisible(false);

        const bg = scene.add.graphics();
        bg.fillStyle(HEX.ink, 0.88);
        bg.fillRoundedRect(this.box.x, this.box.y, this.box.w, this.box.h, 10);
        bg.lineStyle(1, 0xb9b2c9, 0.35);
        bg.strokeRoundedRect(this.box.x, this.box.y, this.box.w, this.box.h, 10);

        // Name plate sitting on the top-left edge of the box
        this.name_bg = scene.add.graphics();
        this.name_text = scene.add.text(this.box.x + 28, this.box.y, "", textStyle(18)).setOrigin(0, 0.5);

        this.text = scene.add.text(this.box.x + 24, this.box.y + 24, "", textStyle(21, {
            wordWrap: { width: this.box.w - 48 },
            lineSpacing: 6,
        }));

        // "Continue" marker in the bottom-right corner, shown when the line has finished typing
        this.next_marker = scene.add.triangle(this.box.x + this.box.w - 26, this.box.y + this.box.h - 18,
            0, 0, 14, 0, 7, 10, 0xf4ecd8).setVisible(false);
        scene.tweens.add({ targets: this.next_marker, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });

        // Off-screen speaker hint: a pulsing arrow at the screen edge pointing toward the voice.
        // (Not inside root, so it stays put when the box moves to the top.)
        this.offscreen_arrow = scene.add.container(0, 0).setDepth(100).setVisible(false);
        const arrow = scene.add.triangle(0, 0, 0, 0, 0, 36, 26, 18, 0xf4ecd8).setStrokeStyle(3, HEX.ink);
        this.offscreen_label = scene.add.text(0, 30, "off-screen", textStyle(14, { color: COLORS.mist })).setOrigin(0.5, 0);
        this.offscreen_arrow.add([arrow, this.offscreen_label]);
        scene.tweens.add({ targets: arrow, x: 8, duration: 450, yoyo: true, repeat: -1, ease: "Sine.InOut" });

        this.root.add([bg, this.name_bg, this.name_text, this.text, this.next_marker]);

        // Advance on click / Space / Enter
        scene.input.on("pointerdown", () => this.advance());
        this.keys = scene.input.keyboard.addKeys({
            space: Input.Keyboard.KeyCodes.SPACE,
            enter: Input.Keyboard.KeyCodes.ENTER,
        });
        this.keys.space.on("down", () => this.advance());
        this.keys.enter.on("down", () => this.advance());

        this.type_timer = scene.time.addEvent({
            delay: 1000 / TYPE_SPEED,
            loop: true,
            paused: true,
            callback: () => this.typeNext(),
        });
    }

    // A spoken line. offscreen: "left" | "right" shows an arrow toward an unseen speaker.
    say({ name, color = COLORS.bone, text, offscreen = null }) {
        this.setSpeaker(name, color, offscreen);
        return this.showLine(text, { narration: false });
    }

    // A narration / stage-direction line (no speaker)
    narrate(text) {
        this.setSpeaker(null);
        return this.showLine(text, { narration: true });
    }

    // "bottom" (default) or "top": where the box sits, e.g. "top" when characters stand low on screen
    setPlacement(placement) {
        this.root.y = placement === "top" ? -(this.box.y - this.margin - 14) : 0;
        return this;
    }

    hide() {
        this.root.setVisible(false);
        this.offscreen_arrow.setVisible(false);
        this.active = false;
        this.type_timer.paused = true;
    }

    setSpeaker(name, color, offscreen) {
        this.name_bg.clear();
        this.name_text.setVisible(!!name);
        if (name) {
            this.name_text.setText(offscreen ? `${name}  (off-screen)` : name).setColor(color);
            const w = this.name_text.width + 32;
            this.name_bg.fillStyle(HEX.ink, 1);
            this.name_bg.fillRoundedRect(this.box.x + 12, this.box.y - 16, w, 32, 8);
            this.name_bg.lineStyle(2, Number.parseInt(color.slice(1), 16), 0.9);
            this.name_bg.strokeRoundedRect(this.box.x + 12, this.box.y - 16, w, 32, 8);
        }

        this.offscreen_arrow.setVisible(!!offscreen);
        if (offscreen) {
            const right = offscreen === "right";
            this.offscreen_arrow.setPosition(right ? VIEW_WIDTH - 46 : 46, VIEW_HEIGHT * 0.42);
            this.offscreen_arrow.list[0].setScale(right ? 1 : -1, 1);
            this.offscreen_label.setX(right ? -8 : 8);
        }
    }

    showLine(text, { narration }) {
        // Finish the previous line's promise if something interrupts it
        if (this.resolve_line) this.resolve_line();

        this.text.setFontStyle(narration ? "italic" : "");
        this.text.setColor(narration ? COLORS.mist : COLORS.bone);
        // Pre-wrap the full line so words don't jump to the next line while typing
        this.full_text = this.text.getWrappedText(text).join("\n");
        this.shown_chars = 0;
        this.text.setText("");
        this.next_marker.setVisible(false);
        this.root.setVisible(true);
        this.active = true;
        this.typing = true;
        this.line_started = this.scene.time.now;
        this.type_timer.paused = false;

        return new Promise((resolve) => {
            this.resolve_line = resolve;
        });
    }

    typeNext() {
        if (!this.typing) return;
        this.shown_chars++;
        this.text.setText(this.full_text.slice(0, this.shown_chars));
        if (this.shown_chars >= this.full_text.length) this.finishTyping();
    }

    finishTyping() {
        this.typing = false;
        this.type_timer.paused = true;
        this.text.setText(this.full_text);
        this.next_marker.setVisible(true);
    }

    advance() {
        if (!this.active || this.scene.time.now - this.line_started < INPUT_GRACE_MS) return;
        if (this.typing) {
            this.finishTyping();
            return;
        }
        const resolve = this.resolve_line;
        this.resolve_line = null;
        this.active = false;
        this.next_marker.setVisible(false);
        if (resolve) resolve();
    }
}