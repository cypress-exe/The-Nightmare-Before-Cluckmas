// Dad's movement on foot and with the jetpack: walking on bumpy ground, jumping, falling, and
// landing. No Phaser in here, so it can be unit-tested; PlatformerController drives it each frame.
//
//   const body = makeBody({ x, y, halfWidth: 16, height: 84, maxFuel: 1 });
//   const { landed, impactSpeed, thrusting } = stepBody(body, { move: -1, jump: false, thrust: true }, grid, dt);
//   if (landed && isFatalLanding(impactSpeed)) ...   // splat
//
// (x, y) is the feet (bottom-centre), in world units with y pointing down. Speeds are units/second.
//
// The jetpack, while it has fuel:
//   - falling: it brakes hard down to a slow, safe descent (it can't lift him back up mid-fall),
//     so firing it any time before he hits the ground saves him
//   - on the ground or still rising: it lifts him, but burns fuel faster, so with low fuel it's
//     only a short hop
// Fuel refills while he stands on the ground.
//
// The numbers came from simulating the two falls in Jellyfish Central (about 315 and 490 units):
// failing should take not firing at all, or firing at the very last moment.
export const JETPACK_TUNING = {
    gravity: 1400,
    maxFallSpeed: 1600,
    walkSpeed: 150,
    jumpSpeed: 420,         // about 63 units high
    brakeAccel: 4400,       // upward push while braking a fall
    safeDescent: 260,       // braking slows a fall to this
    liftAccel: 3000,        // upward push on the ground or while rising
    maxRise: 160,           // fastest upward speed from the jetpack
    liftDrain: 2.5,         // lifting burns fuel this many times faster than braking
    refillTime: 0.8,        // seconds on the ground to refill an empty tank
    lethalSpeed: 600,       // landing faster than this is a stupid death
    stepUp: 10,             // bumps this high are walked over
    stepDown: 10,           // dips this deep are walked down into without falling
};

export function makeBody({ x, y, halfWidth, height, maxFuel }) {
    return { x, y, vx: 0, vy: 0, halfWidth, height, onGround: false, fuel: maxFuel, maxFuel };
}

export function isFatalLanding(speed, tuning = JETPACK_TUNING) {
    return speed > tuning.lethalSpeed;
}

// Columns the feet rest on: a little in from each side, and the middle
function footColumns(body, x = body.x) {
    const inset = body.halfWidth * 0.6;
    return [x - inset, x, x + inset];
}

// The highest ground (smallest y) under any foot column between fromY and toY, or null
function groundUnder(grid, columns, fromY, toY) {
    let best = null;
    for (const cx of columns) {
        const surface = grid.surfaceBelow(cx, fromY, toY);
        if (surface !== null && (best === null || surface < best)) best = surface;
    }
    return best;
}

// Is anything solid in the column at x, between top and bottom (y values, top < bottom)?
function blocked(grid, x, top, bottom) {
    return grid.ceilingAbove(x, bottom, top) !== null;
}

// input: { move: -1 | 0 | 1, jump: bool, thrust: bool }
// Returns { landed, impactSpeed, thrusting }.
export function stepBody(body, input, grid, dt, tuning = JETPACK_TUNING) {
    const result = { landed: false, impactSpeed: 0, thrusting: false };

    // --- Sideways: walk (also steers in the air), stopped by walls -------------------------------
    body.vx = (input.move || 0) * tuning.walkSpeed;
    if (body.vx !== 0) {
        const newX = body.x + body.vx * dt;
        const edge = newX + Math.sign(body.vx) * body.halfWidth;
        // On the ground, low bumps get stepped over; in the air, anything at body height blocks
        const lowest = body.onGround ? body.y - tuning.stepUp - 0.01 : body.y - 1;
        if (!blocked(grid, edge, body.y - body.height, lowest)) body.x = newX;
    }

    // --- Jetpack and jumping ---------------------------------------------------------------------
    const hasFuel = body.fuel > 0;
    if (input.jump && body.onGround) {
        body.vy = -tuning.jumpSpeed;
        body.onGround = false;
    }
    if (input.thrust && hasFuel) {
        if (body.onGround || body.vy < 0) {
            // Lift: a short hop, or extends a jump
            body.onGround = false;
            body.vy = Math.max(-tuning.maxRise, body.vy + (tuning.gravity - tuning.liftAccel) * dt);
            body.fuel = Math.max(0, body.fuel - dt * tuning.liftDrain);
            result.thrusting = true;
        } else if (body.vy > 0) {
            // Brake a fall down to a safe descent
            body.vy = body.vy > tuning.safeDescent
                ? Math.max(tuning.safeDescent, body.vy + (tuning.gravity - tuning.brakeAccel) * dt)
                : Math.min(tuning.safeDescent, body.vy + tuning.gravity * dt);
            body.fuel = Math.max(0, body.fuel - dt);
            result.thrusting = true;
        }
    }

    // --- Up and down -----------------------------------------------------------------------------
    if (body.onGround) {
        // Follow the floor's bumps and dips; walking off an edge starts a fall
        const ground = groundUnder(grid, footColumns(body), body.y - tuning.stepUp, body.y + tuning.stepDown);
        if (ground === null) {
            body.onGround = false;
            body.vy = 0;
        } else {
            body.y = ground;
            body.vy = 0;
            body.fuel = Math.min(body.maxFuel, body.fuel + (body.maxFuel / tuning.refillTime) * dt);
        }
        if (body.onGround) return result;
    }

    if (!result.thrusting) body.vy += tuning.gravity * dt;
    body.vy = Math.min(body.vy, tuning.maxFallSpeed);
    const newY = body.y + body.vy * dt;

    if (body.vy > 0) {
        const ground = groundUnder(grid, footColumns(body), body.y, newY);
        if (ground !== null) {
            result.landed = true;
            result.impactSpeed = body.vy;
            body.y = ground;
            body.vy = 0;
            body.onGround = true;
            return result;
        }
    } else if (body.vy < 0) {
        let ceiling = null;
        for (const cx of footColumns(body)) {
            const c = grid.ceilingAbove(cx, body.y - body.height, newY - body.height);
            if (c !== null && (ceiling === null || c > ceiling)) ceiling = c;
        }
        if (ceiling !== null) {
            body.y = ceiling + body.height;
            body.vy = 0;
            return result;
        }
    }
    body.y = newY;
    return result;
}
