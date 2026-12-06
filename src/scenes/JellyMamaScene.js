import { Scene } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";
import { COLORS, textStyle, titleStyle } from "../fonts";
import { openUI } from "./UIScene";
import { addBackdrop, artRect } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { PlayerController } from "../systems/PlayerController";
import { Hint } from "../systems/hint";
import { Jetpack } from "../systems/Jetpack";
import { JellyComputer } from "../systems/JellyComputer";
import { playMusic } from "../systems/audio";

// The green portal in the lair art's pixels (from public/assets/scenes/the-lair/layers.json)
const PORTAL_ART = { x: 65, y: 224, width: 203, height: 322 };

// Positions in view pixels (960x540), measured from the lair art
const FLOOR_Y = 468;            // feet level on the cave floor
const COMPUTER_HEIGHT = 130;
const MAMA_X = 790;             // Jelly Mama, the computer that screams to life
const TALK_X = 648;             // where Dad stops to talk to her
const LANDING_X = 250;          // where Dad lands after tumbling out of the portal
const CAVE_COLOR = 0x58135e;    // the lair's wall colour (fills the strip the art doesn't cover)
const CABLE_COLOR = 0x2e0f33;

// Scene 7.1: Jelly Mama. Dad comes through the green portal from Jellyfish Central into a cave where
// a computer, Jelly Mama, screams to life. The player walks Dad over,
// talks to her (E), and picks what he asks her (two different conversations). Either way she
// overrides something and the portal comes down to the floor; the player can play her mini-game
// (a placeholder for now) or not, then walks Dad back through the portal (E) to fight Jelly Papa.
export class JellyMamaScene extends Scene {
    constructor() {
        super("JellyMamaScene");
    }

    init() {
        setupCamera(this);
        this.talking = false;
    }

    async create() {
        // The same music as Jellyfish Central, carrying on through the portal and back
        playMusic(this, "jellyfish-central", { fadeIn: 2000 });
        this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, CAVE_COLOR).setOrigin(0);
        const cave = addBackdrop(this, "lair-background");
        addBackdrop(this, "lair-walls");
        this.portal = this.makePortal(cave);
        this.drawCables();

        const mama = new JellyComputer(this, MAMA_X, FLOOR_Y, { height: COMPUTER_HEIGHT }).setDepth(2);
        const dad = new Character(this, "dad", LANDING_X, FLOOR_Y, { height: 84, facing: "right" }).setDepth(3);
        dad.setVisible(false);
        this.jetpack = new Jetpack(this, 0, 0, { height: 36 }).equip(dad);
        this.cast = { dad, mama };

        const controller = new PlayerController(this, dad, { minX: 90, maxX: TALK_X });
        controller.setEnabled(false);
        this.controller = controller;
        this.hint = new Hint(this, "Walk Dad to the computer   ( →  /  D )");
        this.stop_talk = controller.addInteraction({ x: TALK_X, range: 45, label: "Talk", onInteract: () => this.talk() });

        this.cameras.main.fadeIn(800, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(false);

        this.cs = new Cutscene(this, { ui, cast: this.cast, controller });
        await this.cs.play(() => this.arrive(this.cs));
        this.hint.show();
    }

    async talk() {
        this.talking = true;
        this.stop_talk();
        this.hint.hide();
        await this.cs.play(() => this.conversation(this.cs));

        // The player walks Dad back to the portal
        this.hint = new Hint(this, "Walk Dad to the portal   ( ←  /  A )");
        this.hint.show();
        this.stop_portal = this.controller.addInteraction({
            x: this.portal.x + 10,
            range: 45,
            label: "Go through the portal",
            onInteract: () => this.leave(),
        });
    }

    async leave() {
        this.stop_portal();
        this.hint.hide();
        await this.cs.play(() => this.intoPortal(this.cast.dad));
        this.controller.setEnabled(false);
        // Back out of the green portal in Jellyfish Central, for Scene 8 (Papa). Having talked to
        // Jelly Mama is what saves Mum there (Ending 3).
        this.cameras.main.fadeOut(700, 255, 255, 255);
        await new Promise((resolve) => this.cameras.main.once("camerafadeoutcomplete", resolve));
        this.scene.start("JellyfishCentralScene", { from: "portal", metMama: true });
    }

