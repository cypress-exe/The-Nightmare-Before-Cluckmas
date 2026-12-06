import { BlendModes } from "phaser";
import { textStyle } from "../fonts";
import { RENDER_SCALE } from "../view";
import { art, artPoint, FULL_FUEL, BASEMENT } from "./jellyfishLayout";

const ZAP_LINE = "Ouch! Maybe instead of going through them, I can go over them.";
const GUARD_TOUCH = 0.7;        // how much of a guard's box counts for touching (the dome, not the wisps)
const CAVE_COLOR = 0xa349a4;    // the background behind the green portal (covers it while it's shut)
const LADDER_HINT = "Climb with W / ↑  (S / ↓ to climb down)";
const FLY_HINT = "Full tank! Hold SPACE to fly over the jellyfish.";
const PORTAL_HINT = "A portal opened! Press E at it to go through.";
const CLIMB_HINT = "Papa's up above. Find a way up: try the far left.";

// Scene 7: the basement, a chapter of JellyfishCentralScene (it shares the level, Dad, the lights
// and the controls; the scene calls update() every frame).
//
// Dad lands at the bottom of the shaft. Walking left, the guard jellyfish fill the chamber under
// Papa's floor: touching one zaps him back. Up the ladder is the eggs-and-hats room, with the full
// fuel and the Jelly Juice (E to grab them). With a full tank he flies over the guards, and the
// green portal opens (E to go through to Jelly Mama, Scene 7.1), or he finds his own way up to Papa.
export class Basement {
    constructor(scene) {
        this.scene = scene;
        this.zapped = false;            // has he been zapped yet (the line plays once)
        this.invulnerableUntil = 0;
        this.portalOpen = false;
        this.hints = {};                // which hints have been shown (each shows once)
        this.currentHint = null;
        this.buildGuards();
        this.buildEggRoom();
        this.buildPortal();
        scene.controller.ladders = [ladderInWorld()];
    }

    // --- Building -----------------------------------------------------------------------------

    // A block of jellyfish hovering across the chamber. They're Papa's too, but their wires don't
    // reach down here (PLACEHOLDER: no art for guards; they're the drone art, see ASSETS_TODO.md)
    buildGuards() {
        const scene = this.scene;
        this.guards = [];
        BASEMENT.guards.rows.forEach((y, row) => {
            BASEMENT.guards.columns.forEach((x, column) => {
                const stagger = row % 2 ? BASEMENT.guards.stagger : 0;
                const [guard] = scene.swarm.place([{ x: art(x + stagger), y: art(y) }]);
                scene.swarm.cut(guard);
                guard.setDepth(scene.depth.drones).face(column % 2 ? "left" : "right");
                // A slow drift side to side, each out of step
                scene.tweens.add({
                    targets: guard,
                    x: guard.x + 10,
                    duration: 1400 + Math.random() * 800,
                    ease: "Sine.InOut",
                    yoyo: true,
                    repeat: -1,
                    delay: Math.random() * 1200,
                });
                this.guards.push(guard);
            });
        });
        // Their faint glow, so the player can see the wall of them in the dark
        scene.lighting.addLight({ ...artPoint(BASEMENT.guardLight), radius: 330, intensity: 0.55, glow: 0xffa64d, glowAlpha: 0.2 });
    }

    // The eggs-and-hats room: the shelf (art to come) and the two cans
    buildEggRoom() {
        const scene = this.scene;
        const floorY = art(BASEMENT.eggRoom.floorY);
        this.cans = scene.add.container(art(BASEMENT.cans.x), floorY).setDepth(scene.depth.floorThings);
        this.cans.add([makeCan(scene, 0, 0, "FUEL"), makeCan(scene, art(BASEMENT.cans.gap), 0, "JELLY")]);
        scene.lighting.addLight({ x: art(BASEMENT.cans.x + 40), y: floorY - 40, radius: 220, intensity: 0.6, glow: 0xffd28a, glowAlpha: 0.15 });

        const c = scene.controller;
        c.addInteraction({
            x: art(BASEMENT.shelf.x + 120),
            y: floorY,
            range: 70,
            label: "Look at the shelf",
            onInteract: () => scene.cs.play(async (cs) => {
                await cs.say("dad", "Eggs... hats... bows. Every one of these hats was somebody's dad. Every bow, somebody's mum.");
            }),
        });
        this.removeCans = c.addInteraction({
            x: art(BASEMENT.cans.x + BASEMENT.cans.gap / 2),
            y: floorY,
            range: 40,
            label: "Grab the cans",
            onInteract: () => {
                this.removeCans();
                this.grabCans();
            },
        });
    }

