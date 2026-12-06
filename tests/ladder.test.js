import { test } from "node:test";
import assert from "node:assert/strict";
import { SolidGrid } from "../src/systems/SolidGrid.js";
import { makeBody } from "../src/systems/jetpackPhysics.js";
import { ladderInReach, stepClimb } from "../src/systems/ladder.js";

const DT = 1 / 120;
const CELL = 2;

// A room floor at y 100 with a hole in it (x 80..120), over a bottom floor at y 300
function world() {
    const cols = 100, rows = 160;
    const cells = new Uint8Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            const x = cx * CELL, y = cy * CELL;
            const roomFloor = y >= 100 && y < 110 && (x < 80 || x >= 120);
            const bottom = y >= 300;
            cells[cy * cols + cx] = roomFloor || bottom ? 1 : 0;
        }
    }
    return new SolidGrid(cells, cols, rows, CELL);
}
const LADDER = { x: 100, halfWidth: 12, top: 100, bottom: 300, exitLeft: 70, exitRight: 130 };
const NONE = { move: 0, climb: 0, jump: false, thrust: false };

function standingAt(x, y) {
    const body = makeBody({ x, y, halfWidth: 15, height: 84, maxFuel: 1 });
    body.onGround = true;
    return body;
}

test("a ladder is in reach from its foot and from beside the hole at its top, but not from far away", () => {
    assert.equal(ladderInReach(standingAt(104, 300), [LADDER]), LADDER);
    assert.equal(ladderInReach(standingAt(70, 100), [LADDER]), LADDER);
    assert.equal(ladderInReach(standingAt(20, 300), [LADDER]), null);
    assert.equal(ladderInReach(standingAt(100, 200), [LADDER]), null, "mid-air near it isn't standing at it");
});

test("climbing up from the foot ends standing on the room floor beside the hole", () => {
    const grid = world();
    const body = standingAt(104, 300);
    let steps = 0;
    while (steps++ < 2000) {
        const r = stepClimb(body, { ...NONE, climb: -1 }, [LADDER], grid, DT);
        if (!r.climbing && steps > 1) break;
    }
    assert.equal(body.y, 100);
    assert.equal(body.x, LADDER.exitLeft);
    assert.ok(body.onGround);
    assert.equal(grid.surfaceBelow(body.x, body.y - 2, body.y + 4), 100, "he's on real floor, not over the hole");
});

test("climbing down from beside the hole reaches the bottom floor", () => {
    const grid = world();
    const body = standingAt(70, 100);
    let steps = 0;
    while (steps++ < 2000) {
        const r = stepClimb(body, { ...NONE, climb: 1 }, [LADDER], grid, DT);
        if (!r.climbing && steps > 1) break;
    }
    assert.equal(body.y, 300);
    assert.equal(body.x, LADDER.x);
    assert.ok(body.onGround);
});

test("on the ladder with no keys he stays put; jumping lets go", () => {
    const grid = world();
    const body = standingAt(104, 300);
    for (let i = 0; i < 60; i++) stepClimb(body, { ...NONE, climb: -1 }, [LADDER], grid, DT);
    const y = body.y;
    stepClimb(body, NONE, [LADDER], grid, DT);
    assert.equal(body.y, y);
    assert.ok(body.climbing);
    const r = stepClimb(body, { ...NONE, jump: true }, [LADDER], grid, DT);
    assert.ok(!r.climbing && !body.climbing && !body.onGround);
});

test("pressing up away from any ladder does nothing (so it can still be a jump)", () => {
    const grid = world();
    const body = standingAt(30, 300);
    const r = stepClimb(body, { ...NONE, climb: -1 }, [LADDER], grid, DT);
    assert.ok(!r.climbing && !r.handled);
});
