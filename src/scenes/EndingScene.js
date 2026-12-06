import { Scene } from "phaser";
import { VIEW_WIDTH, VIEW_HEIGHT, RENDER_SCALE, setupCamera } from "../view";
import { COLORS, titleStyle } from "../fonts";
import { GROUND_Y, PORTAL } from "./outsideLayout";
import { addOutsideHouse } from "../systems/backdrop";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { openUI } from "./UIScene";
import { SkyPortal } from "../systems/portal";
import { Jetpack } from "../systems/Jetpack";
import { FOOTSTEPS, playMusic } from "../systems/audio";

// The same photo spots as Scene 1 (see OutsideHouseScene): Dad and Mum in the middle, by the tree
const SPOTS = { jane: 392, dad: 448, mum: 588, joe: 652 };
const PHOTO_FRAME = { x: (SPOTS.jane + SPOTS.joe) / 2, y: GROUND_Y - 70 };
const PHOTO_ZOOM = 1.35;
const LANDING_X = 330;      // where Dad lands after flying down out of the portal

// Scene 9: the ending. Back outside the house as the sun sets on Christmas Eve: Dad (and Mum, in
// Ending 3) come down out of the portal, which closes behind them, and go to the tree, standing in
// their spots from last night's photo. They look at each other (or Dad, alone in Ending 2, looks at
// where his family stood) as night falls. "Christmas Day": the same spot in the morning, still there,
// still sad. Then the credits.
//
//   this.scene.start("EndingScene", { ending: 3 });   // 3: Dad and Mum, 2: Dad alone
export class EndingScene extends Scene {
    constructor() {
        super("EndingScene");
    }

    init(data) {
        setupCamera(this);
        this.ending = data?.ending ?? 3;
    }

    async create() {
        playMusic(this, "credits-music-long", { loop: false, fadeIn: 3000 });
        addOutsideHouse(this);
        this.portal = new SkyPortal(this, PORTAL.x, PORTAL.y).showOpen();

        // Evening light over everything (under the falling snow), and the dark of night coming in
        this.sunset = this.add.image(0, 0, sunsetTexture(this)).setOrigin(0).setDepth(9).setBlendMode("MULTIPLY");
        this.night = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1c1838).setOrigin(0).setDepth(9)
            .setBlendMode("MULTIPLY").setAlpha(0);

        // Dad comes out of the portal on the jetpack, carrying Mum (if she made it)
        const dad = new Character(this, "dad", PORTAL.x, PORTAL.y - 14, { height: 84, facing: "right" }).setDepth(5);
        this.jetpack = new Jetpack(this, 0, 0, { height: 36 }).equip(dad).ignite(true, 1.2);
        this.cast = { dad };
        if (this.ending === 3) {
            // Held under his wing, hanging a little lower, beside him rather than in front of his face
            const mum = new Character(this, "mum", PORTAL.x, PORTAL.y - 14, { height: 70, facing: "right" });
            dad.carry(mum, { x: dad.frame_width * dad.base_scale * 0.55, y: 16 });
            mum.setDepth(4);
            this.cast.mum = mum;
        }
        dad.setFloating(true);
        Object.values(this.cast).forEach((c) => this.portal.applyMask(c));

