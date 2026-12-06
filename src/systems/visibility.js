// What a light at (x, y) can reach: rays fanned out all the way round, each stopped by the first
// wall it hits. Joining the ray ends makes the lit area, so walls cast shadows and corners stay
// dark. No Phaser in here, so it can be unit-tested.
//
//   const points = visibilityPolygon(grid, dad.x, dad.y - 40, 320, { rays: 360, bleed: 6 });
//   // -> [{ x, y, d }, ...] one per ray, going round clockwise (on screen) from straight right.
//   //    d is how far that ray reached.
//
// bleed lets each ray go a little way into the wall it hits, so the wall's edge is lit too.
export function visibilityPolygon(grid, x, y, radius, { rays = 360, bleed = 0 } = {}) {
    const points = new Array(rays);
    for (let i = 0; i < rays; i++) {
        const angle = (i / rays) * Math.PI * 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const hit = grid.raycast(x, y, dx, dy, radius);
        const d = hit < radius ? Math.min(hit + bleed, radius) : radius;
        points[i] = { x: x + dx * d, y: y + dy * d, d };
    }
    return points;
}
