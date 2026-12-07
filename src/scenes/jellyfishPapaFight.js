import { BlendModes, Curves } from "phaser";
import { CHARACTERS } from "../characters";
import { COLORS } from "../fonts";
import { RENDER_SCALE } from "../view";
import { Pointer } from "../systems/pointer";
import { BossBar, showBanner } from "../systems/bossUI";
import { makeCan, flicker } from "./jellyfishBasement";
import { art, artPoint, PAPA_ROOM, PAPA_FIGHT, DAD_HEIGHT } from "./jellyfishLayout";
import { addLoop, playMusic, stopMusic, volumeOf } from "../systems/audio";

// Jelly Mama's voice, out of nowhere ("Beep. Boop.")
const MAMA_BINARY = "01000010 01100101 01100101 01110000 00101110 00100000 01000010 01101111 01101111 01110000 00101110";
const SWOOP_EVERY = 2600;   // ms between drones swooping at Dad
const FIRST_SWOOP = 3800;   // ms after the fight starts (after the banner) before the first swoop
const HIT_TOUCH = 0.7;      // how much of a drone's box counts for hitting Dad
const CLOSE_UP = 2.2;       // camera zoom (relative) on the kids in the reveal
const FLIGHT_SPEED = 300;   // world units a second, flying home

// Scene 8: Jelly Papa, a chapter of JellyfishCentralScene (the scene calls update() every frame).
//
// Papa's room has moved on since Dad peeked in: Jane is a fried egg in a pan on the fire, Joe is on
// the spit, and the dead dad is gone. Reaching the top of the left shaft (looking down into the room)
// plays the reveal, with an arrow on each kid: the drones come for Mum. If Dad talked to Jelly Mama,
// her voice overrides them and they set Mum down (Ending 3); if not, they drop her in the fire
// (Ending 2). Then the boss fight (banners that freeze the game, a boss bar, arrows on what to
// hit): cut every drone's wire (they swoop at Dad meanwhile; a hit knocks him down), then pour the
// Jelly Juice on Papa from the can and light him up with the jetpack.
export class PapaFight {
    constructor(scene, { metMama }) {
        this.scene = scene;
        this.metMama = metMama;
        this.stage = "waiting";
        this.invulnerableUntil = 0;
        this.flickering = false;
        this.swooping = new Set();
        this.removers = [];
        this.pointers = new Map();      // drone -> its arrow
    }

    // --- Building -----------------------------------------------------------------------------

    // Jane fried in the pan, Joe on the spit (the scene calls this when Scene 7 starts: until then,
    // the room is as Dad saw it when he peeked in)
    setUpRoom() {
        if (this.pan) return;
        const scene = this.scene;
        const depth = scene.depth;
        const pan = artPoint(PAPA_FIGHT.pan);
        this.pan = scene.add.image(pan.x, pan.y, "pan").setOrigin(0.5, 1).setDepth(depth.roast + 0.2);
        this.pan.setScale(70 / this.pan.width);
        // Jane, fried (the egg-yolk art), in the pan's bowl (the handle sticks out to the right)
        this.egg = scene.add.image(pan.x - 12, pan.y - 7, "egg-yolk").setOrigin(0.5, 1).setDepth(depth.roast + 0.3);
        this.egg.setScale(30 / this.egg.width);
        scene.jane.setVisible(false);
        // Sizzling: little puffs of steam off the pan
        scene.time.addEvent({
            delay: 260,
            loop: true,
            callback: () => {
                const puff = scene.add.circle(pan.x - 30 + Math.random() * 36, pan.y - 10, 2 + Math.random() * 2, 0xffffff, 0.5)
                    .setDepth(depth.roast + 0.4);
                scene.tweens.add({
                    targets: puff,
                    y: puff.y - 26 - Math.random() * 16,
                    x: puff.x + (Math.random() - 0.5) * 12,
                    alpha: 0,
                    scale: 2.2,
                    duration: 1100,
                    onComplete: () => puff.destroy(),
                });
            },
        });

        // Joe takes the dead dad's place on the spit (PLACEHOLDER: Joe's art turned on its side)
        const roast = scene.roast;
        scene.tweens.killTweensOf(roast);
        roast.setTexture("joe-whole").setAngle(-90).setFlipX(false);
        const s = 46 / roast.height;
        roast.setScale(s);
        scene.tweens.add({ targets: roast, scaleX: { from: s, to: -s }, duration: 1400, ease: "Sine.InOut", yoyo: true, repeat: -1 });
    }

