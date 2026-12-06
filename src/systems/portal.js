import { BlendModes, GameObjects, Math as PhaserMath } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT } from "../view";

const ART_WIDTH = 600;          // sky-portal.png is a flat 600x115 disc
const ART_HEIGHT = 115;
const DISC_ASPECT = ART_HEIGHT / ART_WIDTH;     // also the shape of the ripples
const MASK_MARGIN = 200;        // the mask covers the view plus this much, for camera shakes
const FADE_ABOVE = 12;          // fully hidden this far above the portal's middle line
const FADE_BELOW = 8;           // fully visible this far below it

// The portal in the sky. Starts closed (invisible); open() grows it in.
//
// Things that pass through it (drones and their wires, Jane, Mum, Dad, the jetpack) use its mask:
// anything above the portal's middle line is hidden, with a soft edge. So they disappear into it (or
// come out of it) bit by bit rather than all at once.
//
//   const portal = new SkyPortal(this, 370, 190);
//   await portal.open();
//   portal.applyMask(drone);                // drone now vanishes above the portal's middle line
//   await portal.swallow([drone]);          // rises up through the portal, then is hidden
//
// To fly something in cleanly, bring it to portal.beneath(it) first (just under the disc, nothing
// crossing yet), then swallow it: it rises straight up through it, with a ripple where it crosses.
export class SkyPortal extends GameObjects.Container {
    constructor(scene, x, y, { width = 240 } = {}) {
        super(scene, x, y);
        this.open_scale = width / ART_WIDTH;

        this.disc = scene.add.image(0, 0, "sky-portal");
        // A glowing copy on top that pulses, so the portal looks alive
        this.glow = scene.add.image(0, 0, "sky-portal").setBlendMode(BlendModes.ADD).setAlpha(0);
        // Flashes bright when the portal pulses
        this.flare = scene.add.image(0, 0, "sky-portal").setBlendMode(BlendModes.ADD).setAlpha(0);
        this.add([this.disc, this.glow, this.flare]);
        this.setScale(0);
        scene.add.existing(this);

        scene.tweens.add({ targets: this.glow, alpha: { from: 0.1, to: 0.55 }, duration: 650, yoyo: true, repeat: -1 });
        // Slow "breathing" of the disc
        scene.tweens.add({ targets: this.disc, scaleY: { from: 0.85, to: 1.12 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.InOut" });

        // (Not called `mask`: that's Phaser's own property, and would mask the portal itself)
        this.plane_mask = this.createPlaneMask();
    }

    // Half-size of the open disc (on average: it breathes a little)
    get radii() {
        return { x: (ART_WIDTH * this.open_scale) / 2, y: (ART_HEIGHT * this.open_scale) / 2 };
    }

    // A mask that shows everything below the portal's middle line and hides everything above it,
    // fading over a few pixels around the line
    createPlaneMask() {
        const scene = this.scene;
        const key = `portal-mask-${this.y}`;
        const width = VIEW_WIDTH + MASK_MARGIN * 2;
        const height = VIEW_HEIGHT + MASK_MARGIN * 2;
        if (!scene.textures.exists(key)) {
            const texture = scene.textures.createCanvas(key, width, height);
            const ctx = texture.getContext();
            const line = this.y + MASK_MARGIN;
            const gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, "rgba(255,255,255,0)");
            gradient.addColorStop((line - FADE_ABOVE) / height, "rgba(255,255,255,0)");
            gradient.addColorStop((line + FADE_BELOW) / height, "rgba(255,255,255,1)");
            gradient.addColorStop(1, "rgba(255,255,255,1)");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
            texture.refresh();
        }
        const image = scene.make.image({ x: -MASK_MARGIN, y: -MASK_MARGIN, key }, false).setOrigin(0);
        return image.createBitmapMask();
    }

    applyMask(object) {
        object.setMask(this.plane_mask);
        return object;
    }

    open(duration = 1800) {
        return new Promise((resolve) => {
            this.scene.tweens.add({
                targets: this,
                scale: this.open_scale,
                duration,
                ease: "Back.Out",
                onComplete: resolve,
            });
        });
    }

    // Already open (e.g. at the start of a later scene)
    showOpen() {
        this.setScale(this.open_scale);
        return this;
    }

    // A quick throb and flash, e.g. when something goes in
    pulse() {
        this.scene.tweens.add({ targets: this, scaleX: this.open_scale * 1.2, duration: 120, yoyo: true, ease: "Sine.Out" });
        this.scene.tweens.add({ targets: this.flare, alpha: { from: 0.85, to: 0 }, duration: 450, ease: "Sine.Out" });
    }

    // Where a Character should be (by its feet) to sit just under the disc, with nothing crossing yet
    beneath(character, x = this.x) {
        const disc_bottom = this.y + (115 * this.open_scale * 1.12) / 2;
        return { x, y: disc_bottom + 6 + character.displayHeight };
    }

    // Rings spreading out across the portal's surface where something passes through it
    ripple(x, { width = 40, depth = 1 } = {}) {
        [0, 140].forEach((delay, i) => {
            const ring = this.scene.add.ellipse(x, this.y, width, width * DISC_ASPECT * 1.6)
                .setStrokeStyle(i ? 1.5 : 2.5, 0xfff1c4, 1)
                .setBlendMode(BlendModes.ADD)
                .setDepth(depth)
                .setAlpha(0);
            ring.isFilled = false;
            this.scene.tweens.add({
                targets: ring,
                alpha: { from: 0.9, to: 0 },
                scale: { from: 0.6, to: 1.9 },
                delay,
                duration: 650,
                ease: "Sine.Out",
                onComplete: () => ring.destroy(),
            });
        });
    }

    // The targets (Characters or other objects positioned by their bottom) rise up through the
    // portal and disappear across its line; anything they carry goes with them.
    swallow(targets, { duration = 700 } = {}) {
        const half_opening = (ART_WIDTH * this.open_scale) / 2 - 30;
        return new Promise((resolve) => {
            for (const target of targets) {
                this.applyMask(target);
                if (target.carried) this.applyMask(target.carried);
                // Whatever hangs below the target (e.g. Jane under a drone) has to clear the line too
                const hanging = target.carried ? Math.max(0, target.carry_offset.y) : 0;
                let rippled = false;
                this.scene.tweens.add({
                    targets: target,
                    x: PhaserMath.Clamp(target.x, this.x - half_opening, this.x + half_opening),
                    y: this.y - FADE_ABOVE - 4 - hanging,
                    duration,
                    ease: "Sine.In",
                    onUpdate: () => {
                        // A ripple as its top touches the portal's middle line
                        const top = target.y - (target.displayHeight ?? 0);
                        if (rippled || top > this.y + FADE_BELOW) return;
                        rippled = true;
                        const width = target.frame_width ? target.frame_width * target.base_scale : 40;
                        this.ripple(target.x, { width: width * 0.9, depth: target.depth + 2 });
                    },
                });
            }
            this.scene.time.delayedCall(duration, () => {
                for (const target of targets) {
                    target.setVisible(false);
                    target.carried?.setVisible(false);
                }
                this.pulse();
                resolve();
            });
        });
    }
}