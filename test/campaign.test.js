import { expect, test } from 'bun:test';
import { createClock, STEP_MS } from '../js/simulation-clock.js';
import { brickLayout } from '../js/brick-layout.js';
import { moveBall, returnBall, setMovingSpeed } from '../js/ball-physics.js';
import { campaignBounds, CEILING } from '../js/campaign-geometry.js';
import levels from '../config/level-difficulty.json';
import defaults from '../config/energy-config.json';

for (const hz of [30, 60, 75, 120, 144, 165]) {
    test(hz + ' Hz advances 600 steps in ten seconds', () => {
        let steps = 0;
        const frame = createClock(() => steps++);
        for (let i = 0; i <= 10 * hz; i++) frame(i * 1000 / hz, true);
        expect(steps).toBe(600);
    });
}

test('a stall catches up at most five steps and pause discards elapsed time', () => {
    let steps = 0;
    const frame = createClock(() => steps++);
    frame(0, true);
    frame(1000, true);
    expect(steps).toBe(5);
    frame(1005, false);
    frame(60000, true);
    expect(steps).toBe(5);
    frame(60000 + STEP_MS, true);
    expect(steps).toBe(6);
});

test('level changes leave a docked ball still', () => {
    const ball = { dx: 0, dy: 0 };
    setMovingSpeed(ball, 7);
    expect(ball).toEqual({ dx: 0, dy: 0 });
});

test('all configured boards leave a return lane and preserve pace across the paddle', () => {
    const canvas = { width: 900, height: 900 };
    for (const level of Object.values(levels.levels)) {
        const { rows, brickOffsetTop, brickHeight, brickPadding } = brickLayout(canvas, level.brickSystem, defaults.brickSystem);
        expect(brickHeight).toBeGreaterThan(0);
        expect(brickOffsetTop + rows * brickHeight + (rows - 1) * brickPadding).toBeLessThanOrEqual(540.00001);
        const speed = level.gameBalance.ballSpeed;
        const ball = { dx: 0, dy: speed };
        for (let offset = -100; offset <= 100; offset++) {
            returnBall(ball, offset / 100);
            expect(ball.dy).toBeLessThan(0);
            expect(Math.hypot(ball.dx, ball.dy)).toBeCloseTo(speed, 9);
        }
    }
});

test('campaign ceiling is the header underside; the prototype keeps its own 3.3% line', () => {
    const canvas = { width: 900, height: 900 };
    const prototype = { x: 450, y: 38, radius: 9.9, dx: 0, dy: -12 };
    moveBall(prototype, canvas);
    expect(prototype.y).toBeCloseTo(29.7 + 9.9, 9);
    expect(prototype.dy).toBe(12);

    const bounds = campaignBounds(canvas);
    expect(bounds.top).toBeCloseTo(90, 9);
    expect(CEILING * canvas.height).toBeCloseTo(90, 9);
    for (const [x, y, dx, dy] of [[450, 108, 0, -12], [450, 101, 5, -3], [20, 102, -8, -8], [880, 102, 8, -8]]) {
        const ball = { x, y, radius: 9.9, dx, dy };
        const speed = Math.hypot(dx, dy);
        moveBall(ball, bounds);
        expect(ball.y - ball.radius).toBeGreaterThanOrEqual(90 - 1e-9);
        expect(ball.dy).toBeGreaterThan(0);
        expect(Math.hypot(ball.dx, ball.dy)).toBeCloseTo(speed, 9);
    }
    // Moving away while still touching: clamp, keep the direction.
    const away = { x: 450, y: 95, radius: 9.9, dx: 1, dy: 2 };
    moveBall(away, bounds);
    expect(away).toEqual({ x: 451, y: 99.9, radius: 9.9, dx: 1, dy: 2 });
});

test('every configured board leaves a full ball passage under the header', () => {
    const canvas = { width: 900, height: 900 };
    for (const level of Object.values(levels.levels)) {
        const { brickOffsetTop } = brickLayout(canvas, level.brickSystem, defaults.brickSystem);
        expect(brickOffsetTop).toBeCloseTo(126, 9);
        expect(brickOffsetTop - campaignBounds(canvas).top).toBeGreaterThanOrEqual(19.8 + 10);
    }
});

test('campaign speed rises from 4.5 to 8.5 without a difficulty cliff', () => {
    const speeds = Object.values(levels.levels).map(level => level.gameBalance.ballSpeed);
    expect(speeds).toHaveLength(50);
    expect(speeds[0]).toBe(4.5);
    expect(speeds.at(-1)).toBe(8.5);
    for (let i = 1; i < speeds.length; i++) {
        expect(speeds[i] - speeds[i - 1]).toBeCloseTo(i < 20 ? 0.1 : 0.07, 8);
    }
});