    // --- The story ----------------------------------------------------------------------------

    // Dad has made it up to Papa's room (Scene 8 proper): what he sees, one thing at a time
    async reveal() {
        const scene = this.scene;
        const { dad, mum, papa } = scene.cast;
        const cs = scene.cs;
        this.stage = "reveal";
        scene.hint.hide();
        playMusic(scene, "jellyfish-central", { fadeIn: 6000 });
        const fire = artPoint(PAPA_ROOM.fire);
        scene.lighting.reveal(fire.x, fire.y, 700);
        scene.lighting.reveal(art(PAPA_ROOM.cage.x), art(PAPA_ROOM.cage.y), 400);
        scene.lighting.reveal(papa.x, papa.y - 80, 250);

        await cs.play(async () => {
            dad.face("right");
            await cs.wait(500);
            // The whole room first...
            await scene.panTo(artPoint(PAPA_ROOM.view), { zoom: 1, duration: 2000 });
            this.startFireSound(0.5);          // quiet while we look around
            await cs.wait(1200);

            // ...then Jane, fried in the pan...
            const pan = artPoint(PAPA_FIGHT.pan);
            await scene.panTo({ x: this.egg.x, y: pan.y - 20 }, { zoom: CLOSE_UP, duration: 1800 });
            // Cracked into the pan, then sizzling
            scene.playSound("egg-crack");
            scene.time.delayedCall(500, () => scene.playSound("egg-frying", { scoped: true }));
            const jane = this.point({ x: this.egg.x, y: this.egg.y - this.egg.displayHeight - 3, label: "Jane", color: CHARACTERS.jane.color });
            await cs.wait(1800);
            await cs.say("dad", "Jane...?");
            await cs.wait(600);
            jane.destroy();

            // ...and Joe, turning on the spit
            const spit = artPoint(PAPA_ROOM.spit);
            await scene.panTo({ x: spit.x, y: spit.y + 10 }, { zoom: CLOSE_UP, duration: 1600 });
            const joe = this.point({ x: spit.x, y: spit.y - 22, label: "Joe", color: CHARACTERS.joe.color });
            await cs.wait(1800);
            await cs.say("dad", "No... I told him to stay.");
            await cs.wait(600);
            joe.destroy();
            await cs.wait(700);

            // The drones come for Mum
            await scene.panTo(artPoint(PAPA_ROOM.cage), { zoom: 1.6, duration: 1600 });
            const mumArrow = this.point({ target: mum, offsetY: -mum.displayHeight - 4, label: "Mum", color: CHARACTERS.mum.color });
            await cs.wait(900);
            const carriers = scene.swarm.place([artPoint(PAPA_FIGHT.carriersFrom), artPoint(PAPA_FIGHT.carriersFrom)]);
            carriers.forEach((d) => d.setDepth(scene.depth.drones));
            this.carriers = carriers;
            const grab = [{ x: mum.x - 20, y: mum.headY + 4 }, { x: mum.x + 20, y: mum.headY + 4 }];
            await Promise.all(carriers.map((d, i) => d.moveTo(grab[i].x, grab[i].y, { duration: 1800 })));
            await cs.wait(500);
            mumArrow.destroy();
            // Up and out of the cage, Mum dangling between them; the camera keeps her in the middle
            this.followOnScreen(mum, 1.5);
            mum.setDepth(scene.depth.drones - 0.1);
            await new Promise((resolve) => scene.tweens.add({
                targets: [...carriers, mum], y: "-=60", duration: 1200, ease: "Sine.InOut", onComplete: resolve,
            }));
            await cs.wait(600);

            if (this.metMama) {
                await this.mamaOverrides(carriers);
            } else {
                await this.dropMumInFire(carriers);
            }
            await cs.wait(800);

            // Papa, and on to the fight
            await scene.panTo({ x: papa.x + 40, y: papa.y - 90 }, { zoom: 1.6, duration: 1500 });
            await cs.say("papa", "You want them back, little rooster? Come and take them.");
            await scene.backToDad({ duration: 1400 });
        });
        this.startFight();
    }

