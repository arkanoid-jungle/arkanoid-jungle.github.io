// Campaign AI planning. It reads only what a player can see and drives the paddle through normal key input.
import { bendTrajectory } from './campaign-specials.js';
import { moveBall, bounceOffBrick, launchBall } from './ball-physics.js';
import { campaignBounds } from './campaign-geometry.js';

const CELL = 64;
const AIMS = [0, -0.15, 0.15, -0.3, 0.3, -0.45, 0.45, -0.6, 0.6, -0.75, 0.75];
// Below this many live bricks, misses are ranked by how close the return passes to one.
const ENDGAME = 60;

// Live bricks bucketed by area. Mist panes count: players see their dashed outline before the reveal.
export function brickIndex(board) {
    const cells = new Map();
    const live = [];
    let durability = 0;
    const columns = board.bricks;
    let order = 0;
    for (let c = 0; c < columns.length; c++) {
        for (let r = 0; r < columns[c].length; r++, order++) {
            const brick = columns[c][r];
            if (brick.destroyed) continue;
            const entry = { brick, order };
            if (brick.type !== 'gate') live.push(brick);
            durability += brick.currentDurability;
            for (let gx = Math.floor(brick.x / CELL); gx <= Math.floor((brick.x + brick.width) / CELL); gx++) {
                for (let gy = Math.floor(brick.y / CELL); gy <= Math.floor((brick.y + brick.height) / CELL); gy++) {
                    const key = gx * 4096 + gy;
                    const list = cells.get(key);
                    if (list) list.push(entry); else cells.set(key, [entry]);
                }
            }
        }
    }
    cells.live = live;
    cells.version = live.length + ':' + durability;
    return cells;
}

// Replay Game.updateBall on a copy: field bend, walls, then the first brick in column-row order.
// Stops when the ball reaches the paddle line, or when stopAtBreak and a brick breaks.
// With targets, also report the closest the ball passes to any of them. With trace, record each position.
export function simulate(start, { canvas, field, paddleY, index, maxSteps = 900, stopAtBreak = false, targets = null, trace = null }) {
    const ball = { x: start.x, y: start.y, dx: start.dx, dy: start.dy, radius: start.radius, powerShot: !!start.powerShot };
    const bounds = campaignBounds(canvas); // the same ceiling and walls as Game.updateBall
    const damage = new Map();
    let gatesOpen = false;
    let breaks = 0;
    let closest = Infinity;
    for (let step = 1; step <= maxSteps; step++) {
        bendTrajectory(ball, field);
        moveBall(ball, bounds);
        trace?.push(ball.x, ball.y);
        if (ball.dy > 0 && ball.y + ball.radius > paddleY) {
            return { x: ball.x, y: ball.y, steps: step, dx: ball.dx, dy: ball.dy, breaks, landed: true, closest };
        }
        if (targets) {
            for (const b of targets) {
                if ((damage.get(b) ?? 1) <= 0) continue;
                const gap = Math.hypot(Math.max(b.x - ball.x, 0, ball.x - b.x - b.width),
                    Math.max(b.y - ball.y, 0, ball.y - b.y - b.height));
                if (gap < closest) closest = gap;
            }
        }
        const hit = firstHit(ball, index, damage, gatesOpen);
        if (!hit) continue;
        if (hit.type === 'gate') { bounceOffBrick(ball, hit); continue; }
        let broken = false;
        if (ball.powerShot) {
            ball.powerShot = false;
            broken = true;
        } else {
            const left = damage.get(hit) ?? hit.currentDurability;
            const pierce = hit.glass && left === 1;
            if (pierce || bounceOffBrick(ball, hit)) {
                damage.set(hit, left - 1);
                broken = left - 1 <= 0;
            }
        }
        if (broken) {
            damage.set(hit, 0);
            breaks++;
            if (hit.type === 'switch') gatesOpen = true;
            if (stopAtBreak) return { x: ball.x, steps: step, breaks, landed: false, closest: 0 };
        }
    }
    return { x: ball.x, steps: maxSteps, breaks, landed: false, timeout: true, closest };
}

function firstHit(ball, index, damage, gatesOpen) {
    const r = ball.radius;
    let best = null;
    for (let gx = Math.floor((ball.x - r) / CELL); gx <= Math.floor((ball.x + r) / CELL); gx++) {
        for (let gy = Math.floor((ball.y - r) / CELL); gy <= Math.floor((ball.y + r) / CELL); gy++) {
            const list = index.get(gx * 4096 + gy);
            if (!list) continue;
            for (const entry of list) {
                const b = entry.brick;
                if (best && entry.order >= best.order) continue;
                if ((damage.get(b) ?? 1) <= 0 || (gatesOpen && b.type === 'gate')) continue;
                if (ball.x + r > b.x && ball.x - r < b.x + b.width && ball.y + r > b.y && ball.y - r < b.y + b.height) {
                    best = entry;
                }
            }
        }
    }
    return best?.brick ?? null;
}

// True when one more key press would push the paddle past a mode cap below the player's own limit.
const overCap = (paddle, speed, cap) => cap < paddle.keyboardMaxSpeed && speed + paddle.keyboardAcceleration > cap;

// Farthest distance the paddle can cover toward one side within the given ticks, following steer's key rule.
export function reach(paddle, ticks, direction, cap = Infinity) {
    let v = paddle.velocity * direction;
    let travelled = 0;
    for (let t = 0; t < ticks; t++) {
        v = overCap(paddle, v, cap) ? v * paddle.friction : Math.min(paddle.keyboardMaxSpeed, v + paddle.keyboardAcceleration);
        travelled += v;
    }
    return travelled;
}

