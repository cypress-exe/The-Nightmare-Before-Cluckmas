import { GameObjects, Math as PhaserMath } from "phaser";
import { LEG_PARTS } from "../characters";
import { HEX } from "../fonts";

// A character built from its exported body parts (see public/assets/characters/<key>/parts.json).
//
//   const dad = new Character(this, "dad", 300, 420, { height: 110 });
//   await dad.walkTo(600);          // walks there, resolves on arrival
//   dad.face("left");
//   mum.carry(jane);                // jane now moves with mum (mum.carry(null) puts her down)
//
// The position (x, y) is the character's feet (bottom-centre). Sizes are in view pixels (960x540).
// Walking animation: chickens swing their legs from the hip and bob; characters without legs waddle.
export class Character extends GameObjects.Container {
    constructor(scene, key, x, y, { height = 100, facing = "right", speed = 140 } = {}) {
        super(scene, x, y);
        this.key = key;
        this.speed = speed; // view pixels per second
        this.walking = false;
        this.walk_time = 0;
        this.walk_tween = null;
        this.parts = {};
        this.legs = [];
        this.carried = null;    // another Character being held
        this.carry_offset = { x: 0, y: 0 };

        const manifest = scene.cache.json.get(`${key}-parts`);
        if (!manifest) {
            throw new Error(`No parts loaded for "${key}". Is it listed in CHARACTERS (src/characters.js)?`);
        }
        const [frame_w, frame_h] = manifest.size;
        this.frame_width = frame_w;
        this.frame_height = frame_h;

        // Everything is drawn inside "rig" so the walk bob doesn't move the container's feet position.
        this.rig = scene.add.container(0, 0);
        for (const part of manifest.parts) {
            const image = scene.add.image(0, 0, `${key}-${part.name}`);
            if (LEG_PARTS.includes(part.name)) {
                // Pivot at the top-centre of the leg (the hip) so it can swing
                const [x0, y0, x1] = part.bbox;
                const hip_x = (x0 + x1) / 2;
                image.setOrigin(hip_x / frame_w, y0 / frame_h);
                image.setPosition(hip_x - frame_w / 2, y0 - frame_h);
                this.legs.push(image);
            } else {
                image.setOrigin(0.5, 1);
            }
            this.parts[part.name] = image;
            this.rig.add(image);
        }
        this.add(this.rig);

        this.base_scale = height / frame_h;
        this.facing = facing;
        this.applyFacing();

        // Bouncing marker shown above the head while this character is speaking
        this.speaking_marker = scene.add.triangle(0, 0, 0, 0, 16, 0, 8, 12, HEX.ink)
            .setStrokeStyle(2, 0xf4ecd8)
            .setVisible(false);
        this.add(this.speaking_marker);
        this.placeSpeakingMarker();

        scene.add.existing(this);
        scene.events.on("update", this.tick, this);
        this.once("destroy", () => scene.events.off("update", this.tick, this));
    }

    // Height on screen, in view pixels
    get displayHeight() {
        return this.frame_height * this.base_scale;
    }

    // World position of the top of the head (useful for camera focus, prompts, speech markers)
    get headY() {
        return this.y - this.displayHeight;
    }

    face(direction) {
        this.facing = direction;
        this.applyFacing();
        return this;
    }

    applyFacing() {
        // The art faces right; mirror it to face left
        this.setScale(this.facing === "left" ? -this.base_scale : this.base_scale, this.base_scale);
        this.placeSpeakingMarker();
    }

    placeSpeakingMarker() {
        if (!this.speaking_marker) return;
        // Counter the container scale so the marker is always the same size on screen
        this.speaking_marker.setScale(1 / this.scaleX, 1 / this.scaleY);
        this.speaking_marker_y = -this.frame_height - 14 / this.base_scale;
        this.speaking_marker.setY(this.speaking_marker_y);
    }

    setSpeaking(on) {
        this.speaking_marker.setVisible(on);
        return this;
    }

    // Hold another character in front of this one (it follows as this one moves). Pass null to let go;
    // the carried character is then put down on the ground at this character's feet level.
    // offset: where to hold it, in view pixels from this character's feet, for when facing right.
    carry(other, { x = null, y = null } = {}) {
        if (this.carried && !other) {
            this.carried.y = this.y;
        }
        this.carried = other;
        if (other) {
            this.carry_offset = {
                x: x ?? this.frame_width * this.base_scale * 0.3,
                y: y ?? -this.displayHeight * 0.3,
            };
            other.setDepth(this.depth + 1);
            this.followCarried();
        }
        return this;
    }

    followCarried() {
        if (!this.carried) return;
        const dir = this.facing === "left" ? -1 : 1;
        this.carried.setPosition(this.x + dir * this.carry_offset.x, this.y + this.carry_offset.y + this.rig.y * this.base_scale);
    }

    // Walk to an x position. Returns a promise that resolves on arrival.
    walkTo(x, { speed = this.speed } = {}) {
        this.stopWalking();
        const distance = Math.abs(x - this.x);
        if (distance < 1) return Promise.resolve();
        this.face(x < this.x ? "left" : "right");
        this.walking = true;
        return new Promise((resolve) => {
            this.walk_tween = this.scene.tweens.add({
                targets: this,
                x,
                duration: (distance / speed) * 1000,
                onComplete: () => {
                    this.walk_tween = null;
                    this.walking = false;
                    resolve();
                },
            });
        });
    }

    // Used by PlayerController each frame: direction is -1 (left), 0 (stand) or 1 (right)
    step(direction, delta) {
        if (this.walk_tween) return;
        this.walking = direction !== 0;
        if (!this.walking) return;
        this.face(direction < 0 ? "left" : "right");
        this.x += direction * this.speed * delta / 1000;
    }

    stopWalking() {
        if (this.walk_tween) {
            this.walk_tween.stop();
            this.walk_tween = null;
        }
        this.walking = false;
    }

    tick(time, delta) {
        this.followCarried();
        if (this.speaking_marker.visible) {
            this.speaking_marker.y = this.speaking_marker_y + Math.sin(time / 150) * 3 / this.base_scale;
        }

        if (this.walking) {
            this.walk_time += delta;
        } else {
            this.walk_time = 0;
        }
        const phase = (this.walk_time / 1000) * Math.PI * 2 * 2.2; // ~2.2 steps per second
        const settle = (value, target) => PhaserMath.Linear(value, target, 0.25);

        if (this.legs.length) {
            // Swing legs in opposite directions and bob the body on each step
            const swing = this.walking ? Math.sin(phase) * 0.45 : 0;
            this.legs.forEach((leg, i) => {
                leg.rotation = this.walking ? (i % 2 ? -swing : swing) : settle(leg.rotation, 0);
            });
            const bob = this.walking ? -Math.abs(Math.sin(phase)) * this.frame_height * 0.03 : 0;
            this.rig.y = this.walking ? bob : settle(this.rig.y, 0);
        } else {
            // No legs: waddle side to side with a little hop
            const waddle = this.walking ? Math.sin(phase) * 0.1 : 0;
            this.rig.rotation = this.walking ? waddle : settle(this.rig.rotation, 0);
            const hop = this.walking ? -Math.abs(Math.sin(phase)) * this.frame_height * 0.04 : 0;
            this.rig.y = this.walking ? hop : settle(this.rig.y, 0);
        }
    }
}