    // Ending 3: Jelly Mama's voice cuts in, the carriers' wires drop, and they set Mum down
    async mamaOverrides(carriers) {
        const scene = this.scene;
        const { mum } = scene.cast;
        scene.playSound("mama-beep-happy");
        await scene.cs.say("mama", MAMA_BINARY, { voice: "computer" });
        carriers.forEach((d) => {
            this.spark(scene.swarm.wireEnd(d));
            scene.swarm.cut(d);
        });
        scene.playSound("powering-down", { scoped: true });
        await scene.cs.wait(900);
        // The drones fly down, gently, and let her go (the camera follows her all the way): across
        // to the right first, then straight down, well clear of the spit and the fire
        const x = art(PAPA_FIGHT.mumDrop.x);
        const floor = this.floorAt(x);
        await Promise.all([
            mum.moveTo(x, mum.y, { duration: 2000, turn: false }),
            carriers[0].moveTo(x - 20, carriers[0].y, { duration: 2000 }),
            carriers[1].moveTo(x + 20, carriers[1].y, { duration: 2000 }),
        ]);
        await Promise.all([
            mum.moveTo(x, floor, { duration: 3200, turn: false }),
            carriers[0].moveTo(x - 20, floor - mum.displayHeight + 4, { duration: 3200 }),
            carriers[1].moveTo(x + 20, floor - mum.displayHeight + 4, { duration: 3200 }),
        ]);
        mum.setDepth(scene.depth.floorThings);
        // Their job done, they sink to the floor, lifeless
        carriers.forEach((d, i) => {
            scene.swarm.setDead(d);
            d.setFloating(false);
            const dx = i ? 34 : -34;
            scene.tweens.add({ targets: d, x: d.x + dx, y: this.floorAt(d.x + dx), angle: i ? 70 : -70, duration: 900, ease: "Bounce.Out" });
        });
        await scene.cs.wait(1400);
    }

    // Ending 2: the drones carry her over the fire and drop her in it. She comes out of the flames
    // cooked (PLACEHOLDER: the dead rooster art, tinted roast-brown), so there's no doubt what happened.
    async dropMumInFire(carriers) {
        const scene = this.scene;
        const { mum } = scene.cast;
        const cs = scene.cs;
        const x = art(PAPA_FIGHT.fireDrop.x);
        const above = art(PAPA_FIGHT.fireDrop.above);
        const bed = this.floorAt(x);
        mum.face("left");
        // Over to the fire (the camera's still following her)...
        await Promise.all([
            mum.moveTo(x, above + mum.displayHeight, { duration: 2600, turn: false }),
            carriers[0].moveTo(x - 20, above, { duration: 2600 }),
            carriers[1].moveTo(x + 20, above, { duration: 2600 }),
        ]);
        // ...then the camera holds still with her and the flames below both in view
        await scene.panTo({ x, y: (above + bed) / 2 + 10 }, { zoom: 1.3, duration: 1000 });
        await cs.wait(900);

        // They let go, and fly off
        carriers.forEach((d, i) => {
            d.moveTo(art(PAPA_FIGHT.carriersFrom.x) + (i ? 30 : -30), art(PAPA_FIGHT.carriersFrom.y), { duration: 2400 })
                .then(() => scene.swarm.cut(d));
        });
        mum.setDepth(scene.depth.fire + 0.6);
        await new Promise((resolve) => scene.tweens.add({ targets: mum, y: bed, duration: 650, ease: "Quad.In", onComplete: resolve }));

        // Into the flames: a burst of fire, and what's left of her is cooked
        this.startFireSound(1);
        scene.cameras.main.shake(350, 0.007);
        const flash = scene.add.circle(x, bed - 20, 18, 0xffb040, 0.95).setBlendMode(BlendModes.ADD).setDepth(scene.depth.roast + 0.6);
        scene.tweens.add({ targets: flash, scale: 4, alpha: 0, duration: 700, onComplete: () => flash.destroy() });
        this.flameBurst(x, bed, 50, 1600);
        mum.setVisible(false);
        // (in front of the pan, so nothing hides her)
        const cooked = scene.add.image(x, bed + 2, "dead-dad").setOrigin(0.5, 1).setDepth(scene.depth.roast + 0.25).setTint(0xb8743a);
        cooked.setScale(72 / cooked.width).setFlipX(true);
        this.cookedMum = cooked;
        await cs.wait(1100);
        await scene.panTo({ x, y: bed - 30 }, { zoom: 2.2, duration: 1100 });
        const arrow = this.point({ x, y: cooked.y - cooked.displayHeight - 4, label: "Mum", color: CHARACTERS.mum.color });
        await cs.wait(1200);
        await cs.say("dad", "Honey! No!");
        await cs.wait(1400);
        arrow.destroy();
    }

