import { GameObjects } from "phaser";
import { volumeOf } from "./audio";

// The jetpack art is a 183x340 canvas: the pack itself is the top 228px and the flames hang below.
const PACK_HEIGHT = 228;
const PACK_CENTER_Y = 114 / 340;    // origin at the middle of the pack, so the flames sit under it

// Mum's jetpack. It can lie on the ground, or be worn (then it moves, bobs and flips with the wearer).
//
//   const jetpack = new Jetpack(this, 250, 480);    // lying around
//   jetpack.equip(dad).ignite();                    // on Dad's back, flames on
//   jetpack.unequip(370, 200);                      // off again, back in the scene at (370, 200)
export class Jetpack extends GameObjects.Container {
    constructor(scene, x, y, { height = 36 } = {}) {
        super(scene, x, y);
        this.ground_height = height;
        this.wearer = null;
        this.flicker = null;

        this.flames = scene.add.image(0, 0, "jetpack-flames").setOrigin(0.5, PACK_CENTER_Y).setVisible(false);
        this.pack = scene.add.image(0, 0, "jetpack-body").setOrigin(0.5, PACK_CENTER_Y);
        this.add([this.flames, this.pack]);
        this.setScale(height / PACK_HEIGHT);
        scene.add.existing(this);
    }

    destroy(fromScene) {
        // Stop thrust sound
        this.thrustSound?.destroy();
        this.thrustSound = null;
        
        // Propegate Signal
        super.destroy(fromScene);
    }

    // Put it on a character's back (behind their body). It's sized and centred on the character's
    // "body" part rather than their whole art, so hats and legs don't throw it off.
    equip(character) {
        this.unequip(this.x, this.y);
        this.clearMask();
        this.removeFromDisplayList();
        this.setAngle(0);
        const fw = character.frame_width;
        const fh = character.frame_height;
        const [x0, y0, x1, y1] = character.part_boxes.body ?? [0, 0, fw, fh];
        // The art faces right, so the back is the left side of the body
        const back_x = (x0 + x1) / 2 - (x1 - x0) * 0.3;
        const middle_y = (y0 + y1) / 2;
        this.setPosition(back_x - fw / 2, middle_y - fh);
        this.setScale(((y1 - y0) * 0.75) / PACK_HEIGHT);
        character.rig.addAt(this, 0);
        this.wearer = character;
        return this;
    }

    // Take it off and put it back in the scene at (x, y), at its normal size
    unequip(x, y) {
        if (this.wearer) {
            this.wearer.rig.remove(this);
            this.wearer = null;
            this.addToDisplayList();
        }
        this.setPosition(x, y).setScale(this.ground_height / PACK_HEIGHT).setAlpha(1).setVisible(true);
        return this;
    }

    // Flames on (flickering) or off. power > 1 makes them bigger, e.g. for a boost upward.
    ignite(on = true, power = 1) {
        this.flicker?.remove();
        this.flicker = null;
        this.flames.setVisible(on).setAlpha(1).setScale(power);
        if (on) {
            this.flicker = this.scene.tweens.add({
                targets: this.flames,
                alpha: { from: 0.7, to: 1 },
                scaleY: { from: 0.9 * power, to: 1.08 * power },
                duration: 70,
                yoyo: true,
                repeat: -1,
            });
        }

        // Sounds
        if (on) {
            this.thrustSound ??= this.scene.sound.add("jetpack_fire", { loop: true, volume: volumeOf("jetpack_fire") });
            if (!this.thrustSound.isPlaying) {
                // Don't restart if already running
                this.thrustSound.play();
            }

        } else {
            this.thrustSound?.stop();
        }

        return this;
    }
}