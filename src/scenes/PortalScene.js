import { Scene } from "phaser";
import { setupCamera } from "../view";
import { openUI } from "./UIScene";
import { GROUND_Y, PORTAL, DRONE_SPOTS } from "./outsideLayout";
import { addOutsideHouse } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { PlayerController } from "../systems/PlayerController";
import { SkyPortal } from "../systems/portal";
import { DroneSwarm } from "../systems/drones";
import { Jetpack } from "../systems/Jetpack";
import { Hint } from "../systems/hint";
import { playMusic, playSound, stopMusic } from "../systems/audio";

const DAD_STOP_X = 300;     // where Dad (with Joe on his back) stops under the portal
const JETPACK_X = 620;      // where the jetpack lands after being thrown out of the portal
const JETPACK_HEIGHT = 36;

// Scene 4: back outside the house. Mum flies into the portal on her jetpack, screeches, and the
// jetpack gets thrown back out. Dad leaves Joe behind, then the player walks Dad to the jetpack
// to blast off into the portal after her.
export class PortalScene extends Scene {
    constructor() {
        super("PortalScene");
    }

    init() {
        setupCamera(this);
        this.leaving = false;
    }

    async create() {
        playMusic(this, "town-and-title");
        addOutsideHouse(this);
        this.portal = new SkyPortal(this, PORTAL.x, PORTAL.y).showOpen();
        // The two drones left over from Scene 2 are still hanging around
        this.swarm = new DroneSwarm(this, this.portal);
        this.swarm.place([DRONE_SPOTS[0], DRONE_SPOTS[4]]);

        // Dad (giving Joe a piggyback) runs in from the shed, off to the left...
        const dad = new Character(this, "dad", -70, GROUND_Y, { height: 84, facing: "right" });
        const joe = new Character(this, "joe", -70, GROUND_Y, { height: 40, facing: "right" });
        dad.carryOnBack(joe);
        // ...behind Mum, who blasted off on the jetpack she dug up
        const mum = new Character(this, "mum", -70, 380, { height: 70, facing: "right" }).setFloating(true);
        this.jetpack = new Jetpack(this, 0, 0, { height: JETPACK_HEIGHT }).equip(mum).ignite();
        this.cast = { dad, mum, joe };

        const controller = new PlayerController(this, dad, { minX: 60, maxX: 900, footsteps: ["snow-step-1", "snow-step-2", "snow-step-3"] });
        controller.setEnabled(false);
        this.hint = new Hint(this, "Walk Dad to the jetpack   ( ← →  /  A D )");

        this.cameras.main.fadeIn(800, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(false);

        this.cs = new Cutscene(this, { ui, cast: this.cast, controller });
        await this.cs.play(() => this.mumGoesIn(this.cs));

        // The player walks Dad to the jetpack
        this.hint.show();
        controller.addInteraction({
            x: JETPACK_X,
            range: 40,
            label: "Put on the jetpack",
            onInteract: () => this.blastOff(controller),
        });
    }

    async mumGoesIn(cs) {
        const { dad, mum, joe } = this.cast;

        // Mum goes into the portal, with Dad and Joe running after her
        const run = (async () => {
            await cs.wait(700);
            await dad.walkTo(DAD_STOP_X, { speed: 230 }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        })();
        await this.jetIntoPortal(mum, { x: PORTAL.x - 8, duration: 2600 });
        playSound(this, "portal-enter-exit");
        await run;
        await cs.wait(1300);

        // She screeches a very loud cluck from inside
        this.cameras.main.shake(600, 0.001);
        this.portal.pulse();
        await cs.say("mum", "CLUUUUUUCK!!!");

        // The jetpack gets thrown out of the portal and lands next to Dad and Joe
        await this.throwJetpack();
        await cs.wait(300);

        // Joe hops down and steps aside, and Dad turns to him
        dad.carry(null);
        await joe.walkTo(dad.x - 58, { speed: 160 }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        joe.face("right");
        dad.face("left");
        await cs.wait(200);

        await cs.say("dad", "Son, I must leave you here to save both your sister and your mum. Stay put, don't move.");
        await cs.say("joe", "What if the jellyfish knock?");
        await cs.say("dad", "Don't answer.");
        await cs.say("joe", "What if they want to play?");
        await cs.say("dad", "DON'T ANSWER.");
    }

    // Flies a jetpack wearer into the portal. They fly to just under it (along a curve that bends
    // through `bend`), look up at it, then boost straight up through it.
    async jetIntoPortal(character, { x = PORTAL.x, duration = 2400, ease = "Sine.Out", bend = null } = {}) {
        const start = { x: character.x, y: character.y };
        const end = this.portal.beneath(character, x);
        const control = bend ?? { x: (start.x + end.x) / 2, y: Math.max(start.y, end.y) + 10 };
        await character.flyAlong((t) => {
            const u = 1 - t;
            return {
                x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
                y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
            };
        }, { duration, ease });

        // A beat: tips their head back to look up at it, and the flames roar
        await new Promise((resolve) => this.tweens.add({
            targets: character,
            angle: character.facing === "left" ? 12 : -12,
            duration: 350,
            ease: "Sine.Out",
            onComplete: resolve,
        }));
        this.jetpack.ignite(true, 1.6);
        await this.cs.wait(200);
        await this.portal.swallow([character], { duration: 650 });

        // The end of this section of the game, stop the music.
        this.events.once("shutdown", () => stopMusic());
    }

    // Drops out through the portal, tumbling in an arc, and lands with a little bounce
    throwJetpack() {
        // Starts just above the portal's line, hidden by its mask, and falls out of it
        const start = { x: PORTAL.x, y: PORTAL.y - JETPACK_HEIGHT / 2 - 14 };
        const control = { x: PORTAL.x + 40, y: PORTAL.y + 150 };
        const end = { x: JETPACK_X, y: GROUND_Y - JETPACK_HEIGHT / 2 };
        const jetpack = this.portal.applyMask(this.jetpack.unequip(start.x, start.y).ignite(false));
        this.portal.pulse();
        this.portal.ripple(start.x, { width: 34, depth: 2 });
        const progress = { t: 0 };
        playSound(this, "portal-enter-exit");
        return new Promise((resolve) => {
            this.tweens.add({
                targets: progress,
                t: 1,
                duration: 1100,
                ease: "Sine.In",
                onUpdate: () => {
                    const t = progress.t;
                    const u = 1 - t;
                    jetpack.setPosition(
                        u * u * start.x + 2 * u * t * control.x + t * t * end.x,
                        u * u * start.y + 2 * u * t * control.y + t * t * end.y,
                    );
                    jetpack.setAngle(540 * t);
                },
                onComplete: () => {
                    playSound(this, "snow-impact");
                    this.cameras.main.shake(150, 0.0005);
                    this.tweens.add({ targets: jetpack, y: end.y - 10, duration: 110, ease: "Sine.Out", yoyo: true, onComplete: resolve });
                },
            });
        });
    }

    async blastOff(controller) {
        if (this.leaving) return;
        this.leaving = true;
        controller.setEnabled(false);
        this.hint.hide();
        const { dad, joe } = this.cast;
        const cs = this.cs;

        // Dad puts the jetpack on and fires it up
        await dad.walkTo(JETPACK_X, {}, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        this.jetpack.equip(dad);
        dad.face(PORTAL.x < dad.x ? "left" : "right");
        joe.face(dad.x < joe.x ? "left" : "right");
        await cs.wait(400);
        this.jetpack.ignite();
        this.cameras.main.shake(500, 0.0007);
        await cs.wait(500);

        // Dad blasts off into the portal: up off the ground first, then curving over to it
        dad.setFloating(true);
        this.jetpack.ignite(true, 1.25);
        await this.jetIntoPortal(dad, {
            x: PORTAL.x + 6,
            duration: 1500,
            ease: "Sine.InOut",
            bend: { x: dad.x, y: this.portal.beneath(dad).y + 30 },
        });
        playSound(this, "portal-enter-exit");
        // A white-out through the portal, into Scene 5 (which fades in from white)
        this.cameras.main.fadeOut(700, 255, 255, 255);
        this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("JellyfishCentralScene"));
    }
}