    // The fire crackling, on a loop until Dad's out of here (the scene ending stops it).
    // level scales its mix volume (in audio.js): 1 is the full roar.
    startFireSound(level) {
        if (this.fireSound) { this.fireSound.setVolume(volumeOf("fire", level)); return; }   // already crackling: just change the level
        this.fireSound = addLoop(this.scene, "fire", { volume: level });
    }

    // Flames leaping up from (x, y) for a while, in front of things
    flameBurst(x, y, width, duration) {
        const scene = this.scene;
        const event = scene.time.addEvent({
            delay: 35,
            loop: true,
            callback: () => {
                const flame = scene.add.circle(x + (Math.random() - 0.5) * width, y - Math.random() * 12,
                    4 + Math.random() * 6, Math.random() < 0.5 ? 0xff7a1a : 0xffc23a, 0.9)
                    .setBlendMode(BlendModes.ADD).setDepth(scene.depth.roast + 0.5);
                scene.tweens.add({ targets: flame, y: flame.y - 30 - Math.random() * 40, scale: 0.2, alpha: 0, duration: 650, onComplete: () => flame.destroy() });
            },
        });
        scene.time.delayedCall(duration, () => event.remove());
    }

    // The fight: every patrolling drone has to have its wire cut, then Papa gets the juice
    async startFight() {
        const scene = this.scene;
        this.stage = "fight";
        this.fighters = scene.patrols.map((p) => p.drone);
        this.cutCount = 0;
        scene.hint.hide();
        this.markDrones();
        // Everything stops while the player reads what to do; the bar (with the same instructions,
        // shorter) only comes up once the banner's gone, so they're never on screen twice
        await this.announce({
            kicker: "BOSS FIGHT",
            title: "JELLY PAPA",
            lines: ["The Jellyfish Drones are under Jelly Papa's influence!", "Fly up to each drone and cut its connection to disable it (E)."],
        });
        // One segment per wire, and one for Papa himself
        this.bar = new BossBar(scene.ui, { name: "JELLY PAPA", segments: this.fighters.length + 1 });
        this.updateObjective();
        scene.events.once("shutdown", () => this.bar?.container.destroy());
        scene.cameras.main.shake(500, 0.005);
        scene.time.delayedCall(FIRST_SWOOP, () => {
            if (this.stage !== "fight") return;
            this.swoopTimer = scene.time.addEvent({ delay: SWOOP_EVERY, loop: true, callback: () => this.swoopSomeone() });
        });
    }

    // A boss-fight banner, with the game frozen under it until the player presses a key
    async announce(banner) {
        const scene = this.scene;
        scene.scene.pause();
        await showBanner(scene.ui, { ...banner, waitForKey: true });
        scene.scene.resume();
        // Keys pressed or let go while frozen were missed: start again from all up
        scene.input.keyboard.resetKeys();
    }

    // An arrow over each wired drone, and E near it to cut its wire
    markDrones() {
        const scene = this.scene;
        for (const drone of this.fighters) {
            this.pointers.set(drone, this.point({ target: drone, offsetY: -drone.displayHeight - 4, color: COLORS.ember, size: 0.8 }));
            this.removers.push(scene.controller.addInteraction({
                target: drone,
                offsetY: 30,
                yRange: 90,
                range: 50,
                label: "Cut the connection",
                when: () => this.stage === "fight" && scene.swarm.wired.has(drone),
                onInteract: () => this.cutWire(drone),
            }));
        }
    }

    updateObjective() {
        const total = this.fighters.length;
        this.bar.setObjective(`Fly up to each drone and cut its connection (E)   (${this.cutCount}/${total})`);
    }

    swoopSomeone() {
        const scene = this.scene;
        if (scene.cs.playing || this.stage !== "fight") return;
        const ready = this.fighters.filter((d) => scene.swarm.wired.has(d) && !this.swooping.has(d));
        if (!ready.length) return;
        // The nearest one goes for him
        const dad = scene.cast.dad;
        ready.sort((a, b) => Math.hypot(a.x - dad.x, a.y - dad.y) - Math.hypot(b.x - dad.x, b.y - dad.y));
        this.swoop(ready[0]);
    }

