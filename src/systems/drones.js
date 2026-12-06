import { BlendModes, Math as PhaserMath } from "phaser";
import { Character } from "./Character";
import { playSound } from "./audio";

const WIRE_COLOR = 0xd9482b;        // one plain color, no outline
const DEAD_WIRE_COLOR = 0x7a6a66;
const WIRE_WIDTH = 2;
// Wires from Papa's head (wireFrom):
const NODE_COLOR = 0xff7a4a;         // the glowing node on his head, and the signals
const NODE_SPREAD = 4;               // wires leave the node spread up to this far apart (inside its glow)
const NODE_FADE = 30;                // wires fade in over this many units from the node
const SIGNAL_PERIOD = 2200;          // ms for a signal to run from Papa to a drone

const smoothstep = (a, b, x) => {
    const t = PhaserMath.Clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};

// The orange jellyfish drones. Each one hangs from the sky portal on a "mind connection" wire.
//
//   const swarm = new DroneSwarm(this, portal);
//   const drones = await swarm.emerge([{ x: 250, y: 300 }, { x: 330, y: 330 }]);
//   await swarm.kill(drones[0], { onDeath: () => ... });
//   swarm.cut(drones[1]);        // remove its wire
//
// Without a portal, wires come from wherever wireFrom says instead (e.g. Papa Jellyfish's head)
// and hang between the two ends:
//   const swarm = new DroneSwarm(this, null, { wireFrom: () => ({ x: papa.x, y: papa.headY }) });
//   swarm.place([{ x: 300, y: 200 }]);
//   swarm.setDead(drone);        // a dead drone that still does chores: grey, on a grey wire
//
// PLACEHOLDER: the wires are drawn in code (see ASSETS_TODO.md).
export class DroneSwarm {
    constructor(scene, portal, { height = 56, wireFrom = null } = {}) {
        this.scene = scene;
        this.portal = portal;
        this.wireFrom = wireFrom;
        this.height = height;
        this.drones = [];
        this.wired = new Set();
        this.dead = new Set();
        // Things passing through the portal are masked by it; without a portal nothing is masked
        this.mask = portal ? (object) => portal.applyMask(object) : (object) => object;
        // Wires start inside the portal: they're hidden above its line, so they seem to come out of it
        this.wires = this.mask(scene.add.graphics());
        // With wireFrom (Papa's head), a glowing node where the wires come out, and signals running
        // down the wires (on top of the wires)
        this.glow = wireFrom ? scene.add.graphics() : null;

        scene.events.on("update", this.drawWires, this);
        scene.events.once("shutdown", () => scene.events.off("update", this.drawWires, this));
    }

    // Drones drop out of the portal one after another, then fly to hover at the given points
    emerge(points, { stagger = 280 } = {}) {
        return Promise.all(points.map((point, i) => new Promise((resolve) => {
            this.scene.time.delayedCall(i * stagger, async () => {
                // Start inside the portal (hidden by its mask), spread across its opening, and drop out
                const x = this.portal.x + (point.x - this.portal.x) * 0.35;
                const drone = this.spawn(x, this.portal.y - 14);
                playSound(this.scene, "portal-enter-exit");
                this.portal.ripple(x, { width: 40, depth: 2 });
                const below = this.portal.beneath(drone, x);
                await drone.moveTo(x, below.y + 6, { duration: 700, ease: "Sine.Out", turn: false });
                await drone.moveTo(point.x, point.y, { duration: 800, ease: "Sine.InOut" });
                resolve(drone);
            });
        })));
    }

    // Drones already hovering at the given points (e.g. at the start of a later scene)
    place(points) {
        return points.map((point) => this.spawn(point.x, point.y));
    }

    spawn(x, y) {
        const drone = new Character(this.scene, "drone", x, y, { height: this.height }).setFloating(true);
        this.mask(drone);
        this.drones.push(drone);
        this.wired.add(drone);
        return drone;
    }

    // Already dead (grey, on a grey wire), but still hanging around, e.g. turning a spit
    setDead(drone) {
        drone.rig.list.forEach((p) => p.clearTint().setTint(0x6a6470));
        this.dead.add(drone);
        return drone;
    }

