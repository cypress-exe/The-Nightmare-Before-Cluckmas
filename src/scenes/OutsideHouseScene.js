import { Scene } from "phaser";
import { RENDER_SCALE, setupCamera } from "../view";
import { openUI } from "./UIScene";
import { GROUND_Y, PORTAL, DRONE_SPOTS } from "./outsideLayout";
import { addOutsideHouse } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { SkyPortal } from "../systems/portal";
import { DroneSwarm } from "../systems/drones";
import { FOOTSTEPS, playMusic, playSound } from "../systems/audio";

// Positions in view pixels (960x540), measured from the outside-house art (more in outsideLayout.js)
const HOUSE_DOOR_X = 220;   // the family comes out of the big house's door
// Photo spots, left to right: Jane next to Dad, Dad and Mum in the middle (by the tree), Joe next to Mum
const SPOTS = { jane: 392, dad: 448, mum: 588, joe: 652 };
// The photographer's framing of the family
const PHOTO_FRAME = { x: (SPOTS.jane + SPOTS.joe) / 2, y: GROUND_Y - 70 };
const PHOTO_ZOOM = 1.35;

// Scene 1, part 2: the family photo by the tree, seen through the off-screen photographer's camera.
// Then Scene 2: the ground shakes, a portal opens in the sky, jellyfish drones steal Jane, and the
// family runs for the shed. Plays as one cutscene.
// Start it with { from: "invasion" } to skip straight to Scene 2 (the family already posing).
export class OutsideHouseScene extends Scene {
    constructor() {
        super("OutsideHouseScene");
    }

    init(data) {
        setupCamera(this);
        this.start_at = data?.from ?? "photo";
    }

