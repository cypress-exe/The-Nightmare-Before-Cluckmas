import { Scene } from "phaser";
import { RENDER_SCALE, VIEW_WIDTH, VIEW_HEIGHT } from "../view";
import { COLORS, textStyle, titleStyle } from "../fonts";
import { openUI } from "./UIScene";
import { Character } from "../systems/Character";
import { Cutscene } from "../systems/Cutscene";
import { Jetpack } from "../systems/Jetpack";
import { Hint } from "../systems/hint";
import { DroneSwarm } from "../systems/drones";
import { Lighting } from "../systems/Lighting";
import { FuelMeter } from "../systems/FuelMeter";
import { PlatformerController } from "../systems/PlatformerController";
import { loadTiledScene, addTiledLayer, tiledSceneGrid, tiledSceneSize } from "../systems/BigImage";
import { currentMusic, playMusic, playSound, stopMusic, PointLoop } from "../systems/audio";
import {
    LEVEL_SCALE, art, artPoint, CAMERA_ZOOM, DAD_HEIGHT, FULL_FUEL, LOW_FUEL, SIGHT_RADIUS,
    ARRIVAL, HALLWAY, PAPA_ROOM, PAINTINGS, BASEMENT, PAPA_FIGHT,
} from "./jellyfishLayout";
import { Basement } from "./jellyfishBasement";
import { PapaFight } from "./jellyfishPapaFight";

const KEY = "jc";
const DROP_HINT = "Walk off the edge, then HOLD SPACE to fire the jetpack before you land!";
const DROP_TIME_SCALE = 0.45;   // the whole scene runs at this speed while Dad falls off either ledge
const SHAFT_DRIFT = 110;        // units/second Dad drifts toward the middle of the shaft (see update)

// Back to front. Mum and Jane go between the cage's back and front; the roasting dad between the
// fire and the spit; Papa in front of his throne (which is part of the walls).
// The throne wires run from Papa's throne down to the green portal, over its cover (while shut).
const DEPTH = {
    background: 0, bluePortal: 1, cageBack: 2, captives: 3, props: 4, labels: 4.5, walls: 5,
    portalCover: 5.1, throneWires: 5.5, papa: 6, fire: 7, roast: 8, cageSpit: 9, door: 10, shelfItems: 10.1,
    wires: 11, drones: 12, floorThings: 19, dad: 20, darkness: 40, meter: 45,
};

// Places Dad has been by Scene 8: coming back from Jelly Mama, they're clear of fog again (art px)
const VISITED = [
    [5900, 600], [5000, 1950], [6450, 2700], [6450, 3900], [5200, 4050], [4000, 4050], [5000, 3400],
    [3000, 3700], [2000, 3800], [1450, 3100],
];

// Scenes 5 to 8: Jellyfish Central. Dad comes out of the blue portal into a dark, torch-lit
// hallway. The player walks him along (E to look at the chains and feathers Mum left behind). At the
// end of the hallway he peers down into Papa Jellyfish's room (the one cutscene). Then it's all the
// player's: drop down to the paintings (E to read them) and on down the shaft. Each drop needs the
// jetpack fired before landing, or it's Ending 1/3: the stupid death.
// At the bottom of the shaft, Scene 7 (the basement, jellyfishBasement.js) and Scene 8 (Papa,
// jellyfishPapaFight.js) carry on in the same level.
//
//   this.scene.start("JellyfishCentralScene");                    // from the start (Scene 5)
//   this.scene.start("JellyfishCentralScene", { from: "hallway" });  // standing by the portal, skipping the tumble
//   this.scene.start("JellyfishCentralScene", { from: "basement" });  // Scene 7, just landed in the basement
//   this.scene.start("JellyfishCentralScene", { from: "portal", metMama: true });  // Scene 8, back out of the green portal
//   other starts, for testing: "drop" (just after the peek), "paintings" (on the level below),
//   "papa" (Scene 8, standing on Papa's floor)
//
// The level is dark, and places Dad hasn't seen are black; see systems/Lighting.js. Walls, floors
// and what blocks light all come from the walls layer (solid.png, see tools/export_paint.py).
export class JellyfishCentralScene extends Scene {
    constructor() {
        super("JellyfishCentralScene");
    }

