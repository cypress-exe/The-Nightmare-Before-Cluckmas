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
//   - with tuning.airLift (the full tank he finds in Scene 7), braking a fall carries on into
//     lifting him again, so he can really fly
// Fuel refills while he stands on the ground.
//
// The numbers came from simulating the two falls in Jellyfish Central (about 315 and 470 units)
// with its 1.6s of fuel: firing any time from the moment he goes over the edge until about a
// tenth of a second before he lands saves him. Failing takes not firing at all.
export const JETPACK_TUNING = {
    gravity: 1400,
    maxFallSpeed: 1600,
    walkSpeed: 150,
    jumpSpeed: 420,         // about 63 units high
    brakeAccel: 4400,       // upward push while braking a fall
    safeDescent: 260,       // braking slows a fall to this
    liftAccel: 3000,        // upward push on the ground or while rising
    maxRise: 160,           // fastest upward speed from the jetpack
    liftDrain: 4,           // lifting burns fuel this many times faster than braking
    refillTime: 0.8,        // seconds on the ground to refill an empty tank
    lethalSpeed: 600,       // landing faster than this is a stupid death
    stepUp: 10,             // bumps this high are walked over
    stepDown: 10,           // dips this deep are walked down into without falling
    airLift: false,         // can the jetpack lift him back up mid-fall (see the top)
};

export function makeBody({ x, y, halfWidth, height, maxFuel }) {
    return { x, y, vx: 0, vy: 0, halfWidth, height, onGround: false, fuel: maxFuel, maxFuel, thrustReleased: true };
}

export function isFatalLanding(speed, tuning = JETPACK_TUNING) {
    return speed > tuning.lethalSpeed;
}

// Columns for bumping his head: a little in from each side, and the middle
function headColumns(body, x = body.x) {
    const inset = body.halfWidth * 0.6;
    return [x - inset, x, x + inset];
}

// Is the surface at (x, y) too steep to stand on? Compares the ground a few units to each side.
const STEEP_PROBE = 5;
function isSteep(grid, x, y) {
    const range = STEEP_PROBE * 3;
    const left = grid.surfaceBelow(x - STEEP_PROBE, y - range, y + range) ?? y + range;
    const right = grid.surfaceBelow(x + STEEP_PROBE, y - range, y + range) ?? y + range;
    return Math.abs(left - right) > STEEP_PROBE * 2 * 1.2;   // steeper than about 50 degrees
}

// Ground he can stand on under his middle, between fromY and toY. A steep wall face isn't ground:
// he slides off it, sideways towards the lower side, until he's clear of it or reaches flat ground.
// Returns { ground: y or null, x: where he ends up }.
function groundUnder(grid, x, fromY, toY) {
    let surface = grid.surfaceBelow(x, fromY, toY);
    for (let i = 0; i < 40 && surface !== null && isSteep(grid, x, surface); i++) {
        const left = grid.surfaceBelow(x - STEEP_PROBE, surface - 15, surface + 15) ?? Infinity;
        const right = grid.surfaceBelow(x + STEEP_PROBE, surface - 15, surface + 15) ?? Infinity;
        x += left > right ? -1 : 1;
        surface = grid.surfaceBelow(x, fromY, toY);
    }
    return { ground: surface, x };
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
        // On the ground, bumps and slopes (up to 45 degrees, measured out at the body's edge) get
        // walked over; in the air, anything at body height blocks
        const lowest = body.onGround ? body.y - tuning.stepUp - body.halfWidth - 0.01 : body.y - 1;
        if (!blocked(grid, edge, body.y - body.height, lowest)) body.x = newX;
    }

    // --- Jetpack and jumping ---------------------------------------------------------------------
    const hasFuel = body.fuel > 0;
    if (input.jump && body.onGround) {
        body.vy = -tuning.jumpSpeed;
        body.onGround = false;
    }
    // Landing with the jetpack held (as you do, to brake a fall) mustn't bounce him straight back
    // up: it only lifts off the ground again once the key has been let go and pressed again
    if (!input.thrust) body.thrustReleased = true;
    const canLift = !body.onGround || body.thrustReleased;
    if (input.thrust && hasFuel && canLift) {
        if (body.onGround || body.vy < 0) {
            // Lift: a short hop, or extends a jump
            body.onGround = false;
            body.vy = Math.max(-tuning.maxRise, body.vy + (tuning.gravity - tuning.liftAccel) * dt);
            body.fuel = Math.max(0, body.fuel - dt * tuning.liftDrain);
            result.thrusting = true;
        } else if (body.vy > 0 && tuning.airLift) {
            // Brake the fall, and keep going into a climb (costs like lifting once he's slowed)
            const braking = body.vy > tuning.safeDescent;
            body.vy = Math.max(-tuning.maxRise, body.vy + (tuning.gravity - tuning.brakeAccel) * dt);
            body.fuel = Math.max(0, body.fuel - dt * (braking ? 1 : tuning.liftDrain));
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
        // Follow the floor's bumps and dips; walking off an edge (or onto something too steep) starts a fall
        const { ground, x } = groundUnder(grid, body.x, body.y - tuning.stepUp, body.y + tuning.stepDown);
        if (ground === null || x !== body.x) {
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
        const { ground, x } = groundUnder(grid, body.x, body.y, newY);
        body.x = x;
        if (ground !== null) {
            result.landed = true;
            result.impactSpeed = body.vy;
            body.thrustReleased = !input.thrust;
            body.y = ground;
            body.vy = 0;
            body.onGround = true;
            return result;
        }
    } else if (body.vy < 0) {
        let ceiling = null;
        for (const cx of headColumns(body)) {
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