    async create() {
        playMusic(this, "town-and-title");
        addOutsideHouse(this);

        // The portal (closed until Scene 2) and the drones' wires sit behind the family
        this.portal = new SkyPortal(this, PORTAL.x, PORTAL.y);
        this.swarm = new DroneSwarm(this, this.portal);

        // Everyone starts inside the front door (invisible) and steps out
        const dad = new Character(this, "dad", HOUSE_DOOR_X, GROUND_Y, { height: 84 }).setAlpha(0);
        const mum = new Character(this, "mum", HOUSE_DOOR_X, GROUND_Y, { height: 70 }).setAlpha(0);
        const joe = new Character(this, "joe", HOUSE_DOOR_X, GROUND_Y, { height: 40 }).setAlpha(0);
        const jane = new Character(this, "jane", HOUSE_DOOR_X, GROUND_Y, { height: 28 }).setAlpha(0);
        mum.carry(jane);
        this.cast = { dad, mum, joe, jane };

        this.cameras.main.fadeIn(1000, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(true);
        this.events.once("shutdown", () => ui.viewfinder.setVisible(false));

        const cs = new Cutscene(this, { ui, cast: this.cast });
        if (this.start_at === "invasion") {
            this.posedForPhoto();
            await cs.play(async () => {
                await cs.wait(900);
                await this.invasion(cs);
            });
        } else {
            await cs.play(() => this.photoShoot(cs));
        }
    }

    // Everyone already in place for the photo, framed by the photographer (where Scene 2 starts)
    posedForPhoto() {
        const { dad, mum, joe, jane } = this.cast;
        mum.carry(null);
        for (const [key, character] of Object.entries(this.cast)) {
            character.setPosition(SPOTS[key], GROUND_Y).setAlpha(1);
        }
        dad.face("right");
        mum.face("left");
        joe.face("left");
        jane.face("right");
        const camera = this.cameras.main;
        camera.setZoom(RENDER_SCALE * PHOTO_ZOOM);
        camera.centerOn(PHOTO_FRAME.x, PHOTO_FRAME.y);
    }

    async photoShoot(cs) {
        const { dad, mum, joe, jane } = this.cast;

        // They go outside and it's snowing
        await Promise.all([
            this.stepOut(mum, 340, 300),
            this.stepOut(jane, null, 300),
            this.stepOut(joe, 400, 900),
            this.stepOut(dad, 280, 1500),
        ]);
        // A very picturesque Cluckmas photo, almost too good to be true
        await cs.wait(900);

        await cs.say("photographer", "I need Jane on the left next to Dad, and Mum next to Joe. With both Dad and Mum in the middle.");
        await cs.say("photographer", "Mum and Dad, you guys need to look at each other like you love each other. Who knows if this is the last time you will see each other.");
        await cs.say("photographer", "Joe, you need to look at Jane, as if she can hear us.");
        cs.hideDialogue();

        // They all get into place (Mum sets Jane down on the left first)
        await Promise.all([
            (async () => {
                // Jane is held in front of Mum, so stop short of the spot in the direction she's walking
                const dir = SPOTS.jane > mum.x ? 1 : -1;
                await mum.walkTo(SPOTS.jane - dir * mum.carry_offset.x, {}, FOOTSTEPS);
                mum.carry(null);
                await cs.wait(250);
                await mum.walkTo(SPOTS.mum, {}, FOOTSTEPS);
            })(),
            (async () => {
                await cs.wait(400);
                await dad.walkTo(SPOTS.dad, {}, FOOTSTEPS);
            })(),
            joe.walkTo(SPOTS.joe, {}, FOOTSTEPS),
        ]);
        dad.face("right");
        mum.face("left");
        joe.face("left");
        // The photographer frames the shot
        await cs.focus(PHOTO_FRAME, { zoom: PHOTO_ZOOM, duration: 900 });
        await cs.wait(400);

        // Joe looks at Mum
        await this.hop(joe);
        await cs.say("joe", "When will Jane be able to open presents?");
        await cs.say("mum", "Next year hun, next ye...", { autoAdvance: 120 });
        cs.hideDialogue();

        await this.invasion(cs);
    }

    // ---- Scene 2 ----
    async invasion(cs) {
        const { dad, mum, joe, jane } = this.cast;

        // The ground begins to shake and a portal starts to appear in the sky
        playSound(this, "rumble", { scoped: true });
        await Promise.all([
            this.groundShake(cs),
            (async () => {
                await cs.wait(500);
                cs.ui.viewfinder.fadeOut(900);
                cs.resetCamera({ duration: 1000 });
                await this.portal.open(1800);
            })(),
        ]);
        // Everyone looks up at it
        [dad, mum, joe].forEach((c) => c.face(c.x < PORTAL.x ? "right" : "left"));

        // Orange jellyfish drones appear in the sky
        const drones = await this.swarm.emerge(DRONE_SPOTS);
        await cs.wait(400);

        // One of them dies: its spirit floats out of the body and into the wires
        await this.swarm.kill(drones[3], { onDeath: (drone) => this.whisper("*is dies*", drone) });
        await cs.wait(250);

        await cs.say("dad", "No... Dave told me about this. I thought he was just drunk.");

        await this.stealJane(cs);
        await cs.wait(300);

        // Mum rushes toward the shed
        // (it's off to the left, past the houses)
        const mum_run = mum.walkTo(-80, { speed: 260 }, FOOTSTEPS);
        await cs.wait(350);
        // Dad picks up Joe, puts him on his back, and takes off after her
        await dad.walkTo(joe.x - 24, { speed: 220 }, FOOTSTEPS);
        dad.face("left").carryOnBack(joe);
        await cs.wait(250);
        const dad_run = dad.walkTo(-80, { speed: 230 }, FOOTSTEPS);

        await cs.say(["dad", "joe"], "Where are you going?");
        await cs.say("mum", "The shed.");
        await Promise.all([mum_run, dad_run]);

        // On to Scene 3, at the shed
        await cs.fadeOut(700);
        this.scene.start("ShedScene");
    }

    // The drones swoop down, snatch Jane, and carry her (wriggling) up and back through the portal.
    // The dead drone gets reeled back in at the same time.
    async stealJane(cs) {
        const { dad, mum, joe, jane } = this.cast;
        const drones = this.swarm.drones;
        const [grabber, escort, dead] = [drones[1], drones[2], drones[3]];

        // Two drones peel off and swoop down at her from either side
        await Promise.all([
            grabber.flyAlong(swoop(grabber, { x: jane.x, y: jane.headY + 4 }, -70), { duration: 1300 }),
            escort.flyAlong(swoop(escort, { x: jane.x + 30, y: jane.headY - 12 }, 70), { duration: 1450 }),
        ]);

        // Snatch! Jane gets yanked up with a jolt, and the family jumps
        grabber.carry(jane, { x: 0, y: jane.displayHeight - 4 });
        this.tweens.add({ targets: jane, scaleY: jane.scaleY * 0.8, duration: 90, yoyo: true });
        [dad, mum, joe].forEach((c) => this.hop(c));
        await grabber.moveTo(grabber.x, grabber.y - 20, { duration: 260, ease: "Back.Out", turn: false });

        // Jane wriggles while they carry her off; Mum takes a few steps after her
        const wriggle = this.tweens.add({ targets: jane, angle: { from: -14, to: 14 }, duration: 170, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        mum.walkTo(mum.x - 40, { speed: 150 }, FOOTSTEPS).then(() => mum.face("left"));

        // Up they go, swaying, to just under the portal...
        await Promise.all([
            grabber.flyAlong(sway(grabber, this.portal.beneath(grabber, PORTAL.x - 12), 26, 2), { duration: 2000, turn: false }),
            escort.flyAlong(sway(escort, this.portal.beneath(escort, PORTAL.x + 34), 20, 2.5), { duration: 2150, turn: false }),
            dead.moveTo(PORTAL.x - 50, this.portal.beneath(dead).y, { duration: 1800, ease: "Sine.InOut", turn: false }),
        ]);
        // ...and through it
        await this.portal.swallow([grabber, escort, dead], { duration: 900 });
        playSound(this, "portal-enter-exit");
        wriggle.remove();
        [grabber, escort, dead].forEach((d) => this.swarm.cut(d));
    }

    // A small, faint italic aside that tags along with a drone for a moment, like an easter egg
    whisper(text, drone) {
        const caption = this.add.text(0, 0, text, {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontStyle: "italic",
            fontSize: "9px",
            color: "#ffffff",
            resolution: RENDER_SCALE,
            shadow: { offsetX: 0, offsetY: 1, color: "rgba(7,6,11,0.6)", blur: 2, fill: true },
        }).setOrigin(0, 0.5).setAngle(-6).setAlpha(0).setDepth(5);
        // Beside the body (clear of its spirit rising out of the top), following it as it sags and
        // drifting up a little
        const drift = { y: 0 };
        const follow = () => caption.setPosition(drone.x + 38, drone.y - drone.displayHeight * 0.55 - drift.y);
        follow();
        this.events.on("update", follow);
        this.tweens.add({ targets: drift, y: 6, duration: 2100 });
        this.tweens.chain({
            targets: caption,
            tweens: [
                { alpha: 0.75, delay: 250, duration: 250 },
                { alpha: 0, delay: 1100, duration: 500 },
            ],
            onComplete: () => {
                this.events.off("update", follow);
                caption.destroy();
            },
        });
    }

    // Fade a character in at the house door and walk them out to x (null = carried, just fade in)
    stepOut(character, x, delay) {
        return new Promise((resolve) => {
            this.time.delayedCall(delay, async () => {
                this.tweens.add({ targets: character, alpha: 1, duration: 400 });
                if (x !== null) await character.walkTo(x, {}, FOOTSTEPS);
                resolve();
            });
        });
    }

    hop(character) {
        return new Promise((resolve) => {
            this.tweens.add({
                targets: character,
                y: character.y - 8,
                duration: 140,
                yoyo: true,
                ease: "Sine.Out",
                onComplete: resolve,
            });
        });
    }

    async groundShake(cs) {
        const camera = this.cameras.main;
        for (const [duration, intensity] of [[900, 0.0004], [900, 0.0008], [1600, 0.0013]]) {
            camera.shake(duration, intensity);
            await cs.wait(duration);
        }
    }
}

// A curved swoop from where a character is to `end`, bulging sideways by `side` pixels and up a little
function swoop(character, end, side) {
    const start = { x: character.x, y: character.y };
    const control = { x: (start.x + end.x) / 2 + side, y: Math.min(start.y, end.y) - 40 };
    return (t) => {
        const u = 1 - t;
        return {
            x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
            y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
        };
    };
}

// A path from where a character is to `end`, swaying side to side (`waves` times, `amount` pixels)
// and settling onto `end`
function sway(character, end, amount, waves) {
    const start = { x: character.x, y: character.y };
    return (t) => ({
        x: start.x + (end.x - start.x) * t + Math.sin(t * Math.PI * waves) * amount * (1 - t),
        y: start.y + (end.y - start.y) * t,
    });
}