import { Input } from "phaser";
import { COLORS, textStyle } from "../fonts";
import { VIEW_WIDTH } from "../view";
import { playSound } from "./audio";

// Lets the player walk a Character left/right and interact with things.
//
//   const controller = new PlayerController(this, dad, { minX: 60, maxX: 900 });
//   controller.addInteraction({ x: 820, label: "Go outside", onInteract: () => ... });
//
// Controls: ← → or A D to walk. E / Space / Enter interacts when a prompt shows
// (interactKeys changes which keys interact).
// An interaction can also have a y (and yRange, default 60) for levels with more than one floor.
// For something that moves, give target (any object with x, y) instead of x / y, plus optional
// offsetX / offsetY from it. when: () => bool hides it while false.
// Disabled automatically while a Cutscene plays.
export class PlayerController {
    constructor(scene, character, { minX = 40, maxX = VIEW_WIDTH - 40, interactKeys = ["e", "space", "enter"], footsteps = null, stepDistance = 80 } = {}) {
        this.scene = scene;
        this.character = character;
        this.minX = minX;
        this.maxX = maxX;
        this.enabled = true;
        this.interactions = [];
        this.current = null; // interaction currently in range
        this.footsteps = footsteps; // array of sound keys, or null for silence
        this.stepDistance = stepDistance; // pixels walked per footstep
        this.stepTravel = stepDistance; // so the first step plays right away
        this.lastFootstep = null;

        const K = Input.Keyboard.KeyCodes;
        this.keys = scene.input.keyboard.addKeys({
            left: K.LEFT, right: K.RIGHT, a: K.A, d: K.D,
            e: K.E, space: K.SPACE, enter: K.ENTER,
        });
        for (const name of interactKeys) {
            this.keys[name].on("down", () => this.interact());
        }

        // "[E] Do thing" prompt shown above the character when an interaction is in range
        this.prompt = scene.add.text(0, 0, "", textStyle(16, { color: COLORS.bone }))
            .setOrigin(0.5, 1)
            .setDepth(50)
            .setVisible(false);

        scene.events.on("update", this.update, this);
        scene.events.once("shutdown", () => scene.events.off("update", this.update, this));
    }

    setEnabled(on) {
        this.enabled = on;
        if (!on) {
            this.character.step(0, 0);
            this.prompt.setVisible(false);
            this.current = null;
        }
    }

    // { x, range = 50, label, onInteract } -> returns a function that removes it
    addInteraction(interaction) {
        const entry = { range: 50, ...interaction };
        this.interactions.push(entry);
        return () => {
            this.interactions = this.interactions.filter((i) => i !== entry);
        };
    }

    interact() {
        if (!this.enabled || !this.current) return;
        const { onInteract } = this.current;
        this.prompt.setVisible(false);
        onInteract?.();
    }

    update(time, delta) {
        if (!this.enabled) return;
        const c = this.character;

        let direction = 0;
        if (this.keys.left.isDown || this.keys.a.isDown) direction -= 1;
        if (this.keys.right.isDown || this.keys.d.isDown) direction += 1;

        // Don't walk past the edges
        if ((direction < 0 && c.x <= this.minX) || (direction > 0 && c.x >= this.maxX)) direction = 0;
        const prevX = c.x;
        c.step(direction, delta);
        c.x = Math.min(this.maxX, Math.max(this.minX, c.x));
        this.updateFootsteps(Math.abs(c.x - prevX));
        this.updateInteractions();
    }

    // Plays a random footstep (never the same one twice in a row) every stepDistance pixels
    updateFootsteps(moved) {
        if (!this.footsteps || moved === 0) {
            this.stepTravel = this.stepDistance;
            return;
        }
        this.stepTravel += moved;
        if (this.stepTravel < this.stepDistance) return;
        this.stepTravel = 0;

        const options = this.footsteps.filter((k) => k !== this.lastFootstep);
        this.lastFootstep = options[Math.floor(Math.random() * options.length)];
        playSound(this.scene, this.lastFootstep, {
            volume: 0.9 + Math.random() * 0.2,
            detune: Math.random() * 300 - 150,
        });
    }
    
    // Where an interaction is right now (it may follow a moving target)
    static place(i) {
        if (!i.target) return { x: i.x, y: i.y };
        return { x: i.target.x + (i.offsetX ?? 0), y: i.target.y + (i.offsetY ?? 0) };
    }

    // Shows the prompt for the nearest interaction in range
    updateInteractions() {
        const c = this.character;
        let nearest = null;
        let nearestDistance = Infinity;
        for (const i of this.interactions) {
            if (i.when && !i.when()) continue;
            const { x, y } = PlayerController.place(i);
            const d = Math.abs(x - c.x);
            const level = y === undefined || Math.abs(y - c.y) <= (i.yRange ?? 60);
            if (level && d <= i.range && d < nearestDistance) {
                nearest = i;
                nearestDistance = d;
            }
        }
        this.current = nearest;
        this.prompt.setVisible(!!nearest);
        if (nearest) {
            this.prompt.setText(`[E]  ${nearest.label}`);
            this.prompt.setPosition(c.x, c.headY - 10);
        }
    }
}
