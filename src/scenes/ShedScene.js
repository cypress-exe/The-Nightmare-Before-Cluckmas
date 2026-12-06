import { Scene } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";
import { openUI } from "./UIScene";
import { addBackdrop, artRect } from "../systems/backdrop";
import { addSnow } from "../systems/snow";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { PlayerController } from "../systems/PlayerController";
import { Hint } from "../systems/hint";
import { Jetpack } from "../systems/Jetpack";
import { Safe } from "../systems/Safe";
import { playMusic, playSound } from "../systems/audio";

// The shed door in the shed art's pixels (from public/assets/scenes/shed/layers.json)
const DOOR_ART = { x: 928, y: 518, width: 127, height: 185 };

// Positions in view pixels (960x540), measured from the shed art
const GROUND_Y = 484;       // feet level on the snow
const HOLE_X = 300;         // where Mum digs (the open snow left of the shed; there's no garden art)
const SAFE_X = 396;         // where Mum drags the safe to once it's dug up
const MUM_AT_SAFES = 470;   // where Mum stands to open the safes (on their right, facing left)
const DAD_WATCHING = 570;   // where Dad (with Joe) stands to watch
const DRAG_SPEED = 130;     // how fast Mum drags the safe (view pixels per second)
const SAFE_HEIGHTS = [50, 36, 25, 16];  // each one inside the last
const JETPACK_HEIGHT = 36;
const MUM_SPEED = 220;

// Mum goes between the inside of the shed and its door when she's in the doorway
const DEPTH = { in_shed: 2.4, door: 2.5, junk: 2.6, cast: 3 };

const DIRT = 0x6b4a2f;
const DIRT_DARK = 0x3b2618;
const OUTLINE = 0x1a1410;

// Scene 3: the shed. Mum tears through the shed, digs up a safe with a rusty shovel, opens safe
// after safe until the smallest one holds a jetpack, and blasts off toward the portal. Then the
// player runs Dad (with Joe on his back) off after her.
export class ShedScene extends Scene {
    constructor() {
        super("ShedScene");
    }

    init() {
        setupCamera(this);
        this.leaving = false;
    }

    async create() {
        playMusic(this, "town-and-title");
        // The ground in the shed art is see-through, so snow goes behind it
        this.add.rectangle(VIEW_WIDTH / 2, 440, VIEW_WIDTH * 3, VIEW_HEIGHT, 0xffffff).setOrigin(0.5, 0);
        // The shed wall, the inside of the shed over it (seen when the door's open), then the door
        const wall = addBackdrop(this, "shed-wall");
        addBackdrop(this, "shed-inside");
        this.doorway = artRect(wall, DOOR_ART);
        this.door = this.makeDoor(wall);
        this.doorway_mask = this.make.graphics({}, false)
            .fillRect(this.doorway.x, this.doorway.y, this.doorway.width, this.doorway.height)
            .createGeometryMask();
        addSnow(this, { alpha: { min: 0.45, max: 0.95 }, scale: { min: 0.6, max: 1.4 }, frequency: 45 }).setDepth(10);
        makeJunkTextures(this);

        // The hole and the dirt pile (drawn as Mum digs)
        this.hole = this.add.graphics().setDepth(1);
        this.pile = this.add.graphics().setDepth(1);

        // They run in from the right, from the house
        const mum = new Character(this, "mum", VIEW_WIDTH + 60, GROUND_Y, { height: 70, facing: "left" }).setDepth(3);
        const dad = new Character(this, "dad", VIEW_WIDTH + 90, GROUND_Y, { height: 84, facing: "left" }).setDepth(3);
        const joe = new Character(this, "joe", VIEW_WIDTH + 90, GROUND_Y, { height: 40, facing: "left" });
        dad.carryOnBack(joe);
        this.cast = { dad, mum, joe };

        const controller = new PlayerController(this, dad, { minX: 60, maxX: VIEW_WIDTH - 30, footsteps: ["snow-step-1", "snow-step-2", "snow-step-3"] });
        controller.setEnabled(false);
        this.controller = controller;
        this.hint = new Hint(this, "Run after Mum   ( →  /  D )");

        this.cameras.main.fadeIn(700, 0, 0, 0);
        const ui = await openUI(this);
        ui.dialogue.setPlacement("top");
        ui.viewfinder.setVisible(false);

        this.cs = new Cutscene(this, { ui, cast: this.cast, controller });
        await this.cs.play(() => this.story(this.cs));

        // The player runs Dad off to the right, after Mum
        this.hint.show();
    }

