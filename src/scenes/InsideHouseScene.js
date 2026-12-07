import { Scene } from "phaser";
import { setupCamera } from "../view";
import { openUI } from "./UIScene";
import { addBackdrop } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { PlayerController } from "../systems/PlayerController";
import { Hint } from "../systems/hint";
import { playMusic, playSound } from "../systems/audio";

// Positions in view pixels (960x540), measured from the inside-house art
const FLOOR_Y = 448;    // feet level on the brick floor
const DOOR_X = 753;     // middle of the front door

// Scene 1, part 1: the family in the living room getting ready for Cluckmas photos.
// The opening plays as a cutscene, then the player walks Dad to the front door to go outside.
export class InsideHouseScene extends Scene {
    constructor() {
        super("InsideHouseScene");
    }

    init() {
        setupCamera(this);
        this.leaving = false;
    }

    async create() {
        //Start playing the 'town-and-title' music for this section of the game.
        playMusic(this, "town-and-title");

        addBackdrop(this, "inside-house");

        const dad = new Character(this, "dad", 190, FLOOR_Y, { height: 120 });
        const mum = new Character(this, "mum", 320, FLOOR_Y, { height: 100 });
        const jane = new Character(this, "jane", 440, FLOOR_Y, { height: 40 });
        const joe = new Character(this, "joe", 520, FLOOR_Y, { height: 55, facing: "left" });
        this.cast = { dad, mum, joe, jane };

        const controller = new PlayerController(this, dad, { minX: 60, maxX: 900 });
        controller.setEnabled(false);

        this.hint = new Hint(this, "Walk Dad to the front door   ( \u2190 \u2192  /  A D )");

        this.cameras.main.fadeIn(800, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(false);

        const cs = new Cutscene(this, { ui, cast: this.cast, controller });
        await cs.wait(900);
        await cs.play(() => this.opening(cs));

        // Free to walk: everyone else heads toward the door and waits
        this.hint.show();
        mum.walkTo(640).then(() => mum.face("left"));
        joe.walkTo(535).then(() => joe.face("left"));
        controller.addInteraction({
            x: DOOR_X,
            range: 90,  // anywhere in front of the door
            label: "Go outside",
            onInteract: () => this.goOutside(controller, cs),
        });
    }

    async opening(cs) {
        const { dad, mum, joe, jane } = this.cast;

        await cs.say("mum", "Are you guys ready to take photos for Cluckmas?");
        // Jane just sits there because she is an egg.
        await cs.wait(600);
        await cs.say("dad", "Well of course honey, this is the first Cluckmas with the both of them.");

        // Camera zooms in on Jane and stays on her. Jane just sits there because she is an egg.
        await cs.focus(jane, { zoom: 2, duration: 500 });
        await cs.wait(400);
        await cs.say("joe", "Are you ready Jane?!?!");

        // Camera zooms in closer on Jane. Jane just sits there because she is an egg.
        // (aimed a little above her, so she sits lower in the frame, clear of the dialogue box)
        await cs.focus({ x: jane.x, y: jane.y - jane.displayHeight / 2 - 24 }, { zoom: 2.8, duration: 400 });
        await cs.wait(600);
        await cs.say("jane", "...");
        // The egg leans a bit to the right and moves back, almost like an approving nod
        await this.eggNod(jane);
        await cs.wait(150);

        // Mum picks up the egg and gives it a kiss (walking over while the camera zooms back out)
        await Promise.all([cs.resetCamera({ duration: 500 }), mum.walkTo(jane.x - 34)]);
        mum.face("right").carry(jane);
        await this.kiss(mum, jane);

        await cs.say("mum", "Let's go outside and see our tree, and take some new family photos! I can't wait for my Mum to be jealous of us.");
        await cs.say("dad", "Hun, she died last year.");
        await cs.say("mum", "I know.");
        await cs.wait(450);
        await cs.say("dad", "Umm... ok?");
        await cs.say("mum", "Let's get this show on the road.");
    }

    eggNod(jane) {
        const x = jane.x;
        return new Promise((resolve) => {
            this.tweens.chain({
                targets: jane,
                tweens: [
                    { angle: 14, x: x + 3, duration: 200, ease: "Sine.Out" },
                    { angle: 0, x, duration: 250, delay: 100, ease: "Sine.InOut" },
                ],
                onComplete: resolve,
            });
        });
    }

    kiss(mum, jane) {
        if (!this.textures.exists("heart")) {
            const g = this.make.graphics({}, false);
            g.fillStyle(0xff4d6d, 1);
            g.fillCircle(8, 8, 8);
            g.fillCircle(20, 8, 8);
            g.fillTriangle(0.5, 11, 27.5, 11, 14, 27);
            g.generateTexture("heart", 28, 28);
            g.destroy();
        }
        const heart = this.add.image(jane.x, jane.headY, "heart").setScale(0.6).setDepth(20);
        // Mum leans in, then a little heart floats up
        this.tweens.add({ targets: mum, angle: 8, duration: 150, yoyo: true, hold: 150 });
        this.tweens.add({
            targets: heart,
            y: heart.y - 34,
            alpha: 0,
            scale: 0.9,
            delay: 150,
            duration: 800,
            ease: "Sine.Out",
            onComplete: () => heart.destroy(),
        });
        // Playing a cute kiss sound.
        playSound(this, "short-kiss");
        // Resolves once the kiss lands; the heart keeps floating while the next line starts
        return new Promise((resolve) => this.time.delayedCall(450, resolve));
    }

    async goOutside(controller, cs) {
        if (this.leaving) return;
        playSound(this, "door-open");
        this.leaving = true;
        controller.setEnabled(false);
        this.hint.hide();
        await this.cast.dad.walkTo(DOOR_X);
        await cs.fadeOut(700);
        this.scene.start("OutsideHouseScene");
    }
}