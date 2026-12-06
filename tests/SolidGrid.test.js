import { test } from "node:test";
import assert from "node:assert/strict";
import { SolidGrid } from "../src/systems/SolidGrid.js";
import { visibilityPolygon } from "../src/systems/visibility.js";

// Builds a grid from rows of text: "#" solid, "." open. Each cell is `size` world units.
function gridFrom(rows, size = 10) {
    const cols = rows[0].length;
    const cells = new Uint8Array(cols * rows.length);
    rows.forEach((row, y) => [...row].forEach((ch, x) => { cells[y * cols + x] = ch === "#" ? 1 : 0; }));
    return new SolidGrid(cells, cols, rows.length, size);
}

// 10x10 cells of 10 units: a floor on the bottom row, a wall at column 6 from row 3 down
const ROOM = gridFrom([
    "..........",
    "..........",
    "..........",
    "......#...",
    "......#...",
    "......#...",
    "......#...",
    "......#...",
    "......#...",
    "##########",
]);

test("isSolid reads cells in world units, and outside the grid counts as solid", () => {
    assert.equal(ROOM.isSolid(5, 5), false);
    assert.equal(ROOM.isSolid(65, 45), true);     // the wall
    assert.equal(ROOM.isSolid(15, 95), true);     // the floor
    assert.equal(ROOM.isSolid(-1, 5), true);
    assert.equal(ROOM.isSolid(5, 1000), true);
    assert.equal(ROOM.width, 100);
    assert.equal(ROOM.height, 100);
});

test("surfaceBelow finds the top of the first solid cell", () => {
    assert.equal(ROOM.surfaceBelow(15, 0, 100), 90);
    assert.equal(ROOM.surfaceBelow(65, 0, 100), 30);   // top of the wall
    assert.equal(ROOM.surfaceBelow(15, 0, 50), null);  // nothing within range
    assert.equal(ROOM.surfaceBelow(15, 92, 100), 92);  // already inside: the start counts
});

test("ceilingAbove finds the bottom of the first solid cell going up", () => {
    const g = gridFrom(["#####", ".....", ".....", "....."]);
    assert.equal(g.ceilingAbove(15, 35, 0), 10);
    assert.equal(g.ceilingAbove(15, 35, 20), null);
});

test("raycast stops at the first solid cell", () => {
    // From (15, 45) heading right: the wall starts at x = 60
    assert.ok(Math.abs(ROOM.raycast(15, 45, 1, 0, 200) - 45) < 1e-6);
    // Straight up there is nothing for 45 units, then the edge of the grid
    assert.ok(Math.abs(ROOM.raycast(15, 45, 0, -1, 30) - 30) < 1e-6);
    // Diagonally down-left it hits the floor at y = 90
    const d = ROOM.raycast(45, 45, -Math.SQRT1_2, Math.SQRT1_2, 500);
    assert.ok(Math.abs(d - 45 * Math.SQRT2) < 1e-6);
});

test("visibilityPolygon is a full circle in open space", () => {
    const open = gridFrom(Array(20).fill(".".repeat(20)));
    const poly = visibilityPolygon(open, 100, 100, 50, { rays: 8 });
    assert.equal(poly.length, 8);
    for (const p of poly) {
        assert.ok(Math.abs(p.d - 50) < 1e-6);
        assert.ok(Math.abs(Math.hypot(p.x - 100, p.y - 100) - 50) < 1e-6);
    }
});

test("visibilityPolygon is cut short by walls, plus a little bleed into them", () => {
    const poly = visibilityPolygon(ROOM, 15, 45, 200, { rays: 4, bleed: 3 });
    // rays go right, down, left, up (angle 0 first)
    assert.ok(Math.abs(poly[0].d - 48) < 1e-6);     // wall at 45 + bleed 3
    assert.ok(Math.abs(poly[1].d - 48) < 1e-6);     // floor at 45 + bleed 3
    assert.ok(Math.abs(poly[2].d - 18) < 1e-6);     // grid edge at 15 + 3
});