    // A drone dives at where Dad is, then goes back to its patrol
    swoop(drone) {
        const scene = this.scene;
        const dad = scene.cast.dad;
        scene.patrols.find((p) => p.drone === drone)?.tween.pause();
        this.swooping.add(drone);
        const home = { x: drone.x, y: drone.y };
        const target = { x: dad.x, y: dad.y - DAD_HEIGHT * 0.2 };
        drone.face(target.x < drone.x ? "left" : "right");
        // A shiver first, as a warning
        drone.rig.list.forEach((p) => p.setTint(0xffb070));
        drone.swoop = scene.tweens.chain({
            targets: drone,
            tweens: [
                { x: home.x + 3, duration: 60, yoyo: true, repeat: 3 },
                { x: target.x, y: target.y, duration: 700, ease: "Sine.In" },
                { x: home.x, y: home.y, duration: 1000, ease: "Sine.InOut", delay: 150 },
            ],
            onComplete: () => this.endSwoop(drone),
        });
    }

    endSwoop(drone) {
        this.swooping.delete(drone);
        drone.swoop = null;
        if (!this.scene.swarm.wired.has(drone)) return;
        drone.rig.list.forEach((p) => p.clearTint());
        this.scene.patrols.find((p) => p.drone === drone)?.tween.resume();
    }

    // E at a drone: its wire snaps, and it drops dead
    cutWire(drone) {
        const scene = this.scene;
        if (!scene.swarm.wired.has(drone)) return;
        this.spark(scene.swarm.wireEnd(drone));
        scene.swarm.cut(drone);
        scene.playSound("powering-down", { scoped: true });
        scene.cameras.main.shake(150, 0.004);
        drone.swoop?.stop();
        this.swooping.delete(drone);
        scene.patrols.find((p) => p.drone === drone)?.tween.stop();
        this.pointers.get(drone)?.destroy();
        scene.swarm.setDead(drone);
        drone.setFloating(false);
        scene.tweens.add({ targets: drone, y: this.floorAt(drone.x), angle: drone.facing === "left" ? -75 : 75, duration: 900, ease: "Bounce.Out" });

        this.cutCount += 1;
        this.bar.setRemaining(this.fighters.length - this.cutCount + 1);
        if (this.cutCount < this.fighters.length) {
            this.updateObjective();
            return;
        }
        this.papaIsNext();
    }

    // All the wires are cut: Papa's on his own
    async papaIsNext() {
        const scene = this.scene;
        this.stage = "burn";
        this.swoopTimer?.remove();
        const papa = scene.papa;
        const overPapa = { get x() { return papa.x; }, get y() { return papa.headY; } };
        this.papaArrow = this.point({ target: overPapa, offsetY: -6, label: "Jelly Juice!", color: "#c8ff6a" });
        this.removers.push(scene.controller.addInteraction({
            target: overPapa,
            yRange: 70,
            range: 60,
            label: "Pour the Jelly Juice",
            when: () => this.stage === "burn",
            onInteract: () => this.burnPapa(),
        }));
        // Frozen while they read it; the bar's instructions are hidden meanwhile (one set at a time)
        this.bar.setObjective("");
        await this.announce({
            kicker: "HIS DRONES ARE DOWN",
            title: "Now Papa!",
            lines: ["Fly over him and press E to pour the Jelly Juice."],
        });
        this.bar.setObjective("Fly over Papa and press E to pour the Jelly Juice on him!");
    }

