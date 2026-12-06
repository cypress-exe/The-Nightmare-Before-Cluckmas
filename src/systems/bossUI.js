import { COLORS, HEX, textStyle, titleStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

// The on-screen parts of a boss fight, made on the UI overlay scene (so they don't zoom):
//
//   const bar = new BossBar(ui, { name: "JELLY PAPA", segments: 5 });
//   bar.setObjective("Cut the wires: fly to each drone and press E   (0/4)");
//   bar.setRemaining(4);           // segments still full
//   await showBanner(ui, { kicker: "BOSS FIGHT", title: "JELLY PAPA", lines: ["Cut the wires..."] });
//   bar.destroy();
//
// PLACEHOLDER: drawn in code (see ASSETS_TODO.md).

const BAR_WIDTH = 360;
const BAR_HEIGHT = 14;

// The boss's name, a segmented bar (one segment per thing left to do to him), and what to do next
export class BossBar {
    constructor(ui, { name, segments }) {
        this.ui = ui;
        this.segments = segments;
        this.container = ui.add.container(VIEW_WIDTH / 2, 0).setDepth(65).setAlpha(0);
        const title = ui.add.text(0, 20, name, titleStyle(26, { color: COLORS.ember })).setOrigin(0.5, 0.5);
        const back = ui.add.rectangle(0, 44, BAR_WIDTH + 6, BAR_HEIGHT + 6, HEX.ink, 0.85).setStrokeStyle(2, 0xf4ecd8, 0.8);
        this.cells = [];
        const gap = 4;
        const cell = (BAR_WIDTH - gap * (segments - 1)) / segments;
        for (let i = 0; i < segments; i++) {
            const x = -BAR_WIDTH / 2 + i * (cell + gap) + cell / 2;
            this.cells.push(ui.add.rectangle(x, 44, cell, BAR_HEIGHT, 0xd63a2a));
        }
        this.objective = ui.add.text(0, 66, "", textStyle(17)).setOrigin(0.5, 0);
        this.container.add([title, back, ...this.cells, this.objective]);
        ui.tweens.add({ targets: this.container, alpha: 1, duration: 500 });
    }

    setObjective(text) {
        this.objective.setText(text);
        // A little pop so the change is noticed
        this.ui.tweens.add({ targets: this.objective, scale: { from: 1.25, to: 1 }, duration: 350, ease: "Back.Out" });
    }

    // Empties segments from the right until `count` are left, with a flash on each one lost
    setRemaining(count) {
        this.cells.forEach((cell, i) => {
            const full = i < count;
            if (!full && cell.fillColor !== 0x3a2630) {
                cell.setFillStyle(0xffffff);
                this.ui.time.delayedCall(120, () => cell.setFillStyle(0x3a2630));
            }
        });
        this.ui.tweens.add({ targets: this.container, x: { from: VIEW_WIDTH / 2 - 6, to: VIEW_WIDTH / 2 }, duration: 260, ease: "Bounce.Out" });
    }

    destroy() {
        this.ui.tweens.add({ targets: this.container, alpha: 0, duration: 400, onComplete: () => this.container.destroy() });
    }
}

const CONTINUE_KEYS = ["Enter", "Space", "KeyE"];
const MIN_SHOW = 900;   // ms before a key can dismiss it (so a key already held doesn't skip it)

// A big announcement across the middle of the screen; resolves once it's gone. With waitForKey, it
// stays up (with a "press ENTER" prompt) until the player presses ENTER, SPACE or E.
export function showBanner(ui, { kicker = null, title, lines = [], hold = 2800, color = COLORS.ember, waitForKey = false }) {
    const c = ui.add.container(VIEW_WIDTH / 2, VIEW_HEIGHT * 0.38).setDepth(66).setAlpha(0);
    const top = -24;
    let y = top;
    if (kicker) {
        c.add(ui.add.text(0, y, kicker, textStyle(20, { color: COLORS.gold })).setOrigin(0.5));
        y += 34;
    }
    c.add(ui.add.text(0, y, title, titleStyle(50, { color })).setOrigin(0.5));
    y += 44;
    for (const line of lines) {
        c.add(ui.add.text(0, y, line, textStyle(19)).setOrigin(0.5));
        y += 26;
    }
    let prompt = null;
    if (waitForKey) {
        y += 8;
        prompt = ui.add.text(0, y, "Press ENTER to continue", textStyle(15, { color: COLORS.gold })).setOrigin(0.5).setAlpha(0);
        c.add(prompt);
        y += 24;
    }
    // A dark band behind it all, from above the first line to below the last
    const bandTop = top - 30;
    const bandBottom = y - 6;
    c.addAt(ui.add.rectangle(0, (bandTop + bandBottom) / 2, VIEW_WIDTH, bandBottom - bandTop, HEX.ink, 0.72), 0);
    return new Promise((resolve) => {
        ui.tweens.add({ targets: c, alpha: 1, scale: { from: 1.3, to: 1 }, duration: 450, ease: "Back.Out" });
        const close = () => {
            ui.tweens.add({ targets: c, alpha: 0, duration: 350, onComplete: () => { c.destroy(); resolve(); } });
        };
        if (!waitForKey) {
            ui.time.delayedCall(hold, close);
            return;
        }
        ui.time.delayedCall(MIN_SHOW, () => {
            ui.tweens.add({ targets: prompt, alpha: { from: 0.35, to: 1 }, duration: 600, yoyo: true, repeat: -1 });
            const onKey = (event) => {
                if (!CONTINUE_KEYS.includes(event.code)) return;
                ui.input.keyboard.off("keydown", onKey);
                close();
            };
            ui.input.keyboard.on("keydown", onKey);
        });
    });
}
