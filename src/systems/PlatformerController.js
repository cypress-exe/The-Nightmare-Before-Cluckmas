import { Input } from "phaser";
import { PlayerController } from "./PlayerController";
import { JETPACK_TUNING, makeBody, stepBody, isFatalLanding } from "./jetpackPhysics";
import { stepClimb, CLIMB_SPEED } from "./ladder";
import { playSound } from "./audio";

const CREAK_DISTANCE = 75;     // climbed per creak of the ladder (world units)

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
//   controller.ladders = [ladder];    // climbable (see ladder.js)
//   controller.knockback(1);          // shoved to the right and off his feet (a zap, a hit)
//
// Controls: ← → / A D walk, W / ↑ jump (or climb, at a ladder), S / ↓ climb down,
// SPACE (hold) jetpack, E / Enter interact.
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
        this.ladders = [];
        this.knockedUntil = 0;      // scene time until which a knockback has control
        this.climbTravel = CREAK_DISTANCE;
        this.body = makeBody({ x: character.x, y: character.y, halfWidth, height: character.displayHeight, maxFuel });

        const K = Input.Keyboard.KeyCodes;
        Object.assign(this.keys, scene.input.keyboard.addKeys({ up: K.UP, w: K.W, down: K.DOWN, s: K.S, space: K.SPACE }));
    }

    get fuel() {
        return this.body.fuel / this.body.maxFuel;
    }

    setMaxFuel(maxFuel) {
        this.body.maxFuel = maxFuel;
        this.body.fuel = Math.min(this.body.fuel, maxFuel);
    }

    get climbing() {
        return !!this.body.climbing;
    }

    // Shoved away (direction -1 / 1) and up off his feet; for a moment the keys don't steer him
    knockback(direction, { lift = 300, duration = 380 } = {}) {
        const b = this.body;
        b.climbing = null;
        b.onGround = false;
        b.vy = -lift;
        this.knockDirection = direction;
        this.knockedUntil = this.scene.time.now + duration;
    }

    // Starts the body where the Character is now (after a cutscene moved it, or at the start)
    sync({ onGround = null } = {}) {
        const b = this.body;
        b.x = this.character.x;
        b.y = this.character.y;
        b.vx = 0;
        b.vy = 0;
        b.climbing = null;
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

    // The ladder creaks while he's climbing it: as he starts, then every CREAK_DISTANCE
    creak(climbing, dt) {
        if (!climbing) {
            this.climbTravel = CREAK_DISTANCE;
            return;
        }
        this.climbTravel += CLIMB_SPEED * dt;
        if (this.climbTravel < CREAK_DISTANCE) return;
        this.climbTravel = 0;
        playSound(this.scene, "ladder-creak", {
            volume: 0.85 + Math.random() * 0.3,
            detune: Math.random() * 400 - 200,
        });
    }

    update(time, delta) {
        if (!this.enabled) return;
        const keys = this.keys;
        const c = this.character;
        const dt = (Math.min(delta, 50) / 1000) * this.timeScale;

        const knocked = this.scene.time.now < this.knockedUntil;
        let move = 0;
        if (knocked) {
            move = this.knockDirection;
        } else if (this.forceMove !== null) {
            move = this.forceMove;
        } else if (!this.lockMove) {
            if (keys.left.isDown || keys.a.isDown) move -= 1;
            if (keys.right.isDown || keys.d.isDown) move += 1;
        }
        const free = !knocked && !this.lockMove && this.forceMove === null;
        const up = keys.up.isDown || keys.w.isDown;
        const down = keys.down.isDown || keys.s.isDown;
        const input = {
            move,
            climb: free ? (up ? -1 : 0) + (down ? 1 : 0) : 0,
            jump: false,
            thrust: !knocked && !this.lockThrust && keys.space.isDown,
        };

        const b = this.body;
        // On (or getting onto) a ladder, that's this frame's movement; otherwise up is a jump.
        // Up held while climbing doesn't turn into a jump at the top: let go of it first.
        const wasClimbing = !!b.climbing;
        const climb = stepClimb(b, input, this.ladders, this.grid, dt);
        if (wasClimbing || climb.climbing) this.upHeldFromClimb = true;
        if (!up) this.upHeldFromClimb = false;
        let result = { landed: false, impactSpeed: 0, thrusting: false };
        if (!climb.handled) {
            input.jump = free && up && !b.climbing && !this.upHeldFromClimb;
            result = stepBody(b, input, this.grid, dt, this.tuning);
        }
        b.x = Math.min(this.maxX, Math.max(this.minX, b.x));
        c.setPosition(b.x, b.y);
        if (move !== 0 && !knocked) c.face(move < 0 ? "left" : "right");
        // Climbing swings his legs like walking, while he's moving
        c.walking = (b.onGround && move !== 0) || (climb.climbing && input.climb !== 0);
        this.creak(climb.climbing && input.climb !== 0, dt);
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