    // From the can onto Papa, then the jetpack lights him up, and on to the end of the scene: one
    // cutscene the whole way (Dad hovers over him, thrusters on, until he's done for)
    async burnPapa() {
        const scene = this.scene;
        const { dad, papa } = scene.cast;
        this.stage = "burning";
        this.removers.forEach((remove) => remove());
        this.papaArrow?.destroy();
        dad.setAlpha(1);
        this.flickering = false;
        const ending = this.metMama ? 3 : 2;
        await scene.cs.play(async (cs) => {
            // (the cutscene switches the controller off, and with it the flames: back on)
            scene.jetpack.ignite(true);
            this.bar.setObjective("");
            const side = dad.x < papa.x ? 1 : -1;
            dad.face(side > 0 ? "right" : "left");
            // Hovering just over his dome (not sunk into it), so the pour and the flames both show
            const hoverY = Math.min(dad.y, papa.headY - 16);
            await Promise.all([
                dad.moveTo(dad.x, hoverY, { duration: 400, turn: false }),
                scene.panTo({ x: papa.x, y: papa.headY - 10 }, { zoom: 1.9, duration: 900 }),
            ]);

            // He gets out the Jelly Juice can, tips it up, and it glugs out onto Papa
            const can = makeCan(scene, dad.x + side * 15, dad.y - 20, "JELLY").setDepth(scene.depth.dad + 0.5).setAlpha(0);
            await new Promise((resolve) => scene.tweens.add({ targets: can, alpha: 1, y: can.y - 6, duration: 300, onComplete: resolve }));
            await new Promise((resolve) => scene.tweens.add({ targets: can, angle: side * 150, duration: 600, ease: "Sine.InOut", onComplete: resolve }));
            const pour = scene.time.addEvent({
                delay: 55,
                loop: true,
                callback: () => {
                    const spout = can.getWorldTransformMatrix().transformPoint(-2, -30, { x: 0, y: 0 });
                    const drop = scene.add.circle(spout.x, spout.y, 2 + Math.random(), 0xc8ff6a, 0.95).setDepth(scene.depth.dad - 0.5);
                    scene.tweens.add({
                        targets: drop,
                        x: papa.x + (Math.random() - 0.5) * 40,
                        y: papa.headY + 10 + Math.random() * 40,
                        duration: 420,
                        ease: "Quad.In",
                        onComplete: () => drop.destroy(),
                    });
                },
            });
            await cs.wait(400);
            papa.rig.list.forEach((p) => p.setTint(0xd6ff9a));
            await cs.wait(1200);
            pour.remove();
            await new Promise((resolve) => scene.tweens.add({ targets: can, angle: 0, duration: 400, onComplete: resolve }));
            scene.tweens.add({ targets: can, alpha: 0, y: can.y + 8, duration: 300, onComplete: () => can.destroy() });
            await cs.wait(500);
            await cs.say("dad", "\"Jelly Juice. Highly flammable.\"");
            await cs.say("dad", "Let's turn up the heat.");

            // A blast of the jetpack: a fireball down onto him
            scene.jetpack.ignite(true, 1.6);
            const ball = scene.add.circle(dad.x, dad.y, 7, 0xffa030).setBlendMode(BlendModes.ADD).setDepth(scene.depth.dad + 1);
            await new Promise((resolve) => scene.tweens.add({ targets: ball, x: papa.x, y: papa.headY + 40, scale: 2, duration: 450, ease: "Quad.In", onComplete: resolve }));
            ball.destroy();
            scene.jetpack.ignite(true);
            this.setPapaOnFire();
            this.bar.setRemaining(0);
            await cs.wait(1000);
            await cs.say("papa", "NOOO! My eggs... my beautiful eggs...");
            await this.burnDown();
            await cs.wait(600);

            // He's done for: pull back to see it all (the heap, the fire, Dad hovering)
            this.bar.destroy();
            await scene.panTo({ x: (papa.x + art(PAPA_ROOM.fire.x)) / 2, y: papa.y - 130 }, { zoom: 1, duration: 1600 });
            await showBanner(scene.ui, { kicker: "BOSS DEFEATED", title: "JELLY PAPA", color: COLORS.gold, waitForKey: true });
            await cs.wait(400);
            await this.goHome(cs, ending);
        });
        scene.finish(ending);
    }

    setPapaOnFire() {
        const scene = this.scene;
        const papa = scene.papa;
        this.startFireSound(1);
        scene.cameras.main.shake(400, 0.006);
        papa.rig.list.forEach((p) => p.setTint(0xff8a3a));
        this.fireLight = scene.lighting.addLight({ follow: papa, offsetY: -80, radius: 420, intensity: 1, flicker: 0.25, glow: 0xff6a1a, glowAlpha: 0.45 });
        // Flames licking up off him
        this.fireEvent = scene.time.addEvent({
            delay: 45,
            loop: true,
            callback: () => {
                const w = papa.frame_width * papa.base_scale * 0.8;
                const h = papa.displayHeight * Math.abs(papa.scaleY);
                const flame = scene.add.circle(papa.x + (Math.random() - 0.5) * w, papa.y - Math.random() * h * 0.8,
                    4 + Math.random() * 6, Math.random() < 0.5 ? 0xff7a1a : 0xffc23a, 0.9)
                    .setBlendMode(BlendModes.ADD).setDepth(scene.depth.papa + 0.5);
                scene.tweens.add({ targets: flame, y: flame.y - 30 - Math.random() * 30, scale: 0.2, alpha: 0, duration: 600, onComplete: () => flame.destroy() });
            },
        });
    }