        this.cameras.main.fadeIn(1200, 0, 0, 0);
        const ui = await openUI(this);
        ui.viewfinder.setVisible(false);
        this.ui = ui;
        this.cs = new Cutscene(this, { ui, cast: this.cast });
        await this.cs.play(() => this.story(this.cs));
        this.scene.start("CreditsScene", { ending: this.ending });
    }

    async story(cs) {
        const { dad, mum } = this.cast;
        await cs.wait(900);
        await this.comeHome(dad, mum);

        // To the tree, to the same spots as last night's photo
        await Promise.all([
            dad.walkTo(SPOTS.dad, { speed: 90 }, FOOTSTEPS),
            mum ? (async () => {
                await cs.wait(300);
                await mum.walkTo(SPOTS.mum, { speed: 90 }, FOOTSTEPS);
            })() : null,
        ]);
        const evening = cs.focus(PHOTO_FRAME, { zoom: 1.15, duration: 4000 });
        if (mum) {
            // They look at each other
            dad.face("right");
            mum.face("left");
            await cs.wait(2200);
        } else {
            // Dad looks at where his family stood
            dad.face("left");
            await cs.wait(1600);
            dad.face("right");
            await cs.wait(1800);
        }
        await evening;

        // The sun goes down on Christmas Eve
        Object.values(this.cast).forEach((c) => this.slump(c, 2500));
        await this.tween({ targets: this.night, alpha: 0.8, duration: 4000, ease: "Sine.InOut" });
        await cs.wait(600);
        await cs.fadeOut(1500);

        // "Christmas Day"
        await this.titleCard("Christmas Day");

        // Hard cut: morning, the same spot, still there, still sad
        this.sunset.setVisible(false);
        this.night.setAlpha(0);
        this.cameras.main.setZoom(RENDER_SCALE * PHOTO_ZOOM).centerOn(PHOTO_FRAME.x, PHOTO_FRAME.y);
        this.cameras.main.resetFX();
        await cs.wait(5000);
        await cs.fadeOut(2000);
    }

    // Down out of the portal and onto the snow; the portal closes behind them
    async comeHome(dad, mum) {
        const below = this.portal.beneath(dad).y + 10;
        this.portal.ripple(PORTAL.x, { width: 70, depth: dad.depth + 2 });
        this.portal.pulse();
        await dad.moveTo(PORTAL.x, below, { duration: 1100, ease: "Sine.Out", turn: false });
        dad.clearMask();
        mum?.clearMask();
        this.closePortal();

        const start = { x: dad.x, y: dad.y };
        const control = { x: LANDING_X - 30, y: start.y + 40 };
        const end = { x: LANDING_X, y: GROUND_Y };
        this.jetpack.ignite(true, 1);
        await dad.flyAlong((t) => quadratic(start, control, end, t), { duration: 2200, ease: "Sine.InOut", turn: false });
        dad.setFloating(false).setPosition(LANDING_X, GROUND_Y);
        this.jetpack.ignite(false);
        this.puff(LANDING_X, GROUND_Y);
        if (mum) {
            dad.carry(null);
            mum.setPosition(mum.x, GROUND_Y);
        }
        await this.cs.wait(700);
    }

    closePortal() {
        this.tweens.add({ targets: this.portal, scale: 0, delay: 600, duration: 1100, ease: "Back.In" });
    }

    // Shoulders down, head down
    slump(character, duration) {
        this.tweens.add({ targets: character.rig, angle: 6, scaleY: 0.95, duration, ease: "Sine.InOut" });
    }

    // Gold title on black (the scene's camera has already faded out). Drawn in the UI overlay, which
    // doesn't fade or zoom with the scene.
    async titleCard(text) {
        const title = this.ui.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, text, titleStyle(64, { color: COLORS.gold }))
            .setOrigin(0.5).setDepth(300).setAlpha(0);
        await this.tween({ targets: title, alpha: 1, duration: 900 });
        await this.cs.wait(2200);
        await this.tween({ targets: title, alpha: 0, duration: 700 });
        title.destroy();
    }

    // A few clumps of snow kicked up
    puff(x, y, { count = 7, spread = 20 } = {}) {
        for (let i = 0; i < count; i++) {
            const bit = this.add.circle(x, y, 1.5 + Math.random() * 1.5, 0xffffff).setDepth(2);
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

    tween(config) {
        return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
    }
}

// Evening light: violet at the top of the sky down to a warm orange glow at the horizon. Multiplied
// over the scene, so it colours everything (snow included) like a sunset.
function sunsetTexture(scene) {
    const key = "sunset-light";
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, VIEW_WIDTH, VIEW_HEIGHT);
        const ctx = texture.getContext();
        const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
        gradient.addColorStop(0, "#8c6fb4");
        gradient.addColorStop(0.45, "#f3a3a0");
        gradient.addColorStop(0.75, "#ffc48c");
        gradient.addColorStop(1, "#ffd9b8");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        texture.refresh();
    }
    return key;
}

function quadratic(start, control, end, t) {
    const u = 1 - t;
    return {
        x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
    };
}