    init(data = {}) {
        this.from = data.from ?? "arrival";
        this.stage = "arrival";
        this.leaving = false;
        this.cameraMode = "script";
        this.glue = true;           // keep Dad's feet on the floor while a cutscene walks him around
        this.hintShown = {};
        this.timeScale = 1;
        this.metMama = data.metMama ?? false;  // talked to Jelly Mama (Scene 7.1): Mum is saved in Scene 8
        this.hasJuice = false;
        this.depth = DEPTH;
    }

    preload() {
        this.load.setPath("assets");
        loadTiledScene(this, KEY, "scenes/jellyfish-central");
        this.load.image("dead-dad", "characters/dead-dad/dead-dad.png");
        this.load.image("joe-whole", "characters/joe/joe.png");
        this.load.image("egg-yolk", "items/egg-yolk/egg-yolk.png");
    }

    async create() {
        // The music for this section of the game (it carries on through Jelly Mama's lair and back).
        // Starting Scene 8 without it already going (a number-key jump), it stays quiet until Papa's
        // room comes into view, then fades in under the reveal (see PapaFight.reveal).
        const scene8 = this.from === "portal" || this.from === "papa";
        if (!scene8) playMusic(this, "jellyfish-central", { fadeIn: 2000 });
        else if (currentMusic()?.key !== "jellyfish-central") stopMusic();
        playSound(this, "portal-enter-exit");
        
        const { width, height } = tiledSceneSize(this, KEY, LEVEL_SCALE);
        this.levelSize = { width, height };
        this.grid = tiledSceneGrid(this, KEY, LEVEL_SCALE);
        this.buildLevel();
        this.buildPapaRoom();
        this.buildHallwayClues();

        // Dad, with the nearly empty jetpack on his back
        const dad = new Character(this, "dad", art(ARRIVAL.landX), art(HALLWAY.floorY), { height: DAD_HEIGHT, facing: "left" })
            .setDepth(DEPTH.dad);
        this.jetpack = new Jetpack(this, 0, 0).equip(dad);
        this.cast = { dad, papa: this.papa, mum: this.mum };

        this.controller = new PlatformerController(this, dad, this.grid, {
            jetpack: this.jetpack,
            maxFuel: LOW_FUEL,
            minX: art(HALLWAY.barrier),
            onLand: (speed) => this.landed(speed),
            onDeath: () => this.die(),
        });
        this.controller.setEnabled(false);
        this.meter = new FuelMeter(this, dad, () => this.controller.body.fuel / FULL_FUEL, { depth: DEPTH.meter }).show();

        this.buildLights(dad);
        // The torches crackle as he walks the hallway under them
        this.torchSound = new PointLoop(this, "torch-crackle", HALLWAY.torches.map(artPoint), { radius: 240 });

        const camera = this.cameras.main;
        camera.setBounds(0, 0, width, height).setZoom(RENDER_SCALE * CAMERA_ZOOM);
        camera.setBackgroundColor(0x000000);

        const ui = await openUI(this);
        this.ui = ui;
        ui.dialogue.setPlacement("bottom");
        ui.viewfinder.setVisible(false);
        this.hint = new Hint(ui, "");
        this.events.once("shutdown", () => {
            this.hint.destroy();
            this.fallPrompt?.destroy();
        });
        this.buildFallPrompt();
        this.cs = new Cutscene(this, { ui, cast: this.cast, controller: this.controller });
        this.addInteractions();
        this.basement = new Basement(this);
        this.papaFight = new PapaFight(this, { metMama: this.metMama });

        if (this.from === "arrival") {
            await this.arrive();
        } else if (this.from === "hallway") {
            // Standing by the portal (no tumble): the player walks to the ledge
            this.placeDad(art(ARRIVAL.landX), art(HALLWAY.floorY), "left");
            this.followDad({ instant: true });
            camera.fadeIn(600, 0, 0, 0);
            this.startHallway();
        } else if (this.from === "drop") {
            this.placeDad(art(HALLWAY.barrier) + 10, art(HALLWAY.floorY), "left");
            this.startDrop();
            this.followDad({ instant: true });
            camera.fadeIn(600, 0, 0, 0);
        } else if (this.from === "paintings") {
            this.placeDad(art(4700), art(PAINTINGS.level + 300), "right");
            this.stage = "paintings";
            this.controller.minX = -Infinity;
            this.followDad({ instant: true });
            camera.fadeIn(600, 0, 0, 0);
            this.controller.setEnabled(true);
        } else if (this.from === "basement") {
            this.placeDad(art(BASEMENT.landing.x), art(BASEMENT.landing.y), "left");
            this.followDad({ instant: true });
            camera.fadeIn(600, 0, 0, 0);
            this.startBasement();
        } else if (this.from === "portal" || this.from === "papa") {
            this.skipToScene8();
            if (this.from === "portal") {
                this.placeDad(art(BASEMENT.portalLanding), art(BASEMENT.portalFloorY), "right");
            } else {
                this.placeDad(art(PAPA_FIGHT.start.x), art(PAPA_FIGHT.start.y), "right");
            }
            this.followDad({ instant: true });
            camera.fadeIn(700, this.from === "portal" ? 200 : 0, this.from === "portal" ? 255 : 0, this.from === "portal" ? 200 : 0);
        }
    }

