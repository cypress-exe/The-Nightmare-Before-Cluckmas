import { Input } from "phaser";
import { COLORS, textStyle } from "../fonts";
import { VIEW_WIDTH } from "../view";

// Lets the player walk a Character left/right and interact with things.
//
//   const controller = new PlayerController(this, dad, { minX: 60, maxX: 900 });
//   controller.addInteraction({ x: 820, label: "Go outside", onInteract: () => ... });
//
// Controls: ← → or A D to walk, or click where to walk. E / Space / Enter interacts when a prompt shows.
// Disabled automatically while a Cutscene plays.
export class PlayerController {
    constructor(scene, character, { minX = 40, maxX = VIEW_WIDTH - 40, clickToMove = true } = {}) {
        this.scene = scene;
        this.character = character;
        this.minX = minX;
        this.maxX = maxX;
        this.enabled = true;
        this.target_x = null;   // set by click-to-move
        this.interactions = [];
        this.current = null;    // interaction currently in range

        const K = Input.Keyboard.KeyCodes;
        this.keys = scene.input.keyboard.addKeys({
            left: K.LEFT, right: K.RIGHT, a: K.A, d: K.D,
            e: K.E, space: K.SPACE, enter: K.ENTER,
        });
        for (const name of ["e", "space", "enter"]) {
            this.keys[name].on("down", () => this.interact());
        }

        if (clickToMove) {
            scene.input.on("pointerdown", (pointer) => {
                if (!this.enabled) return;
                this.target_x = Math.min(this.maxX, Math.max(this.minX, pointer.worldX));
            });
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
        this.target_x = null;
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

        // Keyboard wins over click-to-move
        let direction = 0;
        if (this.keys.left.isDown || this.keys.a.isDown) direction -= 1;
        if (this.keys.right.isDown || this.keys.d.isDown) direction += 1;
        if (direction !== 0) {
            this.target_x = null;
        } else if (this.target_x !== null) {
            const dx = this.target_x - c.x;
            if (Math.abs(dx) <= c.speed * delta / 1000) {
                c.x = this.target_x;
                this.target_x = null;
            } else {
                direction = Math.sign(dx);
            }
        }

        // Don't walk past the edges
        if ((direction < 0 && c.x <= this.minX) || (direction > 0 && c.x >= this.maxX)) direction = 0;
        c.step(direction, delta);
        c.x = Math.min(this.maxX, Math.max(this.minX, c.x));

        // Nearest interaction in range
        let nearest = null;
        for (const i of this.interactions) {
            const d = Math.abs(i.x - c.x);
            if (d <= i.range && (!nearest || d < Math.abs(nearest.x - c.x))) nearest = i;
        }
        this.current = nearest;
        this.prompt.setVisible(!!nearest);
        if (nearest) {
            this.prompt.setText(`[E]  ${nearest.label}`);
            this.prompt.setPosition(c.x, c.headY - 10);
        }
    }
}