    // Remove a drone's wire
    cut(drone) {
        this.wired.delete(drone);
    }

    // A drone dies: it sparks, goes limp on its wire, and its spirit floats out of the body
    // and travels up the wire into the portal.
    async kill(drone, { onDeath = null } = {}) {
        const scene = this.scene;
        const parts = drone.rig.list;
        parts.forEach((p) => p.setTintFill(0xffffff));
        onDeath?.(drone);
        this.dead.add(drone);
        await wait(scene, 120);
        parts.forEach((p) => p.clearTint().setTint(0x8a8a8a));

        // Goes limp and sags on its wire
        drone.setFloating(false);
        scene.tweens.add({
            targets: drone,
            y: drone.y + 34,
            angle: drone.facing === "left" ? -28 : 28,
            duration: 800,
            ease: "Bounce.Out",
        });

        // The spirit rises out of the body...
        const spirit = new Character(scene, "drone", drone.x, drone.y, { height: this.height }).setAlpha(0);
        spirit.rig.list.forEach((p) => p.setTintFill(0xdff6ff));
        spirit.setBlendMode(BlendModes.ADD).setFloating(true);
        await tween(scene, { targets: spirit, alpha: 0.75, y: drone.y - 26, duration: 700, ease: "Sine.Out" });

        // ...shrinks into a spark where the wire meets the drone...
        const end = this.wireEnd(drone);
        await tween(scene, {
            targets: spirit,
            x: end.x,
            y: end.y + spirit.displayHeight * 0.1,
            scaleX: spirit.scaleX * 0.12,
            scaleY: spirit.scaleY * 0.12,
            duration: 450,
            ease: "Sine.In",
        });
        spirit.destroy();

        // ...and the spark runs up the wire into the portal
        const spark = this.mask(scene.add.circle(end.x, end.y, 4, 0xffffff).setBlendMode(BlendModes.ADD));
        const halo = this.mask(scene.add.circle(end.x, end.y, 10, 0xbfe9ff, 0.45).setBlendMode(BlendModes.ADD));
        const progress = { t: 1 };
        await tween(scene, {
            targets: progress,
            t: 0,
            duration: 900,
            ease: "Sine.InOut",
            onUpdate: () => {
                const p = this.wirePoint(drone, progress.t);
                spark.setPosition(p.x, p.y);
                halo.setPosition(p.x, p.y);
            },
        });
        spark.destroy();
        halo.destroy();
        playSound(this.scene, "portal-enter-exit");
        this.portal?.pulse();
    }

    // Where a drone's wire attaches: the top of its dome, wherever the drone is right now
    // (follows its bob, sway, tilt, size and facing).
    wireEnd(drone) {
        const matrix = drone.rig.getWorldTransformMatrix();
        return matrix.transformPoint(0, -drone.frame_height * 0.95, { x: 0, y: 0 });
    }

    // Where a drone's wire comes out of: a point inside the portal (hidden by its mask), spread
    // across the opening towards the drone's side. The wire comes into view at the portal's middle line.
    wireStart(end) {
        if (this.wireFrom) {
            // Spread a little across the top of the dome, towards the drone's side, dipping at the
            // sides like the dome does
            const node = this.wireFrom(end);
            const dx = PhaserMath.Clamp((end.x - node.x) * 0.05, -NODE_SPREAD, NODE_SPREAD);
            return { x: node.x + dx, y: node.y + Math.abs(dx) * 0.4 };
        }
        const reach = this.portal.radii.x * 0.6;
        const offset = PhaserMath.Clamp((end.x - this.portal.x) * 0.45, -reach, reach);
        return { x: this.portal.x + offset, y: this.portal.y - 16 };
    }

    // A point along a drone's wire: t = 0 inside the portal, 1 at the drone. The wire drops straight
    // down out of the portal, then curves over to the drone. From Papa's head, it rises up out of
    // the top of his head like a tendril, then arcs over to the drone.
    wirePoint(drone, t, end = this.wireEnd(drone)) {
        const start = this.wireStart(end);
        const control = this.wireFrom
            ? { x: start.x + (end.x - start.x) * 0.3, y: Math.min(start.y, end.y) - 45 }
            : { x: start.x, y: Math.max(start.y + 40, (start.y + end.y) / 2 + 26) };
        const u = 1 - t;
        return {
            x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
            y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
        };
    }