    update() {
        // Reaching the right edge leaves for the portal
        const dad = this.cast?.dad;
        if (!dad || this.leaving || !this.controller?.enabled) return;
        if (dad.x >= this.controller.maxX - 1) this.leave();
    }

    async leave() {
        this.leaving = true;
        this.controller.setEnabled(false);
        this.hint.hide();
        const run = this.cast.dad.walkTo(VIEW_WIDTH + 80, { speed: 230 });
        await this.cs.fadeOut(700);
        await run;
        this.scene.start("PortalScene");
    }

    async story(cs) {
        const { dad, mum, joe } = this.cast;

        // Mum runs straight into the shed; Dad and Joe catch up
        const catch_up = (async () => {
            await cs.wait(500);
            await dad.walkTo(590, { speed: 230 }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
            dad.face("right");
        })();
        await mum.walkTo(this.doorway.centerX, { speed: 260 }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        await this.goIntoShed(mum);

        // She tears through it: the door rattles, then bangs open and stuff comes flying out
        await this.rattleDoor();
        mum.setVisible(true);
        await this.swingDoor(true, 110);
        await this.throwJunk(cs);
        this.swingDoor(false, 260).then(() => mum.setVisible(false));
        await catch_up;
        await cs.say("joe", "What are you looking for?");

        // She comes back out with a rusty shovel
        mum.face("left");
        const shovel = this.holdShovel(mum);
        await this.comeOutOfShed(mum);
        const tucked = { y: shovel.y, angle: shovel.angle };
        await this.tween({ targets: shovel, y: tucked.y - 45, angle: -8, duration: 260, ease: "Back.Out" });
        await cs.say("mum", "This.");
        this.tween({ targets: shovel, y: tucked.y, angle: tucked.angle, duration: 220, ease: "Sine.InOut" });

        // She digs in the snow beside the shed, with Dad and Joe following to watch
        const follow = (async () => {
            await cs.wait(600);
            await dad.walkTo(DAD_WATCHING, {}, ["snow-step-1", "snow-step-2", "snow-step-3"]);
            dad.face("left");
        })();
        await mum.walkTo(HOLE_X + 36, { speed: MUM_SPEED }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        mum.face("left");
        await follow;
        await cs.focus({ x: SAFE_X + 20, y: GROUND_Y - 60 }, { zoom: 1.5, duration: 800 });
        await this.dig(mum, shovel, 6);

        // ...until she pulls out a safe
        const safe = await this.pullOutSafe(mum, shovel);
        await cs.say("dad", "When did we get that?");
        await cs.say("mum", "Came with the house.");
        await cs.say("dad", "It did?");

        // Safe after safe, each smaller than the last
        let current = safe;
        const speeds = [900, 800, 700, 600];
        for (let i = 0; i < SAFE_HEIGHTS.length; i++) {
            await this.crackSafe(mum, current, speeds[i]);
            if (i < SAFE_HEIGHTS.length - 1) {
                current = await this.popOutSafe(current, SAFE_HEIGHTS[i + 1], i + 1);
                await cs.wait(100);
                if (i === SAFE_HEIGHTS.length - 2) {
                    await cs.say("dad", "How many do we own?");
                    await cs.say("mum", "Not enough.");
                }
            }
        }

        // The smallest one holds the jetpack
        const jetpack = await this.popOutJetpack(current);
        await cs.wait(300);
        await mum.walkTo(jetpack.x + 6, { speed: 120 }, ["snow-step-1", "snow-step-2", "snow-step-3"]);
        jetpack.equip(mum);
        mum.face("right");
        await cs.wait(250);

        // She blasts off toward the portal, leaving the boys behind
        cs.resetCamera({ duration: 700 });
        jetpack.ignite(true, 1.2);
        mum.setFloating(true);
        await mum.moveTo(mum.x, mum.y - 36, { duration: 600, ease: "Sine.Out", turn: false });
        jetpack.ignite(true, 1.6);
        const start = { x: mum.x, y: mum.y };
        const control = { x: start.x + 260, y: start.y - 40 };
        const end = { x: VIEW_WIDTH + 140, y: 40 };
        const flight = mum.flyAlong((t) => quadratic(start, control, end, t), { duration: 1800, ease: "Sine.In" });
        await cs.wait(500);
        dad.face("right");
        await cs.say("dad", "Wait up for us!");
        await flight;
    }

    // The door, cut out of its layer so it can swing on its hinge (the left edge; the knob's on the right)
    makeDoor(wall) {
        const texture = this.textures.get("shed-door");
        if (!texture.has("leaf")) texture.add("leaf", 0, DOOR_ART.x, DOOR_ART.y, DOOR_ART.width, DOOR_ART.height);
        return this.add.image(this.doorway.x, this.doorway.centerY, "shed-door", "leaf")
            .setOrigin(0, 0.5)
            .setScale(wall.scaleX)
            .setDepth(DEPTH.door);
    }

    // The door swings open towards the viewer (squashed against the wall, showing its darker back),
    // or shut again
    swingDoor(open, duration = 300) {
        playSound(this, "door-open");
        const full = this.door.scaleY;
        return this.tween({
            targets: this.door,
            scaleX: open ? -0.3 * full : full,
            duration,
            ease: open ? "Sine.Out" : "Sine.In",
            onUpdate: () => this.door.setTint(this.door.scaleX < 0 ? 0x8f8f8f : 0xffffff),
        });
    }

    // Something's going on in there
    rattleDoor() {
        const x = this.door.x;
        return this.tween({ targets: this.door, x: { from: x - 1.2, to: x + 1.2 }, duration: 45, yoyo: true, repeat: 7, delay: 350 })
            .then(() => this.door.setX(x));
    }

    // In through the door: she steps up over the threshold (cut off at the doorway), and the door
    // shuts behind her
    async goIntoShed(character) {
        await this.swingDoor(true, 260);
        character.setDepth(DEPTH.in_shed).setMask(this.doorway_mask);
        character.walking = true;
        await character.moveTo(character.x, this.doorway.bottom - 3, { duration: 380, ease: "Sine.Out", turn: false });
        character.walking = false;
        await this.swingDoor(false, 260);
        character.setVisible(false);
    }

    // Out of the (open) door and down onto the snow
    async comeOutOfShed(character) {
        character.setVisible(true);
        await this.swingDoor(true, 200);
        character.walking = true;
        await character.moveTo(character.x, GROUND_Y, { duration: 380, ease: "Sine.In", turn: false });
        character.walking = false;
        character.clearMask().setDepth(DEPTH.cast);
        this.swingDoor(false, 500);
    }

    // Junk flies out of the shed door in arcs and lands on the snow
    async throwJunk(cs) {
        const throws = [
            { key: "pan", height: 10, land: 735, spin: 540 },
            { key: "junk-crate", height: 22, land: 672, spin: -360 },
            { key: "junk-tire", height: 22, land: 758, spin: 720 },
            { key: "junk-bucket", height: 20, land: 705, spin: -450 },
        ];
        for (const [i, item] of throws.entries()) {
            this.time.delayedCall(i * 420, () => this.throwItem(item));
        }
        await cs.wait(throws.length * 420 + 900);
    }

    throwItem({ key, height, land, spin }) {
        // Mum heaves it out over her shoulder
        this.tweens.add({ targets: this.cast.mum, angle: 12, duration: 110, yoyo: true, ease: "Sine.Out" });
        const image = this.add.image(this.doorway.centerX, this.doorway.bottom - 30, key).setDepth(DEPTH.junk);
        image.setScale(height / image.height);
        const start = { x: image.x, y: image.y };
        const end = { x: land, y: GROUND_Y - height / 2 + 2 };
        const control = { x: (start.x + end.x) / 2, y: GROUND_Y - 170 - Math.abs(start.x - end.x) * 0.2 };
        const progress = { t: 0 };
        this.tweens.add({
            targets: progress,
            t: 1,
            duration: 750,
            ease: "Sine.In",
            onUpdate: () => {
                const p = quadratic(start, control, end, progress.t);
                image.setPosition(p.x, p.y).setAngle(spin * progress.t);
            },
            onComplete: () => {
                // Comes to rest flat, with a little bounce and a puff of snow
                image.setAngle(Math.round(image.angle / 180) * 180);
                this.tweens.add({ targets: image, y: end.y - 6, duration: 90, yoyo: true, ease: "Sine.Out" });
                this.puff(end.x, GROUND_Y, 0xffffff);
            },
        });
    }

    // A few little clumps flying out from a point (snow or dirt)
    puff(x, y, color, { count = 5, spread = 18 } = {}) {
        for (let i = 0; i < count; i++) {
            const bit = this.add.circle(x, y, 1.5 + Math.random() * 1.5, color).setDepth(2);
            this.tweens.add({
                targets: bit,
                x: x + (Math.random() - 0.5) * spread * 2,
                y: y - 4 - Math.random() * spread * 0.6,
                alpha: 0,
                duration: 400 + Math.random() * 200,
                ease: "Sine.Out",
                onComplete: () => bit.destroy(),
            });
        }
    }

    // The shovel, tucked under the wing: it goes between the body and the wing, gripped at the
    // wing's front tip, with the blade down in front and the handle back up behind. It moves and
    // flips with the character.
    holdShovel(character) {
        // Gripped a little above the middle of its handle
        const shovel = this.add.image(0, 0, "shovel").setOrigin(0.5, 0.45);
        shovel.removeFromDisplayList();
        // Sized and placed in the character's art pixels (the rig's units: art x - width/2, y - height)
        const fh = character.frame_height;
        const [, wy0, wx1, wy1] = character.part_boxes.wing;
        shovel.setScale((fh * 0.62) / shovel.height);
        shovel.setPosition(wx1 - 16 - character.frame_width / 2, (wy0 + wy1) / 2 + 4 - fh);
        shovel.setAngle(-40);
        character.rig.addAt(shovel, character.rig.getIndex(character.parts.wing));
        return shovel;
    }

    // Shovel strokes: the blade goes in, dirt flies onto the pile, and the hole grows
    async dig(character, shovel, strokes) {
        playSound(this, "digging");
        const rest = { y: shovel.y, angle: shovel.angle };
        for (let i = 1; i <= strokes; i++) {
            // Tips upright and drives the blade into the ground in front
            await this.tween({ targets: shovel, y: rest.y + 40, angle: rest.angle + 25, duration: 170, ease: "Sine.In" });
            this.tween({ targets: character, angle: character.facing === "left" ? -7 : 7, duration: 170, yoyo: true });
            this.drawHole(i / strokes);
            this.flingDirt();
            await this.tween({ targets: shovel, y: rest.y, angle: rest.angle, duration: 230, ease: "Sine.Out" });
            this.drawPile(i / strokes);
        }
    }

    drawHole(progress) {
        const w = 14 + 52 * progress;
        this.hole.clear();
        this.hole.fillStyle(DIRT, 1);
        this.hole.fillEllipse(HOLE_X, GROUND_Y - 1, w + 6, (w + 6) * 0.3);
        this.hole.fillStyle(DIRT_DARK, 1);
        this.hole.fillEllipse(HOLE_X, GROUND_Y - 1, w, w * 0.26);
    }

    drawPile(progress) {
        const w = 12 + 30 * progress;
        const h = 4 + 14 * progress;
        const x = HOLE_X - 56;
        this.pile.clear();
        this.pile.fillStyle(DIRT, 1);
        this.pile.lineStyle(1.5, OUTLINE, 1);
        this.pile.beginPath();
        this.pile.moveTo(x - w / 2, GROUND_Y);
        this.pile.lineTo(x - w * 0.2, GROUND_Y - h);
        this.pile.lineTo(x + w * 0.15, GROUND_Y - h * 0.9);
        this.pile.lineTo(x + w / 2, GROUND_Y);
        this.pile.closePath();
        this.pile.fillPath();
        this.pile.strokePath();
    }

    flingDirt() {
        for (let i = 0; i < 4; i++) {
            const clod = this.add.circle(HOLE_X, GROUND_Y - 2, 2 + Math.random() * 1.5, DIRT_DARK).setDepth(2);
            const start = { x: clod.x, y: clod.y };
            const end = { x: HOLE_X - 50 - Math.random() * 16, y: GROUND_Y - 4 - Math.random() * 8 };
            const control = { x: (start.x + end.x) / 2, y: GROUND_Y - 34 - Math.random() * 14 };
            const progress = { t: 0 };
            this.tweens.add({
                targets: progress,
                t: 1,
                delay: i * 40,
                duration: 380,
                onUpdate: () => {
                    const p = quadratic(start, control, end, progress.t);
                    clod.setPosition(p.x, p.y);
                },
                onComplete: () => clod.destroy(),
            });
        }
    }

    // Mum hauls the safe up out of the hole, then drags it out across the snow
    async pullOutSafe(mum, shovel) {
        this.dropShovel(mum, shovel);
        await this.cs.wait(150);

        // Up it comes, slowly (hidden below the ground until then), with Mum straining
        const safe = new Safe(this, HOLE_X, GROUND_Y + SAFE_HEIGHTS[0], { height: SAFE_HEIGHTS[0] }).setDepth(1);
        const ground = this.make.graphics({}, false).fillRect(0, 0, VIEW_WIDTH, GROUND_Y + 1);
        safe.setMask(ground.createGeometryMask());
        const strain = this.tweens.add({ targets: mum, angle: { from: 4, to: 8 }, duration: 160, yoyo: true, repeat: -1 });
        await this.tween({ targets: safe, y: GROUND_Y, duration: 950, ease: "Sine.InOut" });
        safe.clearMask(true);
        strain.remove();
        mum.setAngle(0);
        this.puff(HOLE_X, GROUND_Y, DIRT, { count: 4, spread: 10 });
        await this.cs.wait(150);

        // She drags it out, walking backwards... well, pulling it along behind her
        mum.face("right");
        await Promise.all([
            mum.walkTo(MUM_AT_SAFES, { speed: DRAG_SPEED }, ["snow-step-1", "snow-step-2", "snow-step-3"]),
            this.tween({ targets: safe, x: SAFE_X, duration: ((MUM_AT_SAFES - mum.x) / DRAG_SPEED) * 1000, ease: "Linear" }),
        ]);
        mum.face("left");
        return safe;
    }

    dropShovel(character, shovel) {
        const matrix = shovel.getWorldTransformMatrix();
        character.rig.remove(shovel);
        const dropped = this.add.image(matrix.tx, matrix.ty, "shovel")
            .setScale(shovel.scaleX * character.base_scale)
            .setFlipX(character.facing === "left")
            .setDepth(2);
        const end = { x: HOLE_X - 26, y: GROUND_Y - 3 };
        this.tweens.add({ targets: dropped, x: end.x, y: end.y, angle: -90, duration: 450, ease: "Sine.In" });
    }

    // Mum leans in, enters the code (the dial spins), and the safe swings open
    async crackSafe(mum, safe, duration) {
        const lean = mum.facing === "left" ? -10 : 10;
        this.tween({ targets: mum, angle: lean, duration: 200, ease: "Sine.Out" });
        await safe.enterCode(duration);
        this.tween({ targets: mum, angle: 0, duration: 200, ease: "Sine.Out" });
        await safe.open();
    }

    // The open safe has a smaller one sitting inside it. Mum pulls it out and lets it drop onto the
    // snow just in front, with a thud.
    async popOutSafe(outer, height, depth) {
        const mum = this.cast.mum;
        const inner = new Safe(this, outer.x, outer.insideFloor, { height }).setDepth(1 + depth * 0.1);
        await this.cs.wait(250);
        await this.tween({ targets: mum, angle: mum.facing === "left" ? -10 : 10, duration: 140, ease: "Sine.Out" });
        await this.tween({ targets: inner, y: GROUND_Y + depth * 2, duration: 160, ease: "Quad.In" });
        this.puff(inner.x, GROUND_Y + depth * 2, 0xffffff, { count: 4, spread: 12 });
        await this.tween({ targets: mum, angle: 0, duration: 140, ease: "Sine.Out" });
        return inner;
    }

    // Mum lifts a full-size jetpack out of the tiniest safe, somehow
    async popOutJetpack(outer) {
        const mum = this.cast.mum;
        const from = outer.insideCenter;
        const jetpack = new Jetpack(this, from.x, from.y, { height: JETPACK_HEIGHT }).setDepth(2);
        const full = jetpack.scale;
        jetpack.setScale(full * 0.12);
        await this.cs.wait(250);
        await this.tween({ targets: mum, angle: mum.facing === "left" ? -10 : 10, duration: 140, ease: "Sine.Out" });
        // Out and up it comes, getting bigger and bigger...
        await this.tween({ targets: jetpack, scale: full, y: from.y - 40, x: SAFE_X + 40, duration: 800, ease: "Sine.InOut" });
        this.tween({ targets: mum, angle: 0, duration: 220, ease: "Sine.Out" });
        // ...and down onto the snow
        const land_y = GROUND_Y - JETPACK_HEIGHT / 2;
        await this.tween({ targets: jetpack, y: land_y, duration: 260, ease: "Quad.In" });
        this.puff(jetpack.x, GROUND_Y, 0xffffff, { count: 5 });
        return jetpack;
    }

    tween(config) {
        return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
    }
}

function quadratic(start, control, end, t) {
    const u = 1 - t;
    return {
        x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
    };
}

// PLACEHOLDER: the junk Mum throws out of the shed (besides the pan) is drawn in code
// (see ASSETS_TODO.md). Drawn at 2x so it stays sharp on the 2x canvas.
function makeJunkTextures(scene) {
    if (scene.textures.exists("junk-crate")) return;
    const g = scene.make.graphics({}, false);

    // Wooden crate
    g.fillStyle(0x9a6a3c, 1).fillRect(2, 2, 52, 44);
    g.lineStyle(4, OUTLINE, 1).strokeRect(2, 2, 52, 44);
    g.lineStyle(3, 0x5e3d20, 1).lineBetween(4, 4, 52, 44).lineBetween(52, 4, 4, 44);
    g.generateTexture("junk-crate", 56, 48);

    // Old tire
    g.clear();
    g.fillStyle(0x2b2b2e, 1).fillCircle(24, 24, 22);
    g.fillStyle(0x56565c, 1).fillCircle(24, 24, 11);
    g.lineStyle(3, 0x121214, 1).strokeCircle(24, 24, 22).strokeCircle(24, 24, 11);
    g.generateTexture("junk-tire", 48, 48);

    // Tin bucket
    g.clear();
    g.fillStyle(0x9aa7b4, 1).fillPoints([{ x: 4, y: 10 }, { x: 44, y: 10 }, { x: 38, y: 44 }, { x: 10, y: 44 }], true);
    g.lineStyle(3, OUTLINE, 1).strokePoints([{ x: 4, y: 10 }, { x: 44, y: 10 }, { x: 38, y: 44 }, { x: 10, y: 44 }], true);
    g.lineStyle(2, OUTLINE, 1).beginPath().arc(24, 12, 16, Math.PI, 0).strokePath();
    g.generateTexture("junk-bucket", 48, 46);

    g.destroy();
}