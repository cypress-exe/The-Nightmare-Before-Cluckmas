import { Input } from "phaser";
import { PlayerController } from "./PlayerController";
import { JETPACK_TUNING, makeBody, stepBody, isFatalLanding } from "./jetpackPhysics";

// The player controls for levels with floors, gravity and a jetpack (Jellyfish Central).
// The movement rules are in jetpackPhysics.js; this reads the keys and moves the Character.
//
//   const controller = new PlatformerController(this, dad, grid, {
//       jetpack, maxFuel: 1,
//       onLand: (speed) => ...,
//       onDeath: (speed) => ...,      // landed too hard (only while controller.deadly is true)
//   });
//   controller.lockMove = true;       // falls and jetpack still work, walking and jumping don't
//   controller.forceMove = 1;         // walks right on its own (scripted), until set back to null
//   controller.timeScale = 0.45;      // slow motion
//
// Controls: ← → / A D walk, W / ↑ jump, SPACE (hold) jetpack, E / Enter interact.
// Disabled while a Cutscene plays; on re-enable it picks up from wherever the Character was moved.
export class PlatformerController extends PlayerController {
    constructor(scene, character, grid, {
        jetpack = null, maxFuel = 1, halfWidth = 16, tuning = JETPACK_TUNING,
        minX = -Infinity, maxX = Infinity, onLand = null, onDeath = null, onThrust = null,
    } = {}) {
        super(scene, character, { minX, maxX, interactKeys: ["e", "enter"] });
        this.grid = grid;
        this.jetpack = jetpack;
        this.tuning = tuning;
        this.onLand = onLand;
        this.onDeath = onDeath;
        this.onThrust = onThrust;
        this.deadly = true;
        this.lockMove = false;      // ignore walk/jump keys
        this.lockThrust = false;    // ignore the jetpack key
        this.forceMove = null;      // -1 / 0 / 1: walk this way regardless of the keys (scripted)
        this.timeScale = 1;
        this.thrusting = false;
        this.body = makeBody({ x: character.x, y: character.y, halfWidth, height: character.displayHeight, maxFuel });

        const K = Input.Keyboard.KeyCodes;
        Object.assign(this.keys, scene.input.keyboard.addKeys({ up: K.UP, w: K.W, space: K.SPACE }));
    }

    get fuel() {
        return this.body.fuel / this.body.maxFuel;
    }

    setMaxFuel(maxFuel) {
        this.body.maxFuel = maxFuel;
        this.body.fuel = Math.min(this.body.fuel, maxFuel);
    }

    // Starts the body where the Character is now (after a cutscene moved it, or at the start)
    sync({ onGround = null } = {}) {
        const b = this.body;
        b.x = this.character.x;
        b.y = this.character.y;
        b.vx = 0;
        b.vy = 0;
        // Standing on something? Then it walks; otherwise it falls.
        b.onGround = onGround ?? this.grid.surfaceBelow(b.x, b.y - 2, b.y + 4) !== null;
        return this;
    }

    setEnabled(on) {
        if (on && !this.enabled) this.sync();
        super.setEnabled(on);
        if (!on) this.setThrusting(false);
    }

    setThrusting(on) {
        if (on === this.thrusting) return;
        this.thrusting = on;
        this.jetpack?.ignite(on, 1.3);
        this.onThrust?.(on);
    }

    update(time, delta) {
        if (!this.enabled) return;
        const keys = this.keys;
        const c = this.character;
        const dt = (Math.min(delta, 50) / 1000) * this.timeScale;

        let move = 0;
        if (this.forceMove !== null) {
            move = this.forceMove;
        } else if (!this.lockMove) {
            if (keys.left.isDown || keys.a.isDown) move -= 1;
            if (keys.right.isDown || keys.d.isDown) move += 1;
        }
        const input = {
            move,
            jump: !this.lockMove && this.forceMove === null && (keys.up.isDown || keys.w.isDown),
            thrust: !this.lockThrust && keys.space.isDown,
        };

        const b = this.body;
        const result = stepBody(b, input, this.grid, dt, this.tuning);
        b.x = Math.min(this.maxX, Math.max(this.minX, b.x));
        c.setPosition(b.x, b.y);
        if (move !== 0) c.face(move < 0 ? "left" : "right");
        c.walking = b.onGround && move !== 0;
        this.setThrusting(result.thrusting);

        if (result.landed) {
            this.scene.cameras.main.shake(120, Math.min(0.004, result.impactSpeed / 200000));
            this.onLand?.(result.impactSpeed);
            if (this.deadly && isFatalLanding(result.impactSpeed, this.tuning)) {
                this.setEnabled(false);
                this.onDeath?.(result.impactSpeed);
                return;
            }
        }
        this.updateInteractions();
    }
}
