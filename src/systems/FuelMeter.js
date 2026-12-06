import { HEX } from "../fonts";

// A small jetpack fuel bar that floats beside a character. It shows while fuel is being used or
// refilling, and fades away when the tank is full.
//
//   const meter = new FuelMeter(this, dad, () => controller.fuel);   // fuel: 0..1
//
// PLACEHOLDER: drawn in code (see ASSETS_TODO.md).
const WIDTH = 8;
const HEIGHT = 46;

export class FuelMeter {
    constructor(scene, character, getFuel, { depth = 45 } = {}) {
        this.scene = scene;
        this.character = character;
        this.getFuel = getFuel;
        this.forceShow = false;
        this.graphics = scene.add.graphics().setDepth(depth).setAlpha(0);
        scene.events.on("postupdate", this.draw, this);
        scene.events.once("shutdown", () => scene.events.off("postupdate", this.draw, this));
    }

    // Keep it on screen even when full (e.g. while the hint about it is showing)
    show(on = true) {
        this.forceShow = on;
        return this;
    }

    draw() {
        const fuel = Math.max(0, Math.min(1, this.getFuel()));
        const c = this.character;
        const g = this.graphics.clear();
        const visible = this.forceShow || fuel < 0.999;
        g.setAlpha(g.alpha + ((visible ? 1 : 0) - g.alpha) * 0.12);
        if (g.alpha < 0.01) return;

        // To the side of the jetpack (behind Dad, whichever way he faces)
        const side = c.facing === "left" ? 1 : -1;
        const x = c.x + side * (c.displayHeight * 0.55) - WIDTH / 2;
        const y = c.y - c.displayHeight * 0.85;
        g.fillStyle(HEX.ink, 0.85).fillRoundedRect(x - 2, y - 2, WIDTH + 4, HEIGHT + 4, 3);
        // Low fuel goes red
        const color = fuel > 0.35 ? 0xffb347 : 0xff4b3e;
        const filled = HEIGHT * fuel;
        g.fillStyle(color, 1).fillRect(x, y + HEIGHT - filled, WIDTH, filled);
        g.lineStyle(1, 0xf4ecd8, 0.8).strokeRoundedRect(x - 2, y - 2, WIDTH + 4, HEIGHT + 4, 3);
    }
}