    // He chars black and slumps down into a smoking heap on his throne (he stays solid: no fading)
    async burnDown() {
        const scene = this.scene;
        const papa = scene.papa;
        papa.setFloating(false);
        const sx = papa.scaleX;
        const sy = papa.scaleY;
        const from = { r: 0xff, g: 0x8a, b: 0x3a };
        const to = { r: 0x2a, g: 0x1c, b: 0x1c };
        const t = { v: 0 };
        await new Promise((resolve) => scene.tweens.add({
            targets: t,
            v: 1,
            duration: 2800,
            ease: "Sine.In",
            onUpdate: () => {
                const mix = (a, b) => Math.round(a + (b - a) * t.v);
                const color = (mix(from.r, to.r) << 16) | (mix(from.g, to.g) << 8) | mix(from.b, to.b);
                papa.rig.list.forEach((p) => p.setTint(color));
                papa.setScale(sx * (1 + 0.2 * t.v), sy * (1 - 0.82 * t.v));
            },
            onComplete: resolve,
        }));
        this.fireEvent.remove();
        if (this.fireLight) scene.lighting.setLightOn(this.fireLight, false);
        // Nothing's wired to him any more (the dead spit-turner either), and his node is gone
        scene.swarm.drones.forEach((d) => scene.swarm.cut(d));
        scene.swarm.glow?.setVisible(false);
        // Smoke off the heap
        for (let i = 0; i < 14; i++) {
            const puff = scene.add.circle(papa.x + (Math.random() - 0.5) * 40, papa.y - 10, 5 + Math.random() * 4, 0x555055, 0.6)
                .setDepth(scene.depth.papa + 0.5);
            scene.tweens.add({ targets: puff, y: puff.y - 60 - Math.random() * 40, scale: 2.5, alpha: 0, duration: 1800, delay: i * 120, onComplete: () => puff.destroy() });
        }
    }

    // The end of Scene 8 (still in burnPapa's cutscene): home, with Mum (Ending 3) or without her
    // (Ending 2)
    async goHome(cs, ending) {
        const scene = this.scene;
        const { dad, mum } = scene.cast;
        this.stage = "done";
        scene.followDad();
        if (ending === 3) {
            // Dad flies over the fire to Mum (she stays put, well clear of it)
            const endX = mum.x - 46;
            await this.flyTo(endX, this.floorAt(endX));
            dad.face("right");
            mum.face("left");
            await cs.wait(500);
            await cs.say("mum", "You came for me.");
            await cs.say("dad", "Course I did. Let's go home.");
        } else {
            // Down onto the floor beside the heap, alone (thrusters on till he lands)
            const floor = this.floorAt(dad.x);
            await dad.moveTo(dad.x, floor, { duration: Math.max(300, (floor - dad.y) * 4), turn: false });
            scene.jetpack.ignite(false);
            scene.controller.sync({ onGround: true });
            await cs.wait(1200);
            await cs.say("dad", "... *sigh*. Let's go home...");
        }
        await cs.wait(400);
        await this.flyHome(ending === 3);
    }

    // Home the way he came: a jetpack flight out of Papa's room and along the torch hallway to the
    // blue portal (carrying Mum, if she's alive), then into it
    async flyHome(withMum) {
        const scene = this.scene;
        const { dad, mum } = scene.cast;
        dad.face("right");
        if (withMum) dad.carry(mum);
        scene.jetpack.ignite(true);
        // The fire's crackle fades as he leaves the room
        if (this.fireSound) scene.tweens.add({ targets: this.fireSound, volume: 0, duration: 3000 });
        // A smooth curve through the route: straight up off the floor first, then on through the gap
        const points = [{ x: dad.x, y: dad.y }, { x: dad.x + 10, y: dad.y - 70 }];
        // Starting left of the fire (beside Papa's heap), up and over it, clear of Joe on the spit
        if (dad.x < art(PAPA_ROOM.fire.x)) points.push({ x: art(PAPA_ROOM.fire.x), y: art(PAPA_FIGHT.overFire) });
        const route = new Curves.Spline([...points, ...PAPA_FIGHT.flightHome.map(artPoint)]);
        await dad.flyAlong((t) => route.getPointAt(t), {
            duration: route.getLength() / FLIGHT_SPEED * 1000,
            ease: "Sine.InOut",
            turn: false,
        });
        // In through the portal
        scene.tweens.add({ targets: [dad, scene.meter.graphics, ...(withMum ? [mum] : [])], alpha: 0, duration: 450 });
        stopMusic({ scene, fade: 1200 });
        await scene.cs.fadeOut(1200);
    }

