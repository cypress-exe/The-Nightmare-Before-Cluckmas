import { Input } from "phaser";
import { COLORS, HEX, textStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

const TYPE_SPEED = 45;      // characters per second
const INPUT_GRACE_MS = 50;  // ignore clicks/keys right after a line appears (avoids double-skips)
const FONT_SIZE = 21;
const LINE_SPACING = 6;
const PADDING = 24;         // inside the box, around the text
const MAX_LINES = 2;        // lines that fit in the box; a longer line continues on another page
const DEFAULT_FONT = '"Special Elite", serif';

// Voices with their own lettering, e.g. Jelly Mama the computer: cs.say("mama", "...", { voice: "computer" })
const VOICE_STYLES = {
    computer: { fontFamily: '"Courier New", monospace' },
    robotic: { fontFamily: '"Courier New", monospace', typeSpeed: 16 },  // way more robotic: slow and deliberate
    quiet: { typeSpeed: 20 },   // a computer dropping the robot voice: the normal lettering, typed slowly
};

// Colours: the box outline and "Name:" are the speaker's colour (see src/characters.js). Everything
// spoken is bone; narration and the options you're not pointing at are mist.

// Dialogue box shown at the bottom (or top) of the screen. Lives in UIScene so camera zooms don't
// affect it. A spoken line reads "Mum: Hello!", with "Mum:" and the box outline in the speaker's color.
//
//   await dialogue.say({ name: "Mum", color: "#ffd23f", text: "Hello!" });
//   await dialogue.narrate("Jane just sits there because she is an egg.");
//   dialogue.setPlacement("top");   // move the box to the top of the screen (default "bottom")
//   const picked = await dialogue.choose({ name: "Dad", color, options: ["Yes", "No"] });  // -> 0 or 1
//
// Each call resolves when the player advances (click, Space or Enter). The first press while text
// is still typing shows the whole line; the next press continues. A line too long for the box is
// shown a page at a time. In a choice, ↑ ↓ / W S (or the
// mouse) pick an option, and click / Space / Enter chooses it.
export class Dialogue {
    constructor(scene) {
        this.scene = scene;
        this.active = false;
        this.typing = false;
        this.lines = [];            // the current line, word-wrapped
        this.total_chars = 0;
        this.shown_chars = 0;
        this.line_started = 0;
        this.resolve_line = null;
        this.auto_advance = null;
        this.auto_timer = null;
        this.hide_timer = null;

        const margin = 18;
        const box_h = 104;
        this.margin = margin;
        this.box = { x: margin, y: VIEW_HEIGHT - margin - box_h, w: VIEW_WIDTH - margin * 2, h: box_h };
        this.text_width = this.box.w - PADDING * 2;

        this.root = scene.add.container(0, 0).setDepth(100).setVisible(false);
        this.bg = scene.add.graphics();

        // A Text object can only have one color, so a line is made of three:
        //   [name:] [first line of dialogue.....................]
        //   [the rest of the dialogue, wrapped at the full width ]
        const x = this.box.x + PADDING;
        const y = this.box.y + PADDING;
        this.name_text = scene.add.text(x, y, "", textStyle(FONT_SIZE));
        this.first_line = scene.add.text(x, y, "", textStyle(FONT_SIZE));
        this.rest = scene.add.text(x, y, "", textStyle(FONT_SIZE, { lineSpacing: LINE_SPACING }));
        this.rest.setY(y + this.measureLineHeight() + LINE_SPACING);

        // "Continue" marker in the bottom-right corner, shown when the line has finished typing
        this.next_marker = scene.add.triangle(this.box.x + this.box.w - 26, this.box.y + this.box.h - 18,
            0, 0, 14, 0, 7, 10, 0xf4ecd8).setVisible(false);
        scene.tweens.add({ targets: this.next_marker, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });

        // Choices: one Text per option (made as needed), with a marker by the selected one
        this.line_height = this.measureLineHeight();
        this.option_texts = [];
        this.choice_marker = scene.add.triangle(0, 0, 0, 0, 0, 12, 9, 6, 0xf4ecd8).setOrigin(0, 0.5).setVisible(false);
        this.choosing = null;   // { count, selected, color, resolve } while the player picks

        this.root.add([this.bg, this.name_text, this.first_line, this.rest, this.next_marker, this.choice_marker]);

        // For measuring words while wrapping
        this.measure_ctx = document.createElement("canvas").getContext("2d");

        // Advance on click / Space / Enter
        scene.input.on("pointerdown", () => this.advance());
        this.keys = scene.input.keyboard.addKeys({
            space: Input.Keyboard.KeyCodes.SPACE,
            enter: Input.Keyboard.KeyCodes.ENTER,
        });
        this.keys.space.on("down", () => this.advance());
        this.keys.enter.on("down", () => this.advance());
        const choice_keys = scene.input.keyboard.addKeys({
            up: Input.Keyboard.KeyCodes.UP,
            down: Input.Keyboard.KeyCodes.DOWN,
            w: Input.Keyboard.KeyCodes.W,
            s: Input.Keyboard.KeyCodes.S,
        });
        choice_keys.up.on("down", () => this.moveChoice(-1));
        choice_keys.w.on("down", () => this.moveChoice(-1));
        choice_keys.down.on("down", () => this.moveChoice(1));
        choice_keys.s.on("down", () => this.moveChoice(1));

        this.type_timer = scene.time.addEvent({
            delay: 1000 / TYPE_SPEED,
            loop: true,
            paused: true,
            callback: () => this.typeNext(),
        });
    }

    // A spoken line. autoAdvance: ms to wait after the line finishes typing, then continue without
    // input (e.g. for a line that gets cut off). voice: a lettering from VOICE_STYLES.
    say({ name, color = COLORS.bone, text, autoAdvance = null, voice = null }) {
        this.setSpeaker(name, color);
        return this.showLine(text, { narration: false, autoAdvance, voice });
    }

    // The player picks what the speaker says: resolves with the index of the chosen option.
    // Fits two (at most three) short options.
    choose({ name, color = COLORS.bone, options }) {
        this.auto_timer?.remove();
        this.hide_timer?.remove();
        if (this.resolve_line) this.resolve_line();
        this.resolve_line = null;
        this.more = null;
        this.typing = false;
        this.type_timer.paused = true;

        this.setSpeaker(name, color);
        this.first_line.setText("");
        this.rest.setText("");
        this.next_marker.setVisible(false);

        // The options are listed after "Name:", one per line, with room for the marker
        const x = this.name_text.x + (name ? this.name_text.width + 30 : 18);
        options.forEach((label, i) => {
            let text = this.option_texts[i];
            if (!text) {
                text = this.scene.add.text(0, 0, "", textStyle(FONT_SIZE)).setInteractive({ useHandCursor: true });
                text.on("pointerover", () => this.selectChoice(i));
                this.root.add(text);
                this.option_texts[i] = text;
            }
            text.setText(label).setPosition(x, this.box.y + PADDING + i * (this.line_height + LINE_SPACING)).setVisible(true);
        });
        this.option_texts.slice(options.length).forEach((t) => t.setVisible(false));

        this.root.setVisible(true);
        this.active = true;
        this.line_started = this.scene.time.now;
        return new Promise((resolve) => {
            this.choosing = { count: options.length, selected: 0, color, resolve };
            this.selectChoice(0);
        });
    }

    selectChoice(index) {
        if (!this.choosing) return;
        this.choosing.selected = index;
        this.option_texts.forEach((text, i) => text.setColor(i === index ? COLORS.bone : COLORS.mist));
        const picked = this.option_texts[index];
        this.choice_marker.setPosition(picked.x - 16, picked.y + this.line_height / 2).setVisible(true);
    }

    moveChoice(step) {
        if (!this.choosing) return;
        const { selected, count } = this.choosing;
        this.selectChoice((selected + step + count) % count);
    }

    confirmChoice() {
        const { selected, resolve } = this.choosing;
        this.choosing = null;
        this.hideOptions();
        this.active = false;
        this.hide_timer?.remove();
        this.hide_timer = this.scene.time.delayedCall(0, () => this.hide());
        resolve(selected);
    }

    hideOptions() {
        this.option_texts.forEach((t) => t.setVisible(false));
        this.choice_marker.setVisible(false);
    }

    // A narration / stage-direction line (no speaker)
    narrate(text) {
        this.setSpeaker(null, COLORS.mist);
        return this.showLine(text, { narration: true });
    }

    // "bottom" (default) or "top": where the box sits, e.g. "top" when characters stand low on screen
    setPlacement(placement) {
        this.root.y = placement === "top" ? -(this.box.y - this.margin) : 0;
        return this;
    }

    // Drop the current line without finishing it (whoever is waiting on it keeps waiting), e.g. when
    // jumping to another scene so the old scene's script doesn't carry on in the new one
    reset() {
        this.resolve_line = null;
        this.more = null;
        this.choosing = null;
        this.hideOptions();
        this.auto_timer?.remove();
        this.hide_timer?.remove();
        this.hide();
    }

    hide() {
        this.root.setVisible(false);
        this.active = false;
        this.type_timer.paused = true;
    }

    // Box outline and "Name:" in the speaker's color
    setSpeaker(name, color) {
        this.name_text.setText(name ? `${name}:` : "").setColor(color);
        this.bg.clear();
        this.bg.fillStyle(HEX.ink, 0.88);
        this.bg.fillRoundedRect(this.box.x, this.box.y, this.box.w, this.box.h, 10);
        this.bg.lineStyle(name ? 3 : 1.5, Number.parseInt(color.slice(1), 16), name ? 1 : 0.6);
        this.bg.strokeRoundedRect(this.box.x, this.box.y, this.box.w, this.box.h, 10);
    }

    showLine(text, { narration, autoAdvance = null, voice = null }) {
        this.auto_advance = autoAdvance;
        this.auto_timer?.remove();
        this.hide_timer?.remove();
        this.hideOptions();
        // Finish the previous line's promise if something interrupts it
        if (this.resolve_line) this.resolve_line();

        const lettering = VOICE_STYLES[voice] ?? {};
        for (const t of [this.first_line, this.rest]) {
            t.setFontFamily(lettering.fontFamily ?? DEFAULT_FONT);
            t.setFontStyle(narration ? "italic" : "");
            t.setColor(narration ? COLORS.mist : COLORS.bone);
        }
        this.type_timer.delay = 1000 / (lettering.typeSpeed ?? TYPE_SPEED);

        this.showPage(text);
        this.root.setVisible(true);
        return new Promise((resolve) => {
            this.resolve_line = resolve;
        });
    }

    // Types out as much of the text as fits in the box; the rest (if any) waits for the next page
    showPage(text) {
        // The first line starts after "Name: "; the rest use the full width.
        // Wrapped up front so words don't jump to the next line while typing.
        const has_name = this.name_text.text !== "";
        const indent = has_name ? this.name_text.width + this.measure(" ", this.first_line) : 0;
        this.first_line.setX(this.name_text.x + indent);
        const lines = this.wrap(text, this.text_width - indent, this.text_width, this.first_line);
        this.lines = lines.slice(0, MAX_LINES);
        this.more = lines.length > MAX_LINES ? lines.slice(MAX_LINES).join(" ") : null;
        this.total_chars = this.lines.join("").length;
        this.shown_chars = 0;
        this.render();

        this.next_marker.setVisible(false);
        this.active = true;
        this.typing = true;
        this.line_started = this.scene.time.now;
        this.type_timer.paused = false;
    }

    // Splits text into lines: the first fits first_width, the others fit width
    wrap(text, first_width, width, style_source) {
        const lines = [];
        let current = "";
        let limit = first_width;
        for (const word of text.split(" ")) {
            const candidate = current ? `${current} ${word}` : word;
            if (!current || this.measure(candidate, style_source) <= limit) {
                current = candidate;
            } else {
                lines.push(current);
                current = word;
                limit = width;
            }
        }
        lines.push(current);
        return lines;
    }

    measure(text, style_source) {
        const s = style_source.style;
        this.measure_ctx.font = `${s.fontStyle} ${s.fontSize} ${s.fontFamily}`;
        return this.measure_ctx.measureText(text).width;
    }

    measureLineHeight() {
        const probe = this.scene.add.text(0, 0, "Ag", textStyle(FONT_SIZE));
        const h = probe.height;
        probe.destroy();
        return h;
    }

    // Shows the first shown_chars characters, spread over the first line and the rest
    render() {
        const [first = "", ...others] = this.lines;
        this.first_line.setText(first.slice(0, this.shown_chars));
        let left = this.shown_chars - first.length;
        const shown = [];
        for (const line of others) {
            if (left <= 0) break;
            shown.push(line.slice(0, left));
            left -= line.length;
        }
        this.rest.setText(shown.join("\n"));
    }

    typeNext() {
        if (!this.typing) return;
        this.shown_chars++;
        this.render();
        if (this.shown_chars >= this.total_chars) this.finishTyping();
    }

    finishTyping() {
        this.typing = false;
        this.type_timer.paused = true;
        this.shown_chars = this.total_chars;
        this.render();
        if (this.auto_advance !== null) {
            // Continue on our own after a moment (no "continue" marker, input not needed)
            this.auto_timer = this.scene.time.delayedCall(this.auto_advance, () => this.continueLine());
            return;
        }
        this.next_marker.setVisible(true);
    }

    advance() {
        if (!this.active || this.scene.time.now - this.line_started < INPUT_GRACE_MS) return;
        if (this.choosing) {
            this.confirmChoice();
            return;
        }
        if (this.typing) {
            this.finishTyping();
            return;
        }
        if (this.auto_advance !== null) return; // this line continues by itself
        this.continueLine();
    }

    continueLine() {
        if (this.more) {
            this.showPage(this.more);
            return;
        }
        const resolve = this.resolve_line;
        this.resolve_line = null;
        this.active = false;
        this.next_marker.setVisible(false);
        // Hide the box right away unless another line follows immediately (that happens before the
        // next frame, and cancels this). So during a pause or animation, the old line doesn't linger.
        this.hide_timer?.remove();
        this.hide_timer = this.scene.time.delayedCall(0, () => this.hide());
        if (resolve) resolve();
    }
}