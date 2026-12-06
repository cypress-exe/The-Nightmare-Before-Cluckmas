import { Scene, BlendModes } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";
import { openUI } from "./UIScene";
import { addBackdrop } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { addSnow } from "../systems/snow";

// Positions in view pixels (960x540), measured from the outside-house art
const GROUND_Y = 498;       // feet level on the snow
const HOUSE_DOOR_X = 220;   // the family comes out of the big house's door
// Photo spots, left to right: Jane next to Dad, Dad and Mum in the middle (by the tree), Joe next to Mum
const SPOTS = { jane: 392, dad: 448, mum: 588, joe: 652 };

// Scene 1, part 2: the family photo by the tree, seen through the off-screen photographer's camera.
// Plays as a cutscene and ends when the ground begins to shake.
export class OutsideHouseScene extends Scene {
    constructor() {
        super("OutsideHouseScene");
    }

    init() {
        setupCamera(this);
    }

    async create() {
        // Extra snow below the backdrop, so the ground shake never shows past its bottom edge
        this.add.rectangle(VIEW_WIDTH / 2, VIEW_HEIGHT, VIEW_WIDTH + 200, 120, 0xffffff).setOrigin(0.5, 0);
        addBackdrop(this, "outside-house");

        // Make the tree lights twinkle by pulsing a glowing copy of the lights layer
        const lights = addBackdrop(this, "outside-house-lights").setBlendMode(BlendModes.ADD).setAlpha(0);
        this.tweens.add({ targets: lights, alpha: 0.8, duration: 900, yoyo: true, repeat: -1, ease: "Sine.InOut" });

        // Everyone starts inside the front door (invisible) and steps out
        const dad = new Character(this, "dad", HOUSE_DOOR_X, GROUND_Y, { height: 84 }).setAlpha(0);
        const mum = new Character(this, "mum", HOUSE_DOOR_X, GROUND_Y, { height: 70 }).setAlpha(0);
        const joe = new Character(this, "joe", HOUSE_DOOR_X, GROUND_Y, { height: 40 }).setAlpha(0);
        const jane = new Character(this, "jane", HOUSE_DOOR_X, GROUND_Y, { height: 28 }).setAlpha(0);
        mum.carry(jane);
        this.cast = { dad, mum, joe, jane };

        // Snow falls in front of everything
        addSnow(this, { alpha: { min: 0.45, max: 0.95 }, scale: { min: 0.6, max: 1.4 }, frequency: 45 }).setDepth(10);

        this.cameras.main.fadeIn(1000, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(true);
        this.events.once("shutdown", () => ui.viewfinder.setVisible(false));

        const cs = new Cutscene(this, { ui, cast: this.cast });
        await cs.play(() => this.photoShoot(cs));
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
                await mum.walkTo(SPOTS.jane - dir * mum.carry_offset.x);
                mum.carry(null);
                await cs.wait(250);
                await mum.walkTo(SPOTS.mum);
            })(),
            (async () => {
                await cs.wait(400);
                await dad.walkTo(SPOTS.dad);
            })(),
            joe.walkTo(SPOTS.joe),
        ]);
        dad.face("right");
        mum.face("left");
        joe.face("left");
        // The photographer frames the shot
        await cs.focus({ x: (SPOTS.jane + SPOTS.joe) / 2, y: GROUND_Y - 70 }, { zoom: 1.35, duration: 900 });
        await cs.wait(400);

        // Joe looks at Mum
        await this.hop(joe);
        await cs.say("joe", "When will Jane be able to open presents?");
        await cs.say("mum", "Next year hun, next ye...", { autoAdvance: 120 });
        cs.hideDialogue();

        // The ground begins to shake
        await this.groundShake(cs);
        // TODO: continue the story here (next scene)
    }

    // Fade a character in at the house door and walk them out to x (null = carried, just fade in)
    stepOut(character, x, delay) {
        return new Promise((resolve) => {
            this.time.delayedCall(delay, async () => {
                this.tweens.add({ targets: character, alpha: 1, duration: 400 });
                if (x !== null) await character.walkTo(x);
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
        for (const [duration, intensity] of [[900, 0.002], [900, 0.005], [1600, 0.011]]) {
            camera.shake(duration, intensity);
            await cs.wait(duration);
        }
    }
}