    // The green portal is in the art (walls layer); it starts shut: covered over with the cave's
    // colour, with a faint ring where it'll open (behind the throne wires). It opens once he's past
    // the guards.
    buildPortal() {
        const scene = this.scene;
        const p = BASEMENT.portal;
        this.portalCover = scene.add.ellipse(art(p.x), art(p.y), art(p.rx * 2 + 24), art(p.ry * 2 + 24), CAVE_COLOR)
            .setStrokeStyle(1.5, 0x3d1440, 0.6)
            .setDepth(scene.depth.portalCover);
        scene.lighting.setLightOn(scene.portalLight, false);
    }

    // --- The story ----------------------------------------------------------------------------

    // The full tank: more fuel, and enough power to lift him mid-air (see jetpackPhysics.js)
    fillTank() {
        const c = this.scene.controller;
        c.setMaxFuel(FULL_FUEL);
        c.body.fuel = FULL_FUEL;
        c.tuning = { ...c.tuning, airLift: true };
    }

    async grabCans() {
        const scene = this.scene;
        await scene.cs.play(async (cs) => {
            await cs.say("dad", "Jetpack fuel! A whole can of it.");
            this.fillTank();
            scene.tweens.add({ targets: this.cans.list[0], alpha: 0, duration: 400 });
            await cs.wait(500);
            await cs.say("dad", "And this one's the same can, but it says... \"Jelly Juice. Highly flammable.\"");
            await cs.say("dad", "That could come in handy.");
            scene.tweens.add({ targets: this.cans, alpha: 0, duration: 400 });
        });
        scene.hasJuice = true;
        this.showHint("fly", FLY_HINT);
    }

    // Coming back out of the portal (or skipping ahead): Scene 7 is already done
    skipToOpenPortal() {
        this.removeCans();
        this.fillTank();
        this.scene.hasJuice = true;
        this.cans.setVisible(false);
        Object.assign(this.hints, { ladder: true, fly: true, portal: true });
        this.portalCover.setVisible(false);
        this.scene.lighting.setLightOn(this.scene.portalLight, true);
        this.portalOpen = true;
        this.addPortalInteraction();
    }

    openPortal() {
        const scene = this.scene;
        this.portalOpen = true;
        const p = artPoint(BASEMENT.portal);
        scene.cameras.main.shake(600, 0.004);
        scene.lighting.reveal(p.x, p.y, 260);
        // The cover shrinks away: the portal swirls open from its middle
        scene.tweens.add({ targets: this.portalCover, scaleX: 0, scaleY: 0, duration: 1100, ease: "Back.In" });
        const flash = scene.add.ellipse(p.x, p.y, art(BASEMENT.portal.rx * 2), art(BASEMENT.portal.ry * 2), 0x7dffa0, 0.8)
            .setBlendMode(BlendModes.ADD).setDepth(scene.depth.portalCover + 0.1).setScale(0.1);
        scene.tweens.add({ targets: flash, scale: 1.2, alpha: 0, duration: 1300, ease: "Sine.Out", onComplete: () => flash.destroy() });
        scene.time.delayedCall(900, () => scene.lighting.setLightOn(scene.portalLight, true));
        this.showHint("portal", PORTAL_HINT);
        this.addPortalInteraction();
    }

    addPortalInteraction() {
        const scene = this.scene;
        scene.controller.addInteraction({
            x: art(BASEMENT.portal.x),
            y: art(BASEMENT.portalFloorY),
            yRange: 50,
            range: 45,
            label: "Go through the portal",
            when: () => scene.papaFight.stage === "waiting",
            onInteract: () => scene.intoGreenPortal(),
        });
    }

    // Zapped by a guard: knocked back the way he came
    zap(guard) {
        const scene = this.scene;
        const dad = scene.cast.dad;
        this.invulnerableUntil = scene.time.now + 1200;
        scene.controller.knockback(Math.sign((dad.x - guard.x) || 1) * 2, { lift: 320, duration: 420 });
        scene.cameras.main.shake(220, 0.006);
        // A flash on Dad and a spark where they touched
        dad.rig.list.forEach((part) => part.setTintFill?.(0xfff6b0));
        scene.time.delayedCall(140, () => dad.rig.list.forEach((part) => part.clearTint?.()));
        const spark = scene.add.circle((dad.x + guard.x) / 2, dad.y - 40, 10, 0xfff3a0, 0.9)
            .setBlendMode(BlendModes.ADD).setDepth(scene.depth.dad + 1);
        scene.tweens.add({ targets: spark, scale: 2.6, alpha: 0, duration: 300, onComplete: () => spark.destroy() });
        if (!this.zapped) {
            this.zapped = true;
            scene.time.delayedCall(450, () => {
                if (scene.cs.playing || scene.leaving) return;
                scene.cs.play((cs) => cs.say("dad", ZAP_LINE));
            });
        }
    }