    // --- Building the level --------------------------------------------------------------------

    buildLevel() {
        const layer = (name, depth) => addTiledLayer(this, KEY, name, LEVEL_SCALE).setDepth(depth);
        layer("background", DEPTH.background);
        this.bluePortal = layer("blue-portal", DEPTH.bluePortal);
        layer("cage-back", DEPTH.cageBack);
        layer("props", DEPTH.props);
        layer("walls", DEPTH.walls);
        layer("throne-wires", DEPTH.throneWires);
        this.fire = layer("fire", DEPTH.fire);
        layer("cage-spit", DEPTH.cageSpit);
        layer("door", DEPTH.door);                  // the shelf in the eggs-and-hats room
        layer("shelf-items", DEPTH.shelfItems);     // the hats, bows and eggs on it

        // The fire flickers
        this.tweens.add({ targets: this.fire, alpha: { from: 0.85, to: 1 }, duration: 180, ease: "Sine.InOut", yoyo: true, repeat: -1 });

        // Experiment numbers on the paintings' frames (PLACEHOLDER: text drawn in code)
        PAINTINGS.frames.forEach((x, i) => {
            this.add.text(art(x), art(PAINTINGS.labelY), PAINTINGS.labels[i],
                textStyle(7, { color: COLORS.gold, strokeThickness: 2, resolution: RENDER_SCALE * 3 }))
                .setOrigin(0.5, 0)
                .setDepth(DEPTH.labels);
        });
    }

    // Papa on his throne, Mum and Jane in the hanging cage, a dad roasting on the spit, and the
    // drones (wired to Papa's head) doing all the work
    buildPapaRoom() {
        const papa = new Character(this, "papa", art(PAPA_ROOM.papa.x), art(PAPA_ROOM.papa.y), { height: 170 })
            .setDepth(DEPTH.papa)
            .setFloating(true);
        this.papa = papa;

        this.mum = new Character(this, "mum", art(PAPA_ROOM.mum.x), art(PAPA_ROOM.mum.y), { height: 62, facing: "right" })
            .setDepth(DEPTH.captives);
        this.jane = new Character(this, "jane", art(PAPA_ROOM.jane.x), art(PAPA_ROOM.jane.y), { height: 26 })
            .setDepth(DEPTH.captives);

        // The roasting dad turns on the spit: squashing him flat and flipping him reads as turning
        // (PLACEHOLDER: dead-dad art, see ASSETS_TODO.md)
        const spit = artPoint(PAPA_ROOM.spit);
        this.roast = this.add.image(spit.x, spit.y, "dead-dad").setDepth(DEPTH.roast);
        this.roast.setScale(78 / this.roast.width);
        const roastScale = this.roast.scaleY;
        this.tweens.add({
            targets: this.roast,
            scaleY: { from: roastScale, to: -roastScale },
            duration: 1400,
            ease: "Sine.InOut",
            yoyo: true,
            repeat: -1,
        });

        // Wires run from the top of Papa's head to every drone: he's the one controlling them
        // The top of his dome (where the glowing node sits), following his bob
        const papaHead = () => ({ x: papa.x + 6, y: papa.headY + 5 + papa.rig.y * papa.base_scale });
        this.swarm = new DroneSwarm(this, null, { height: 46, wireFrom: papaHead });
        this.swarm.setDepth(DEPTH.wires);

        // A dead drone turns the spit (they're dead, but they still do chores)
        const turner = this.swarm.place([artPoint(PAPA_ROOM.spitTurner)])[0];
        this.swarm.setDead(turner).setDepth(DEPTH.drones).face("left");
        this.tweens.add({ targets: turner, angle: { from: -12, to: 12 }, duration: 700, ease: "Sine.InOut", yoyo: true, repeat: -1 });

        // The rest patrol back and forth (Scene 8: their wires are what Dad cuts)
        this.patrols = [];
        for (const patrol of PAPA_ROOM.patrols) {
            const [drone] = this.swarm.place([{ x: art(patrol.x1), y: art(patrol.y) }]);
            drone.setDepth(DEPTH.drones).face("right");
            // Never through rock, even if the art changes: trim the patrol to where it fits
            const { x1, x2 } = this.clearPatrol(drone, art(patrol.x1), art(patrol.x2), art(patrol.y));
            drone.x = x1;
            const tween = this.tweens.add({
                targets: drone,
                x: x2,
                duration: Math.max(500, (x2 - x1) / 30 * 1000),
                ease: "Sine.InOut",
                yoyo: true,
                repeat: -1,
                delay: Math.random() * 1500,
                onYoyo: () => drone.face("left"),
                onRepeat: () => drone.face("right"),
            });
            this.patrols.push({ drone, tween });
        }
    }

