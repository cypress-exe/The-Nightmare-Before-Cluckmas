import { GameObjects } from "phaser";
import { playSound } from "./audio";

// The safe art is 204x165: "body" (the front, with its door) and "dial" (the three-spoke handle).
const ART_WIDTH = 204;
const ART_HEIGHT = 165;
const DIAL_CENTER = { x: 102.5, y: 86.5 };   // the black dot the dial turns around

// A safe that can have its code entered and swing open. Positioned by its bottom middle (like
// Characters), so it sits on the ground at y.
//
//   const safe = new Safe(this, 380, GROUND_Y, { height: 50 });
//   await safe.enterCode();   // the dial spins back and forth
//   await safe.open();        // the door swings open
//   safe.insideCenter         // where to pop out whatever's inside
//
// PLACEHOLDER: there's no art for an open safe, so the inside is a dark box drawn in code, and the
// door is the front art squashed around its left edge (see ASSETS_TODO.md).
export class Safe extends GameObjects.Container {
    constructor(scene, x, y, { height = 50 } = {}) {
        super(scene, x, y);
        const s = height / ART_HEIGHT;
        const w = ART_WIDTH * s;
        this.safe_height = height;
        this.safe_width = w;

        // What's left when the door is open: a darker copy of the front, with a dark inside
        const shell = scene.add.image(0, -height / 2, "safe-body").setScale(s).setTint(0x8a8a8a);
        const inside = scene.add.graphics();
        inside.fillStyle(0x221d1d, 1);
        inside.fillRoundedRect(-w * 0.36, -height * 0.86, w * 0.72, height * 0.72, Math.max(2, height * 0.06));

        // The door, hinged on the left edge
        this.door = scene.add.container(-w / 2, -height / 2);
        const front = scene.add.image(w / 2, 0, "safe-body").setScale(s);
        this.dial = scene.add.image(
            w / 2 + (DIAL_CENTER.x - ART_WIDTH / 2) * s,
            (DIAL_CENTER.y - ART_HEIGHT / 2) * s,
            "safe-dial",
        ).setOrigin(DIAL_CENTER.x / ART_WIDTH, DIAL_CENTER.y / ART_HEIGHT).setScale(s);
        this.door.add([front, this.dial]);

        this.add([shell, inside, this.door]);
        scene.add.existing(this);
    }

    get displayHeight() {
        return this.safe_height * this.scaleY;
    }

    // Middle of the open safe's inside, in the scene
    get insideCenter() {
        return { x: this.x, y: this.y - this.safe_height / 2 };
    }

    // The dial spins one way, then back, then forward again
    enterCode(duration = 1200) {
        return new Promise((resolve) => {
            this.scene.tweens.chain({
                targets: this.dial,
                tweens: [
                    { angle: "+=240", duration: duration * 0.4, ease: "Sine.InOut" },
                    { angle: "-=170", duration: duration * 0.35, ease: "Sine.InOut" },
                    { angle: "+=90", duration: duration * 0.25, ease: "Sine.InOut" },
                ],
                onComplete: resolve,
            });
        });
    }

    // The heavy door swings slowly open towards the viewer. The smaller the safe, the higher it sounds.
    open(duration = 420) {
        const size = Math.min(1, this.safe_height / 50);
        playSound(this.scene, "safe-open", { volume: 0.85 + 0.15 * size, detune: (1 - size) * 700 });
        return new Promise((resolve) => {
            this.scene.tweens.add({
                targets: this.door,
                scaleX: -0.28,
                duration,
                ease: "Sine.InOut",
                onComplete: resolve,
            });
        });
    }

    // Where something sitting inside the open safe has its bottom
    get insideFloor() {
        return this.y - this.safe_height * 0.14;
    }
}