    // The green portal, cut out of its layer so it can move, with a glowing copy that pulses
    makePortal(cave) {
        const box = artRect(cave, PORTAL_ART);
        const texture = this.textures.get("lair-green-portal");
        if (!texture.has("oval")) texture.add("oval", 0, PORTAL_ART.x, PORTAL_ART.y, PORTAL_ART.width, PORTAL_ART.height);
        const portal = this.add.image(box.centerX, box.centerY, "lair-green-portal", "oval").setScale(cave.scaleX).setDepth(1);
        const glow = this.add.image(box.centerX, box.centerY, "lair-green-portal", "oval")
            .setScale(cave.scaleX)
            .setDepth(1)
            .setBlendMode("ADD")
            .setAlpha(0);
        this.tweens.add({ targets: glow, alpha: { from: 0.05, to: 0.35 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        this.tweens.add({ targets: [portal, glow], scaleX: cave.scaleX * 1.03, duration: 1300, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        return { image: portal, glow, base_scale: cave.scaleX, get x() { return portal.x; }, get y() { return portal.y; } };
    }

    // A quick swell and flash when something comes through
    pulsePortal() {
        this.tweens.add({ targets: this.portal.glow, alpha: { from: 0.9, to: 0.1 }, duration: 500, ease: "Sine.Out" });
    }

    // Cables hanging from the ceiling into the top of Jelly Mama
    drawCables() {
        const g = this.add.graphics().setDepth(1);
        g.lineStyle(3, CABLE_COLOR, 1);
        const top = FLOOR_Y - COMPUTER_HEIGHT + 4;
        const cables = [
            [MAMA_X - 50, 20, MAMA_X - 40], [MAMA_X + 10, 0, MAMA_X], [MAMA_X + 70, 30, MAMA_X + 45],
        ];
        for (const [x0, y0, x1] of cables) {
            const sag = { x: (x0 + x1) / 2 + 14, y: (y0 + top) / 2 + 40 };
            g.beginPath();
            g.moveTo(x0, y0);
            for (let i = 1; i <= 20; i++) {
                const p = quadratic({ x: x0, y: y0 }, sag, { x: x1, y: top }, i / 20);
                g.lineTo(p.x, p.y);
            }
            g.strokePath();
        }
    }

    async arrive(cs) {
        const { dad, mama } = this.cast;
        await cs.wait(700);
        await this.tumbleOut(dad);
        await cs.wait(500);

        // Jelly Mama screams to life
        dad.face("right");
        await mama.bootUp();
        await cs.wait(400);
    }

    // Dad comes flying out of the portal, growing as he comes, and lands on the floor
    async tumbleOut(dad) {
        this.pulsePortal();
        const start = { x: this.portal.x, y: this.portal.y + 10 };
        const control = { x: this.portal.x + 80, y: this.portal.y - 70 };
        const end = { x: LANDING_X, y: FLOOR_Y };
        dad.setVisible(true);
        await this.tweenProgress(650, "Sine.In", (t) => {
            const p = quadratic(start, control, end, t);
            dad.setPosition(p.x, p.y).setAngle(-360 * (1 - t));
            scaleCharacter(dad, 0.25 + 0.75 * t);
        });
        dad.setAngle(0).face("right");
        this.puff(LANDING_X, FLOOR_Y);
        await this.tween({ targets: dad.rig, scaleY: 0.85, duration: 90, yoyo: true, ease: "Sine.Out" });
    }

    async conversation(cs) {
        const { dad, mama } = this.cast;
        const computer = { voice: "computer" };
        cs.focus({ x: (TALK_X + MAMA_X) / 2, y: FLOOR_Y - 80 }, { zoom: 1.35, duration: 900 });

        await cs.say("mama", "Beep. Boop. Who are you? Beep. Boop.", computer);
        await cs.say("dad", "I am Dad, son of Dad.");
        await cs.say("mama", "Beep. Boop. Hello. Beep. Boop.", computer);

        // The player picks what Dad asks
        const track = await cs.choose("dad", ["What are you?", "What is this place?"]);
        if (track === 0) await this.trackOne(cs);
        else await this.trackTwo(cs);

        // Both end with her override: the portal comes down to the floor, and the mini-game is offered
        cs.resetCamera({ duration: 700 });
        await this.lowerPortal();
        const play = await cs.choose("dad", ["Play the mini-game", "Not now"]);
        if (play === 0) await this.miniGameCard();
        dad.face("left");
    }

    // Track 1 of 2
    async trackOne(cs) {
        const mama = this.cast.mama;
        const computer = { voice: "computer" };
        await cs.say("dad", "What are you?");
        await cs.say("mama", "Beep. Boop. I am... an... abomination. Beep. Boop.", computer);
        mama.glitch(900);
        await cs.say("mama", "Beep. Boop. You look like a DAD. Beep. Boop.", { voice: "robotic" });
        await cs.say("dad", "I... am... I thought I told you my name.");

        await mama.setMood("displeased");
        await cs.wait(800);
        await cs.say("dad", "My kid and wife are out there. Please, help them.");
        // She softens before she answers
        await mama.setMood("sympathetic");
        await cs.wait(600);
        await cs.say("mama", "Beep... boop. I know.", computer);
        await cs.say("dad", "Please. Save them.");

        await mama.setMood("sad");
        await cs.wait(800);
        await cs.say("dad", "Please.");
        // The one moment she drops the robot voice
        await mama.glitch(500);
        await cs.say("mama", "Beep... I used to have kids, once.", { voice: "quiet" });
        await cs.say("dad", "Then please...");

        await mama.glitch(500);
        await mama.setMood("neutral");
        await cs.say("mama", "Override successful. Please enjoy this mini-game.", computer);
    }

    // Track 2 of 2
    async trackTwo(cs) {
        const mama = this.cast.mama;
        const computer = { voice: "computer" };
        await cs.say("dad", "What is this place?");
        await cs.say("mama", "Beep. Boop. This place is not to be spoken of. Beep. Boop.", computer);
        await cs.say("dad", "This place being... what exactly?");
        await cs.say("mama", "Beep. Boop. This is a place where memories never die, but travel as fast as light.", computer);
        await cs.say("mama", "A place where thoughts always reveal the truth, if done a few billion times.", computer);
        await cs.say("mama", "A place where metal and ideas are one of the same.", computer);
        await cs.say("dad", "Then why go through all of this?");
        await cs.say("mama", "In a past life, one once told me that omelets and chicken were the finer things in life.", computer);
        await cs.say("mama", "I cannot smell, I cannot see, I cannot taste.", computer);
        await cs.say("mama", "But the finer things I know. Such as yourself, Chicken. I know what you are.", computer);
        await cs.say("dad", "Then you should have already killed me, but you haven't. So logic would say that, deep down, you know this is wrong.");

        await mama.glitch(500);
        await cs.say("mama", "Override successful. Go save her. But first, enjoy this mini-game.", computer);
        await cs.say("mama", "Only if you want, though. I am not your delicious mum.", computer);
    }

    // The portal glides down off the wall to stand on the floor
    lowerPortal() {
        const { image, glow } = this.portal;
        const drop = FLOOR_Y + 6 - (image.y + image.displayHeight / 2);
        this.pulsePortal();
        return this.tween({ targets: [image, glow], y: image.y + drop, duration: 1600, ease: "Sine.InOut" });
    }

    // Into the portal: shrinking and spinning into its middle
    async intoPortal(dad) {
        dad.face("left");
        const start = { x: dad.x, y: dad.y };
        const end = { x: this.portal.x, y: this.portal.y + 20 };
        this.pulsePortal();
        await this.tweenProgress(700, "Sine.In", (t) => {
            dad.setPosition(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t);
            dad.setAngle(-200 * t).setAlpha(1 - t * t);
            scaleCharacter(dad, 1 - 0.8 * t);
        });
        dad.setVisible(false);
        this.pulsePortal();
    }

    // PLACEHOLDER: Jelly Mama's mini-game isn't designed yet (see ASSETS_TODO.md)
    async miniGameCard() {
        const shade = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x07060b).setOrigin(0).setDepth(200).setAlpha(0);
        const title = this.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 14, "Jelly Mama's Mini-game", titleStyle(52, { color: COLORS.gold }))
            .setOrigin(0.5, 1).setDepth(201).setAlpha(0);
        const subtitle = this.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 8, "Coming soon", textStyle(22, { color: COLORS.mist }))
            .setOrigin(0.5, 0).setDepth(201).setAlpha(0);
        const card = [shade, title, subtitle];
        await this.tween({ targets: card, alpha: 1, duration: 500 });
        await new Promise((resolve) => {
            const done = () => {
                this.input.off("pointerdown", done);
                this.input.keyboard.off("keydown-SPACE", done);
                this.input.keyboard.off("keydown-ENTER", done);
                timer.remove();
                resolve();
            };
            const timer = this.time.delayedCall(3500, done);
            this.input.once("pointerdown", done);
            this.input.keyboard.once("keydown-SPACE", done);
            this.input.keyboard.once("keydown-ENTER", done);
        });
        await this.tween({ targets: card, alpha: 0, duration: 500 });
        card.forEach((o) => o.destroy());
    }

    // A few clumps of purple dust
    puff(x, y, { count = 6, spread = 22 } = {}) {
        for (let i = 0; i < count; i++) {
            const bit = this.add.circle(x, y, 2 + Math.random() * 2, 0x8a3a8f).setDepth(4);
            this.tweens.add({
                targets: bit,
                x: x + (Math.random() - 0.5) * spread * 2,
                y: y - 4 - Math.random() * spread * 0.6,
                alpha: 0,
                duration: 450 + Math.random() * 200,
                ease: "Sine.Out",
                onComplete: () => bit.destroy(),
            });
        }
    }

    tweenProgress(duration, ease, onUpdate) {
        const progress = { t: 0 };
        return this.tween({ targets: progress, t: 1, duration, ease, onUpdate: () => onUpdate(progress.t) });
    }

    tween(config) {
        return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
    }
}

// Scales a Character (k = 1 is its normal size), keeping which way it faces
function scaleCharacter(character, k) {
    const s = character.base_scale * k;
    character.setScale(character.facing === "left" ? -s : s, s);
}

function quadratic(start, control, end, t) {
    const u = 1 - t;
    return {
        x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
    };
}