    // Shrinks a drone's patrol from x1..x2 (at height y) to the stretch where its whole body, with
    // its bob and sway, stays clear of rock. Warns if it had to (the patrol in jellyfishLayout.js
    // should be moved).
    clearPatrol(drone, x1, x2, y) {
        const { width, height } = drone.getBounds();
        const halfWidth = width / 2 + Math.sin(0.06) * height + 2;   // + sway, + a little room
        const top = y - height - height * 0.04 - 2;                   // - bob
        const bottom = y + height * 0.04 + 2;
        const fits = (x) => {
            for (let px = x - halfWidth; px <= x + halfWidth; px += 2) {
                for (let py = top; py <= bottom; py += 2) if (this.grid.isSolid(px, py)) return false;
            }
            return true;
        };
        let a = x1;
        let b = x2;
        const step = Math.sign(x2 - x1) || 1;
        while (!fits(a) && (a - b) * step < 0) a += step * 2;
        while (!fits(b) && (b - a) * step > 0) b -= step * 2;
        if (a !== x1 || b !== x2) {
            console.warn(`Drone patrol at art y ${Math.round(y / LEVEL_SCALE)} went through rock: trimmed to art x ` +
                `${Math.round(a / LEVEL_SCALE)}–${Math.round(b / LEVEL_SCALE)} (fix it in jellyfishLayout.js)`);
        }
        return { x1: a, x2: b };
    }

    // Warm chains and golden feathers left on the hallway floor (PLACEHOLDER: drawn in code)
    buildHallwayClues() {
        const x0 = art(HALLWAY.chains.x);
        const floor = (x) => this.grid.surfaceBelow(x, art(HALLWAY.floorY) - 20, art(HALLWAY.floorY) + 20) ?? art(HALLWAY.floorY);
        const things = this.add.container(0, 0).setDepth(DEPTH.floorThings);

        // A tangle of chain links, still glowing a little from the heat
        const glow = this.add.ellipse(x0, floor(x0) - 2, 46, 10, 0xff5a1f, 0.35);
        things.add(glow);
        this.tweens.add({ targets: glow, alpha: { from: 0.2, to: 0.45 }, duration: 900, yoyo: true, repeat: -1 });
        for (let i = 0; i < 11; i++) {
            const x = x0 - 22 + i * 4.2;
            const y = floor(x) - 2.5 - Math.sin(i * 1.3) * 1.6;
            const link = i % 2
                ? this.add.ellipse(x, y, 6, 3).setStrokeStyle(1.2, 0xc9a58f)
                : this.add.ellipse(x, y, 2.2, 4).setStrokeStyle(1.2, 0xb58a73);
            things.add(link);
        }

        // Golden feathers scattered around (Mum gave them a fight)
        const feathers = [[-46, -30], [-30, 15], [18, -20], [34, 40], [-10, 70], [52, -60]];
        for (const [dx, angle] of feathers) {
            const x = x0 + dx;
            const y = floor(x) - 1.5;
            const feather = this.add.container(x, y).setAngle(angle * 0.3);
            feather.add(this.add.ellipse(0, 0, 13, 3.6, 0xf2c14e).setStrokeStyle(0.6, 0x9c6b12));
            feather.add(this.add.line(0, 0, -7, 0, 6, 0, 0x8a5a0c).setLineWidth(0.5).setOrigin(0));
            things.add(feather);
        }
        // Drawn small around x0 at floor level, then scaled up from that point so they read on screen
        const anchorY = floor(x0);
        things.setPosition(x0 * -0.7, anchorY * -0.7).setScale(1.7);
    }