    // A jetpack flight in an arc to (x, y), high over the fire
    async flyTo(x, y) {
        const scene = this.scene;
        const dad = scene.cast.dad;
        const start = { x: dad.x, y: dad.y };
        const peak = { x: (start.x + x) / 2, y: Math.min(start.y, y, art(PAPA_FIGHT.overFire)) - 20 };
        dad.face(x < dad.x ? "left" : "right");
        scene.jetpack.ignite(true);
        await dad.flyAlong((t) => {
            const u = 1 - t;
            return {
                x: u * u * start.x + 2 * u * t * peak.x + t * t * x,
                y: u * u * start.y + 2 * u * t * peak.y + t * t * y,
            };
        }, { duration: 2400, ease: "Sine.InOut", turn: false });
        scene.jetpack.ignite(false);
        scene.controller.sync({ onGround: true });
    }

    // --- Every frame --------------------------------------------------------------------------

    update(time) {
        const scene = this.scene;
        const dad = scene.cast.dad;
        const c = scene.controller;

        // Up the left shaft to the top of the rock, looking down into Papa's room (or straight
        // onto his floor): Scene 8
        if (this.stage === "waiting" && c.enabled && !scene.cs.playing && c.body.onGround) {
            const ax = dad.x / art(1);
            const ay = dad.y / art(1);
            const top = PAPA_FIGHT.ledgeTop;
            const room = PAPA_FIGHT.room;
            const onTop = ax > top.x1 && ax < top.x2 && ay < top.maxY;
            const inRoom = ax > room.x1 && ax < room.x2 && ay > room.floorFrom && ay < room.floorTo;
            if (onTop || inRoom) this.reveal();
        }

        // A swooping drone hits him: knocked down
        if (this.stage === "fight" && c.enabled && time > this.invulnerableUntil) {
            for (const drone of this.swooping) {
                if (this.touching(drone)) {
                    this.invulnerableUntil = time + 1200;
                    c.knockback(Math.sign(dad.x - drone.x) || 1, { lift: -250, duration: 450 });
                    scene.cameras.main.shake(200, 0.006);
                    this.spark({ x: (dad.x + drone.x) / 2, y: dad.y - DAD_HEIGHT * 0.5 });
                    break;
                }
            }
        }
        // Flicker while he can't be hit again (and always solid again after)
        this.flickering = flicker(dad, this.stage === "fight" && time < this.invulnerableUntil, this.flickering, time);
    }

    // --- Helpers ------------------------------------------------------------------------------

    // An arrow (and name) pointing at something, over the darkness
    point(options) {
        return new Pointer(this.scene, { depth: this.scene.depth.darkness + 1, ...options });
    }

    // The camera follows something that's moving (keeping it in the middle), zoomed in
    followOnScreen(target, zoom) {
        const scene = this.scene;
        const camera = scene.cameras.main;
        scene.cameraMode = "script";
        camera.startFollow(target, false, 0.08, 0.08);
        camera.setFollowOffset(0, target.displayHeight / 2);
        camera.zoomTo(RENDER_SCALE * zoom, 900, "Sine.easeInOut", true);
    }

    touching(drone) {
        const dad = this.scene.cast.dad;
        const body = this.scene.controller.body;
        const b = drone.getBounds();
        const sx = b.width * (1 - HIT_TOUCH) / 2;
        const sy = b.height * (1 - HIT_TOUCH) / 2;
        return dad.x + body.halfWidth > b.x + sx && dad.x - body.halfWidth < b.right - sx
            && dad.y > b.y + sy && dad.y - body.height < b.bottom - sy;
    }

    floorAt(x) {
        const grid = this.scene.grid;
        return grid.surfaceBelow(x, art(PAPA_FIGHT.room.floorFrom), art(PAPA_FIGHT.room.floorTo + 200)) ?? art(2600);
    }

    spark({ x, y }) {
        const scene = this.scene;
        const spark = scene.add.circle(x, y, 6, 0xfff3a0, 0.95).setBlendMode(BlendModes.ADD).setDepth(scene.depth.dad + 1);
        scene.tweens.add({ targets: spark, scale: 3, alpha: 0, duration: 320, onComplete: () => spark.destroy() });
    }
}
