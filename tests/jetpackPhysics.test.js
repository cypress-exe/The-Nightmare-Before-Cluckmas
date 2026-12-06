import { test } from "node:test";
import assert from "node:assert/strict";
import { SolidGrid } from "../src/systems/SolidGrid.js";
import { JETPACK_TUNING, makeBody, stepBody, isFatalLanding } from "../src/systems/jetpackPhysics.js";

const CELL = 2;
const DT = 1 / 120;

// A world `width` x `height` units, solid wherever isSolid(x, y) says (checked at each cell's centre)
function world(width, height, isSolid) {
    const cols = width / CELL;
    const rows = height / CELL;
    const cells = new Uint8Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            cells[cy * cols + cx] = isSolid((cx + 0.5) * CELL, (cy + 0.5) * CELL) ? 1 : 0;
        }
    }
    return new SolidGrid(cells, cols, rows, CELL);
}

const NO_INPUT = { move: 0, jump: false, thrust: false };

// Runs until the body lands (or gives up after 5 seconds); returns the impact speed
function fallUntilLanded(body, grid, inputAt) {
    for (let i = 0; i < 600; i++) {
        const result = stepBody(body, inputAt(body), grid, DT);
        if (result.landed) return result.impactSpeed;
    }
    throw new Error("never landed");
}

// A tall shaft: floor at y = 400
const SHAFT = world(200, 440, (x, y) => y > 400);

test("a free fall of 315 units is fatal", () => {
    const body = makeBody({ x: 100, y: 85, halfWidth: 15, height: 84, maxFuel: 1 });
    const impact = fallUntilLanded(body, SHAFT, () => NO_INPUT);
    assert.ok(isFatalLanding(impact), `impact ${impact} should be fatal`);
    assert.equal(body.y, 400);
    assert.equal(body.onGround, true);
});

test("holding the jetpack from 150 units above the floor survives the same fall", () => {
    const body = makeBody({ x: 100, y: 85, halfWidth: 15, height: 84, maxFuel: 1 });
    const impact = fallUntilLanded(body, SHAFT, (b) => ({ ...NO_INPUT, thrust: b.y >= 250 }));
    assert.ok(!isFatalLanding(impact), `impact ${impact} should be survivable`);
});

test("holding the jetpack the whole way down a 315 drop also survives (lots of leeway)", () => {
    const body = makeBody({ x: 100, y: 85, halfWidth: 15, height: 84, maxFuel: 1 });
    const impact = fallUntilLanded(body, SHAFT, () => ({ ...NO_INPUT, thrust: true }));
    assert.ok(!isFatalLanding(impact), `impact ${impact} should be survivable`);
});

test("fuel drains while thrusting in the air and refills on the ground", () => {
    const body = makeBody({ x: 100, y: 85, halfWidth: 15, height: 84, maxFuel: 1 });
    for (let i = 0; i < 30; i++) stepBody(body, { ...NO_INPUT, thrust: true }, SHAFT, DT);
    assert.ok(body.fuel < 1 && body.fuel > 0.5, `fuel ${body.fuel}`);
    fallUntilLanded(body, SHAFT, () => NO_INPUT);
    for (let i = 0; i < 120; i++) stepBody(body, NO_INPUT, SHAFT, DT);
    assert.equal(body.fuel, 1);
});

test("walking steps up a small bump but a tall wall blocks", () => {
    // Floor at 200; a 6-unit step from x = 100; a wall from x = 160
    const grid = world(240, 240, (x, y) => y > 200 || (x > 100 && y > 194) || x > 160);
    const body = makeBody({ x: 60, y: 200, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    for (let i = 0; i < 240; i++) stepBody(body, { ...NO_INPUT, move: 1 }, grid, DT);
    assert.equal(body.y, 194, "stood on top of the step");
    assert.ok(body.x <= 160 - 15 + 0.01 && body.x > 140, `stopped at the wall, x = ${body.x}`);
});

test("walking off a ledge starts a fall", () => {
    const grid = world(240, 400, (x, y) => (x < 100 && y > 200) || y > 380);
    const body = makeBody({ x: 60, y: 200, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    for (let i = 0; i < 120; i++) stepBody(body, { ...NO_INPUT, move: 1 }, grid, DT);
    assert.ok(body.y > 200, "fell past the ledge");
});

test("with low fuel, a jetpack hop off the ground stays low", () => {
    const grid = world(200, 400, (x, y) => y > 380);
    const body = makeBody({ x: 100, y: 380, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    let highest = 380;
    for (let i = 0; i < 240; i++) {
        stepBody(body, { ...NO_INPUT, thrust: true }, grid, DT);
        highest = Math.min(highest, body.y);
    }
    const rise = 380 - highest;
    assert.ok(rise > 30 && rise < 110, `hop height ${rise}`);
});

test("a jump goes up and comes back down onto the floor, unhurt", () => {
    const grid = world(200, 400, (x, y) => y > 380);
    const body = makeBody({ x: 100, y: 380, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    stepBody(body, { ...NO_INPUT, jump: true }, grid, DT);
    assert.equal(body.onGround, false);
    const impact = fallUntilLanded(body, grid, () => NO_INPUT);
    assert.ok(!isFatalLanding(impact));
    assert.equal(body.y, 380);
});

test("the head stops at a ceiling", () => {
    // Ceiling ends at y = 260; floor at 380
    const grid = world(200, 400, (x, y) => y > 380 || y < 260);
    const body = makeBody({ x: 100, y: 380, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    stepBody(body, { ...NO_INPUT, jump: true }, grid, DT);
    let highest = 380;
    for (let i = 0; i < 60; i++) {
        stepBody(body, NO_INPUT, grid, DT);
        highest = Math.min(highest, body.y);
    }
    // A free jump would lift the head to about 296 - 63 = 233; the ceiling holds it at 260
    assert.ok(highest >= 260 + 84 - 0.01, `head went up to ${highest - 84}`);
    assert.ok(highest < 380 - 20, "it did jump");
    assert.ok(JETPACK_TUNING.jumpSpeed > 0);
});