    buildLights(dad) {
        const lighting = new Lighting(this, this.grid, { ...this.levelSize, depth: DEPTH.darkness });
        this.lighting = lighting;
        // Dad: bright enough around him that the player always sees where they're going
        lighting.addLight({ follow: dad, offsetY: -DAD_HEIGHT * 0.55, radius: 300, intensity: 0.97 });
        lighting.setSight({ follow: dad, offsetY: -DAD_HEIGHT * 0.6, radius: SIGHT_RADIUS });
        for (const torch of HALLWAY.torches) {
            lighting.addLight({ ...artPoint(torch), radius: 190, intensity: 0.8, flicker: 0.15, glow: 0xff9a3c, glowAlpha: 0.28 });
        }
        lighting.addLight({ ...artPoint(PAPA_ROOM.fire), radius: 560, intensity: 1, flicker: 0.12, glow: 0xff7a26, glowAlpha: 0.4 });
        lighting.addLight({ ...artPoint(ARRIVAL.portal), radius: 170, intensity: 0.8, glow: 0x5c86ff, glowAlpha: 0.5 });
        this.portalLight = lighting.addLight({ ...artPoint(PAPA_ROOM.greenPortal), radius: 150, intensity: 0.75, glow: 0x4dff7a, glowAlpha: 0.4 });
        // Firelight on Papa's face (he's on the far side of the fire's light)
        lighting.addLight({ x: this.papa.x + 30, y: this.papa.y - 110, radius: 150, intensity: 0.6 });
        // A dim glow over the paintings
        lighting.addLight({ ...artPoint(PAINTINGS.glow), radius: 260, intensity: 0.5 });
    }

    // E-to-look things: the chains and feathers, and each painting
    addInteractions() {
        const c = this.controller;
        const removeChains = c.addInteraction({
            x: art(HALLWAY.chains.x),
            y: art(HALLWAY.floorY),
            range: 55,
            label: "Look at the chains",
            onInteract: () => {
                removeChains();
                this.cs.play(async (cs) => {
                    this.cast.dad.face(this.cast.dad.x > art(HALLWAY.chains.x) ? "left" : "right");
                    await cs.say("dad", "Warm chains... golden feathers... my wife, she was captured. They were waiting for her.");
                    await cs.say("dad", "Looks like she gave 'em a fight. Of course she did. That's what I love her for.");
                });
            },
        });
        PAINTINGS.frames.forEach((x, i) => {
            c.addInteraction({
                x: art(x),
                y: art(PAINTINGS.floorY),
                yRange: 50,
                range: 22,
                label: "Look at the painting",
                onInteract: () => this.cs.play((cs) => cs.say("dad", PAINTINGS.lines[i])),
            });
        });
    }

    // "HOLD SPACE!" while falling: shows whenever Dad is dropping fast without the jetpack on.
    // It doesn't stop or slow anything: it's a cue, not a cutscene.
    buildFallPrompt() {
        const ui = this.ui;
        // Up top, clear of Dad (the camera keeps him in the upper middle while he falls)
        const prompt = ui.add.container(VIEW_WIDTH / 2, 46).setDepth(70).setAlpha(0);
        prompt.add(ui.add.text(0, 0, "HOLD SPACE!", titleStyle(44, { color: COLORS.ember })).setOrigin(0.5));
        prompt.add(ui.add.text(0, 32, "fire the jetpack before you land", textStyle(18)).setOrigin(0.5));
        this.fallPrompt = prompt;
    }

    updateFallPrompt() {
        const c = this.controller;
        // (Only while a hard landing can kill him: Scenes 5 and 6)
        const falling = c.deadly && c.enabled && !c.body.onGround && c.body.vy > 500 && !c.thrusting;
        const target = falling ? 1 : 0;
        const prompt = this.fallPrompt;
        prompt.setAlpha(prompt.alpha + (target - prompt.alpha) * (falling ? 0.35 : 0.2));
        if (falling) prompt.setScale(1 + 0.06 * Math.sin(this.time.now / 70));
        // The hint (same place on screen) makes way for it
        this.hint.text.setVisible(prompt.alpha < 0.05);
    }

    // --- Camera -------------------------------------------------------------------------------