    drawWires(time) {
        const g = this.wires.clear();
        // Papa's wires are long and fade in over a short stretch, so they need finer segments
        const SEGMENTS = this.wireFrom ? 72 : 24;
        for (const drone of this.wired) {
            if (!drone.visible) continue;
            const end = this.wireEnd(drone);
            const alive = !this.dead.has(drone);
            const phase = drone.float_phase;

            // A gentle travelling wave, plus (while alive) a tiny electric quiver. Both are scaled by
            // sin(pi * t), which is 0 at the ends, so the ends stay put.
            const points = [];
            for (let i = 0; i <= SEGMENTS; i++) {
                const t = i / SEGMENTS;
                const p = this.wirePoint(drone, t, end);
                const next = this.wirePoint(drone, Math.min(1, t + 0.01), end);
                const prev = this.wirePoint(drone, Math.max(0, t - 0.01), end);
                const length = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
                const envelope = Math.sin(Math.PI * t);
                let offset = Math.sin(t * Math.PI * 3 - time / 260 + phase) * 2 * envelope;
                if (alive) offset += (Math.random() - 0.5) * 1.1 * envelope;
                points.push({
                    x: p.x - ((next.y - prev.y) / length) * offset,
                    y: p.y + ((next.x - prev.x) / length) * offset,
                });
            }
            const color = alive ? WIRE_COLOR : DEAD_WIRE_COLOR;
            if (!this.wireFrom) {
                g.lineStyle(WIRE_WIDTH, color, alive ? 0.8 + Math.random() * 0.2 : 0.8);
                g.strokePoints(points);
                continue;
            }
            // From Papa's head: thin and faint at his end, fading in over the first stretch, so the
            // wire seems to grow out of the glowing node instead of stopping dead on his dome
            // (fades by distance along the wire, so long and short wires fade the same)
            let along = 0;
            for (let i = 0; i < SEGMENTS; i++) {
                const a = points[i];
                const b = points[i + 1];
                const length = Math.hypot(b.x - a.x, b.y - a.y);
                const fade = smoothstep(0, NODE_FADE, along + length / 2);
                along += length;
                g.lineStyle(WIRE_WIDTH * (0.4 + 0.6 * fade), color, 0.9 * fade);
                g.lineBetween(a.x, a.y, b.x, b.y);
            }
        }
        if (this.glow) this.drawNode(time);
    }

    // The glowing node on Papa's head, and signals pulsing out along the live wires to the drones
    drawNode(time) {
        const g = this.glow.clear();
        const node = this.wireFrom({ x: 0, y: 0 });
        const pulse = 0.8 + 0.2 * Math.sin(time / 300);
        // Soft glow in the wires' colour: stacked circles, faint and wide to small and strong
        for (let r = 13; r >= 3; r -= 2) {
            g.fillStyle(NODE_COLOR, 0.1 * pulse);
            g.fillCircle(node.x, node.y, r * (0.92 + 0.08 * pulse));
        }

        // One signal per live wire, running from Papa to the drone every couple of seconds
        for (const drone of this.wired) {
            if (!drone.visible || this.dead.has(drone)) continue;
            const t = ((time / SIGNAL_PERIOD + drone.float_phase / (Math.PI * 2)) % 1 + 1) % 1;
            if (t < 0.08) continue;   // still inside the node's glow
            const p = this.wirePoint(drone, t);
            const fadeOut = Math.min(1, (1 - t) * 6);   // dims as it reaches the drone
            g.fillStyle(NODE_COLOR, 0.35 * fadeOut);
            g.fillCircle(p.x, p.y, 4);
            g.fillStyle(0xffe2c4, 0.6 * fadeOut);
            g.fillCircle(p.x, p.y, 1.6);
        }
    }

    setDepth(depth) {
        this.wires.setDepth(depth);
        this.glow?.setDepth(depth + 0.1);
        return this;
    }
}

function wait(scene, ms) {
    return new Promise((resolve) => scene.time.delayedCall(ms, resolve));
}

function tween(scene, config) {
    return new Promise((resolve) => scene.tweens.add({ ...config, onComplete: resolve }));
}