    showHint(key, text) {
        if (this.hints[key]) return;
        this.hints[key] = true;
        this.scene.hint.setText(text).show();
        this.currentHint = key;
    }

    hideHint(key) {
        if (this.currentHint !== key) return;
        this.currentHint = null;
        this.scene.hint.hide();
    }

    // --- Every frame --------------------------------------------------------------------------

    update(time) {
        const scene = this.scene;
        const dad = scene.cast.dad;
        const c = scene.controller;
        const body = c.body;

        // Touching a guard
        if (c.enabled && time > this.invulnerableUntil) {
            const dadBox = { x1: dad.x - body.halfWidth, x2: dad.x + body.halfWidth, y1: dad.y - body.height, y2: dad.y };
            for (const guard of this.guards) {
                const b = guard.getBounds();
                const shrinkX = b.width * (1 - GUARD_TOUCH) / 2;
                const shrinkY = b.height * (1 - GUARD_TOUCH) / 2;
                if (dadBox.x2 > b.x + shrinkX && dadBox.x1 < b.right - shrinkX && dadBox.y2 > b.y + shrinkY && dadBox.y1 < b.bottom - shrinkY) {
                    this.zap(guard);
                    break;
                }
            }
        }
        // Flicker while he can't be zapped again (and always back to solid afterwards)
        this.flickering = flicker(dad, time < this.invulnerableUntil, this.flickering, time);

        // The ladder hint, the first time he's at its foot; gone once he's up
        const ladder = ladderInWorld();
        if (body.onGround && Math.abs(dad.x - ladder.x) < 60 && Math.abs(dad.y - ladder.bottom) < 10) {
            this.showHint("ladder", LADDER_HINT);
        }
        if (dad.y < art(BASEMENT.eggRoom.floorY) + 10 && dad.x < art(BASEMENT.eggRoom.x2)) this.hideHint("ladder");

        // Over the guards with a full tank: the portal opens
        if (!this.portalOpen && scene.hasJuice && body.onGround && dad.x < art(BASEMENT.pastGuards)) {
            this.hideHint("fly");
            this.openPortal();
        }

        // Away from the portal: where next
        if (this.portalOpen && body.onGround && Math.abs(dad.x - art(BASEMENT.portal.x)) > 80
            && scene.papaFight.stage === "waiting" && !scene.cs.playing) {
            this.hideHint("portal");
            this.showHint("climb", CLIMB_HINT);
        }
        if (scene.papaFight.stage !== "waiting") this.hideHint("climb");
    }
}

// Dad flickers while `on`; the frame it stops, he's solid again. Returns `on` (pass it back in next frame).
export function flicker(dad, on, wasOn, time) {
    if (on) dad.setAlpha(0.55 + 0.45 * Math.round((time / 80) % 1));
    else if (wasOn) dad.setAlpha(1);
    return on;
}

// A red jerry can with a label, its bottom-middle at (x, y). The fuel and the Jelly Juice come in
// the same can. The spout is at (-2, -30) from there.
// PLACEHOLDER: drawn in code (see ASSETS_TODO.md)
export function makeCan(scene, x, y, label) {
    const g = scene.add.graphics();
    g.fillStyle(0xb3261e).fillRoundedRect(-9, -26, 18, 26, 3);
    g.fillStyle(0x7d1a15).fillRect(-5, -30, 6, 5);
    g.lineStyle(1, 0x2a0b09).strokeRoundedRect(-9, -26, 18, 26, 3);
    g.fillStyle(0xf2e6c9).fillRect(-7, -18, 14, 9);
    const text = scene.add.text(0, -13.5, label, textStyle(3.2, { color: "#1b1b1b", strokeThickness: 0, resolution: RENDER_SCALE * 4 }))
        .setOrigin(0.5);
    return scene.add.container(x, y, [g, text]);
}

// The ladder in world units (see ladder.js)
export function ladderInWorld() {
    const l = BASEMENT.ladder;
    return {
        x: art(l.x), halfWidth: art(l.halfWidth), top: art(l.top), bottom: art(l.bottom),
        exitLeft: art(l.exitLeft), exitRight: art(l.exitRight),
    };
}