    followDad({ instant = false } = {}) {
        const camera = this.cameras.main;
        camera.startFollow(this.cast.dad, false, instant ? 1 : 0.1, instant ? 1 : 0.1);
        camera.setFollowOffset(0, DAD_HEIGHT / 2);
        if (instant) {
            camera.setZoom(RENDER_SCALE * CAMERA_ZOOM);
            this.time.delayedCall(0, () => camera.setLerp(0.1, 0.1));
        }
        this.cameraMode = "follow";
    }

    // Stops following Dad and pans + zooms to a world point. zoom is relative (1 = no zoom).
    panTo(point, { zoom = CAMERA_ZOOM, duration = 1200 } = {}) {
        const camera = this.cameras.main;
        this.cameraMode = "script";
        camera.stopFollow();
        camera.pan(point.x, point.y, duration, "Sine.easeInOut", true);
        camera.zoomTo(RENDER_SCALE * zoom, duration, "Sine.easeInOut", true);
        return this.cs.wait(duration);
    }

    // Pans back to Dad, then follows him again
    async backToDad({ duration = 1000 } = {}) {
        const dad = this.cast.dad;
        await this.panTo({ x: dad.x, y: dad.y - DAD_HEIGHT / 2 }, { duration });
        this.followDad();
    }

    placeDad(x, y, facing) {
        const dad = this.cast.dad;
        const ground = this.grid.surfaceBelow(x, y - 30, y + 400);
        dad.setPosition(x, ground ?? y).face(facing);
        this.controller.sync();
    }

    // Near a drop (or falling), the camera pulls back and looks down so the player can see where
    // Dad will land before he commits
    lookingDown() {
        const dad = this.cast.dad;
        const body = this.controller.body;
        if (!body.onGround && body.vy > 0) return true;
        const onHallway = dad.y < art(PAINTINGS.level);
        if (this.stage === "drop" && onHallway && dad.x < art(HALLWAY.lookDownFrom)) return true;
        return this.stage === "paintings" && !onHallway && dad.y < art(PAINTINGS.bottomY - 600)
            && dad.x > art(PAINTINGS.lookDownFrom);
    }

    // --- The story -----------------------------------------------------------------------------

    // Scene 5: Dad tumbles out of the blue portal and lands in the hallway
    async arrive() {
        const dad = this.cast.dad;
        const camera = this.cameras.main;
        const portal = artPoint(ARRIVAL.portal);
        const landX = art(ARRIVAL.landX);
        const landY = this.grid.surfaceBelow(landX, art(HALLWAY.floorY) - 40, art(HALLWAY.floorY) + 40);
        this.glue = false;
        dad.setPosition(portal.x, portal.y + 20).setAlpha(0);
        camera.centerOn(portal.x - 80, portal.y + 40);
        camera.fadeIn(900, 255, 255, 255);

        await this.cs.play(async (cs) => {
            await cs.wait(500);
            // Out of the portal in a tumbling arc
            dad.setAlpha(1);
            this.tweens.add({ targets: dad, angle: -360, duration: 650, ease: "Sine.Out" });
            const start = { x: dad.x, y: dad.y };
            const peak = { x: (start.x + landX) / 2, y: start.y - 40 };
            await dad.flyAlong((t) => {
                const u = 1 - t;
                return {
                    x: u * u * start.x + 2 * u * t * peak.x + t * t * landX,
                    y: u * u * start.y + 2 * u * t * peak.y + t * t * landY,
                };
            }, { duration: 650, ease: "Sine.In", turn: false });
            dad.setAngle(0).face("left");
            this.controller.sync({ onGround: true });
            camera.shake(180, 0.003);
            this.followDad();
            this.glue = true;
            await cs.wait(700);
            await cs.say("dad", "It looks like I only have enough fuel for one more burst.");
        });
        this.startHallway();
    }

    // The player walks Dad down the hallway: the peek starts when he reaches the ledge
    startHallway() {
        this.stage = "hallway";
        this.hint.setText("Walk with ← → / A D.   Look at things with E.").show();
        this.time.delayedCall(6000, () => this.stage === "hallway" && this.hint.hide());
        this.controller.setEnabled(true);
    }

