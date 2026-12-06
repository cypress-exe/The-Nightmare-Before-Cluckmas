// Ladders for the platformer: climbing up and down, getting on and off. No Phaser in here, so it
// can be unit-tested; PlatformerController calls stepClimb before the normal movement each frame.
//
//   const ladder = { x, halfWidth, top, bottom, exitLeft, exitRight };
//     x / halfWidth   where the rungs are
//     top             the floor at the top (the ladder comes up through a hole in it)
//     bottom          the floor at the foot
//     exitLeft/Right  where he steps off at the top: onto real floor beside the hole
//   const { climbing, handled } = stepClimb(body, { move, climb, jump, thrust }, ladders, grid, dt);
//   if (!handled) stepBody(...)     // not on a ladder: walk, jump and fly as usual
//
// climb: -1 = up (W / ↑), 1 = down (S / ↓), 0 = neither.
export const CLIMB_SPEED = 110;
const STEP_OFF = 14;        // how far from the hole he can be, at the top, and still climb down

// The ladder he's standing at: at its foot, or beside the hole at its top. Null if none.
export function ladderInReach(body, ladders) {
    if (!body.onGround) return null;
    for (const ladder of ladders) {
        const atFoot = Math.abs(body.x - ladder.x) <= ladder.halfWidth + body.halfWidth * 0.5
            && Math.abs(body.y - ladder.bottom) < 8;
        const besideTop = Math.abs(body.y - ladder.top) < 8
            && Math.abs(body.x - ladder.x) <= Math.max(ladder.x - ladder.exitLeft, ladder.exitRight - ladder.x) + STEP_OFF;
        if (atFoot || besideTop) return ladder;
    }
    return null;
}

// Returns { climbing, handled }. handled: this frame's movement is done (don't run stepBody).
export function stepClimb(body, input, ladders, grid, dt, speed = CLIMB_SPEED) {
    if (!body.climbing) {
        const ladder = input.climb ? ladderInReach(body, ladders) : null;
        if (!ladder) return { climbing: false, handled: false };
        const atTop = Math.abs(body.y - ladder.top) < 8;
        // Up from the foot, or down from the top; the other way does nothing (he's already there)
        if ((atTop && input.climb < 0) || (!atTop && input.climb > 0)) return { climbing: false, handled: false };
        body.climbing = ladder;
        body.onGround = false;
        body.vx = 0;
        body.vy = 0;
        body.x = ladder.x;
        if (atTop) body.y = ladder.top + 1;
    }

    const ladder = body.climbing;
    // Jumping or firing the jetpack lets go of the ladder
    if (input.jump || input.thrust) {
        body.climbing = null;
        body.onGround = false;
        body.vy = 0;
        return { climbing: false, handled: false };
    }

    body.x = ladder.x;
    body.vy = 0;
    body.y += (input.climb || 0) * speed * dt;
    if (body.y <= ladder.top) {
        // Off at the top, onto the floor beside the hole (the side he's pushing towards, else left)
        body.climbing = null;
        body.y = ladder.top;
        body.x = input.move > 0 ? ladder.exitRight : ladder.exitLeft;
        body.onGround = grid.surfaceBelow(body.x, body.y - 4, body.y + 4) !== null;
        return { climbing: false, handled: true };
    }
    if (body.y >= ladder.bottom) {
        body.climbing = null;
        body.y = ladder.bottom;
        body.onGround = true;
        return { climbing: false, handled: true };
    }
    return { climbing: true, handled: true };
}