// Choose this tick's key: accelerate toward the target, or release early enough to coast onto it.
// Releasing brakes harder than the opposite key, so a paddle moving the wrong way coasts first.
export function steer(paddle, targetCenter, cap = Infinity, tolerance = 2) {
    const error = targetCenter - (paddle.x + paddle.width / 2);
    const v = paddle.velocity;
    const coast = Math.abs(v) * paddle.friction / (1 - paddle.friction);
    if (v * error < 0 && Math.abs(v) * (1 - paddle.friction) > paddle.keyboardAcceleration) return 0;
    if (Math.abs(error) <= Math.max(tolerance, coast)) return 0;
    if (v * error >= 0 && overCap(paddle, Math.abs(v), cap)) return 0;
    return Math.sign(error);
}

// Path of a return struck at the crossing point. Game.updateBall reflects at the ball's post-move position,
// not at the paddle line, so the start Y matters for which brick the return reaches.
export function returnPath(landing, target, half, context, targets = null) {
    const out = { x: landing.x, y: landing.y, dx: 0, dy: 0, radius: landing.radius };
    launchBall(out, landing.speed, (landing.x - target) / half * Math.PI / 4);
    return simulate(out, { ...context, maxSteps: 600, stopAtBreak: true, targets });
}

// Pick the paddle centre for this tick. Safety first: a return the paddle can still reach beats any aim or gift.
// memo keeps the outgoing-path scores for one landing and board state, so aiming costs about one search per rally.
// options: aim (pick a return angle toward bricks), giftMargin (px of spare reach a gift detour must keep,
// Infinity disables detours), cap (AI top paddle speed, never above the player's).
export function planPaddle(game, memo = {}, { aim: aiming = true, giftMargin = 8, cap = Infinity } = {}) {
    const { paddle, canvas } = game;
    const board = game.levelManager;
    const index = brickIndex(board);
    const field = board.specials?.field;
    const context = { canvas, field, paddleY: paddle.y, index };
    const center = paddle.x + paddle.width / 2;
    const wall = canvas.width * 0.011;
    const clamp = x => Math.max(wall + paddle.width / 2, Math.min(canvas.width - wall - paddle.width / 2, x));

    let landing = null;
    for (const ball of game.balls) {
        if (!game.ballLaunched) break;
        const result = simulate(ball, context);
        if (result?.landed && (!landing || result.steps < landing.steps)) {
            landing = { ...result, ball, radius: ball.radius, speed: Math.hypot(result.dx, result.dy) };
        }
    }
    if (!landing) return { target: center, reason: game.ballLaunched ? 'unknown' : 'docked' };

    // Offsets the paddle can still reach, scored by how soon the return breaks a brick.
    const half = paddle.width / 2;
    const usable = landing.steps - 2;
    const key = [landing.x, landing.y, landing.speed, landing.radius, half, index.version].join('|');
    if (memo.key !== key) { memo.key = key; memo.paths = new Map(); memo.searches = (memo.searches ?? 0) + 1; }
    let best = null;
    for (const aim of aiming ? AIMS : [0]) {
        const target = clamp(landing.x - aim * half);
        // The ball centre must stay inside the paddle with a safety margin.
        if (Math.abs(landing.x - target) > half - 6) continue;
        const distance = target - center;
        if (Math.abs(distance) > 3 && reach(paddle, usable, Math.sign(distance), cap) < Math.abs(distance) + 4) continue;
        let next = memo.paths.get(target);
        if (!next) {
            next = returnPath(landing, target, half, context, index.live.length <= ENDGAME ? index.live : null);
            memo.paths.set(target, next);
        }
        const targets = index.live.length <= ENDGAME;
        const broke = next.breaks > 0 && !next.landed;
        const score = (broke ? next.steps : 2000 + (targets ? next.closest * 10 : 0)) + Math.abs(distance) * 0.15;
        if (!best || score < best.score) best = { target, aim, score, steps: next.steps, broke };
    }
    if (!best) return { target: clamp(landing.x), reason: 'chase', landing };

    // Detour for a gift only when the paddle can still get back to the return in time.
    for (const present of giftMargin < Infinity ? game.presentSystem?.activePresents ?? [] : []) {
        if (present.caught || present.destroyed || !(present.velocity > 0)) continue;
        const ticks = Math.ceil((paddle.y - present.y - present.height) / present.velocity);
        const giftCenter = clamp(present.x + present.width / 2);
        if (ticks < 1 || ticks >= landing.steps - 4) continue;
        const toGift = giftCenter - center;
        if (Math.abs(toGift) > 3 && reach(paddle, ticks - 1, Math.sign(toGift), cap) < Math.abs(toGift) + 4) continue;
        const back = best.target - giftCenter;
        const still = { velocity: 0, keyboardMaxSpeed: paddle.keyboardMaxSpeed,
            keyboardAcceleration: paddle.keyboardAcceleration, friction: paddle.friction };
        if (Math.abs(back) > 3 && reach(still, landing.steps - ticks - 4, 1, cap) < Math.abs(back) + giftMargin) continue;
        return { target: giftCenter, reason: 'gift', landing, aim: best };
    }
    return { target: best.target, reason: 'return', landing, aim: best };
}