    // Dad peers down the drop at the end of the hallway, and sees into Papa's room (Scene 6).
    // The one real cutscene in the level.
    async peek() {
        this.stage = "peek";
        this.hint.hide();
        const dad = this.cast.dad;
        await this.cs.play(async (cs) => {
            dad.face("left");
            // Leans over the edge to look down
            this.tweens.add({ targets: dad, angle: -14, duration: 400, ease: "Sine.Out" });
            await cs.wait(500);

            // He can see into the room now
            const fire = artPoint(PAPA_ROOM.fire);
            this.lighting.reveal(fire.x, fire.y, 600);
            await this.panTo(artPoint(PAPA_ROOM.view), { zoom: 1.05, duration: 2200 });
            await cs.wait(400);
            await cs.say("papa", "Yes, yes, yes. More eggs. More chicken. More food for me.");
            // A closer look: Mum and Jane in the cage, and the poor dad on the spit
            await this.panTo(artPoint(PAPA_ROOM.cage), { zoom: 1.7, duration: 1100 });
            await cs.wait(900);
            await this.panTo(artPoint(PAPA_ROOM.spit), { zoom: 1.7, duration: 1000 });
            await cs.wait(1000);

            this.tweens.add({ targets: dad, angle: 0, duration: 300 });
            await this.backToDad({ duration: 1600 });
            await cs.say("dad", "Okay, it looks like the big jellyfish is the one controlling 'em.");
        });
        this.startDrop();
    }

    // After the peek, the rest is up to the player
    startDrop() {
        this.stage = "drop";
        this.controller.minX = -Infinity;
        this.hint.setText(DROP_HINT).show();
        this.controller.setEnabled(true);
    }

    landed(speed) {
        if (this.controller.deadly && speed > this.controller.tuning.lethalSpeed) return;   // die() handles it
        const dad = this.cast.dad;
        if (this.stage === "drop" && dad.y > art(PAINTINGS.level)) {
            this.stage = "paintings";
            this.hint.hide();
        } else if (this.stage === "paintings" && dad.y > art(PAINTINGS.bottomY - 200)) {
            this.survivedTheFall();
        }
    }

    async survivedTheFall() {
        this.setTimeScale(1);
        this.hint.hide();
        this.startBasement();
        await this.cs.play(async (cs) => {
            await cs.wait(400);
            await cs.say("dad", "Phew. That was the last of it.");
        });
    }

    // Scene 7: from here the level's the basement chapter's (see jellyfishBasement.js). Papa's room
    // moves on too, ready for Scene 8.
    startBasement() {
        this.stage = "basement";
        this.controller.minX = -Infinity;
        this.controller.deadly = false;     // from here on, falls just hurt his pride
        this.papaFight.setUpRoom();
        this.controller.setEnabled(true);
    }

    // Straight to Scene 8 (back out of the green portal, or a number key): Scene 7 already done
    skipToScene8() {
        this.startBasement();
        this.basement.skipToOpenPortal();
        for (const [x, y] of VISITED) this.lighting.reveal(art(x), art(y), 330);
    }

    // E at the open green portal: he walks in, and through to Jelly Mama (Scene 7.1)
    async intoGreenPortal() {
        if (this.leaving) return;
        this.leaving = true;
        this.hint.hide();
        const dad = this.cast.dad;
        const portal = artPoint(BASEMENT.portal);
        await this.cs.play(async (cs) => {
            dad.face(portal.x < dad.x ? "left" : "right");
            await dad.walkTo(portal.x);
            this.tweens.add({ targets: dad, alpha: 0, duration: 350 });
            this.cameras.main.fadeOut(600, 200, 255, 200);
            await cs.wait(700);
        });
        this.scene.start("JellyMamaScene");
    }

    // The end of Scene 8: on to Scene 9 (the ending), with Mum (3) or without her (2)
    finish(ending) {
        this.leaving = true;
        this.ui.dialogue.hide();
        if (this.scene.manager.keys.EndingScene) {
            this.scene.start("EndingScene", { ending });
            return;
        }
        // Scene 9 isn't in this build yet
        this.scene.start("TitleCardScene", {
            title: ending === 3 ? "Ending 3/3" : "Ending 2/3",
            subtitle: ending === 3 ? "Dad and Mum go home (Scene 9: coming soon)" : "Dad goes home alone (Scene 9: coming soon)",
            next: "MenuScene",
        });
    }

    // Plays a sound effect at its mix volume (config.volume scales it), if it loaded
    playSound(key, config = {}) {
        playSound(this, key, config);
    }

    // Landed too hard: Ending 1/3
    async die() {
        if (this.leaving) return;
        this.leaving = true;
        this.setTimeScale(1);
        this.stage = "dead";
        this.fallPrompt.setAlpha(0);
        this.hint.hide();
        const dad = this.cast.dad;
        const camera = this.cameras.main;
        this.meter.graphics.setVisible(false);
        camera.shake(450, 0.012);
        camera.flash(250, 150, 20, 20);
        // Splat
        this.tweens.add({ targets: dad.rig, scaleY: 0.35, scaleX: 1.35, duration: 120, ease: "Quad.Out" });
        await this.cs.wait(1600);
        camera.fadeOut(900, 0, 0, 0);
        stopMusic({ scene: this, fade: 900 });
        await new Promise((resolve) => camera.once("camerafadeoutcomplete", resolve));
        this.ui.dialogue.hide();
        this.scene.start("TitleCardScene", {
            title: "WELP, you died a stupid death ;)",
            titleSize: 46,
            subtitle: "Ending 1/3",
            hold: 4200,
            next: "CreditsScene",
            nextData: { ending: 1 },
        });
    }

    // --- Every frame ---------------------------------------------------------------------------

    update() {
        if (!this.cs || this.leaving) return;
        const dad = this.cast.dad;
        this.torchSound.update(dad.x, dad.y - DAD_HEIGHT * 0.6);
        const c = this.controller;
        const camera = this.cameras.main;

        // While a cutscene walks Dad along, keep his feet on the bumpy floor
        if (this.glue && !c.enabled) {
            const ground = this.grid.surfaceBelow(dad.x, dad.y - 12, dad.y + 12);
            if (ground !== null) dad.y = ground;
        }

        if (this.stage === "basement") {
            this.basement.update(this.time.now);
            this.papaFight.update(this.time.now);
        }

        if (this.cameraMode === "follow") {
            const lookDown = this.lookingDown();
            // The fight with Papa: pulled back, to see the drones coming
            const wide = ["fight", "burn"].includes(this.papaFight.stage);
            const zoom = RENDER_SCALE * (lookDown ? 0.95 : wide ? 1 : CAMERA_ZOOM);
            camera.setZoom(camera.zoom + (zoom - camera.zoom) * 0.04);
            const offsetY = lookDown ? -120 : DAD_HEIGHT / 2;
            camera.followOffset.y += (offsetY - camera.followOffset.y) * 0.04;
        }
        this.updateFallPrompt();

        // The player walked Dad up to the ledge: he peers over
        if (this.stage === "hallway" && c.enabled && !this.cs.playing && c.body.onGround && dad.x <= art(HALLWAY.barrier) + 2) {
            this.peek();
        }

        if (this.stage === "paintings") {
            const onPaintings = c.body.onGround && dad.y < art(PAINTINGS.bottomY - 600);
            // Same instructions at the second ledge as at the first
            const nearShaft = onPaintings && dad.x > art(PAINTINGS.lookDownFrom);
            if (nearShaft && !this.hintShown.shaft) {
                this.hintShown.shaft = true;
                this.hint.setText(DROP_HINT).show();
            } else if (!nearShaft && onPaintings && this.hintShown.shaft) {
                this.hintShown.shaft = false;
                this.hint.hide();
            }
        }

        // Slow motion while Dad falls off either ledge, to give slower players a moment
        const falling = !c.body.onGround && c.body.vy > 0;
        const overADrop = (this.stage === "drop" && dad.x < art(HALLWAY.edge) + 20)
            || (this.stage === "paintings" && dad.x > art(PAINTINGS.edge) - 20);
        const slow = falling && overADrop;
        this.setTimeScale(this.timeScale + ((slow ? DROP_TIME_SCALE : 1) - this.timeScale) * (slow ? 0.25 : 0.3));

        // Down the shaft, a player who isn't steering drifts gently out from the left wall, so the
        // fall goes all the way to the bottom instead of ending on the ledge partway down
        const k = c.keys;
        const steering = k.left.isDown || k.right.isDown || k.a.isDown || k.d.isDown;
        if (slow && this.stage === "paintings" && !steering && c.body.x < art(PAINTINGS.shaftMiddle)) {
            const dt = Math.min(this.game.loop.delta, 50) / 1000 * this.timeScale;
            c.body.x = Math.min(art(PAINTINGS.shaftMiddle), c.body.x + SHAFT_DRIFT * dt);
        }
    }

    // Slow motion for the whole scene: Dad's movement, the drones and fire (tweens) and timers.
    // (Not the camera or the UI, so the HOLD SPACE prompt still pulses at full speed.)
    setTimeScale(scale) {
        this.timeScale = scale;
        this.controller.timeScale = scale;
        this.tweens.timeScale = scale;
        this.time.timeScale = scale;
    }
}
