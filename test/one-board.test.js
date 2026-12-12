import { expect, test } from 'bun:test';
import { BOARD, createRun, serve, tick } from '../js/one-board.js';
import winInputs from './fixtures/one-board-win.json';

const center = (rect) => rect.x + rect.width / 2;

function advanceUntil(run, targetX, predicate, limit = 500) {
    for (let frame = 1; frame <= limit; frame++) {
        const events = tick(run, targetX);
        if (predicate(events)) return frame;
    }
    throw new Error(`Expected event did not occur within ${limit} ticks`);
}

function opening() {
    const run = createRun();
    expect(serve(run)).toBe(true);
    const hit = advanceUntil(run, null, (event) => event?.brick?.marked, 180);
    return { run, hit };
}

test('idle, movement, and serve use only the authored board rules', () => {
    const run = createRun();
    expect(run.lives).toBe(3);
    expect(run.bricks).toHaveLength(12);
    expect(run.bricks.filter((brick) => brick.marked)).toHaveLength(2);
    expect(center(run.paddle)).toBe(450);
    expect(run.ball.x).toBe(center(run.paddle));
    const fresh = structuredClone(run);
    for (let i = 0; i < 180; i++) tick(run, null);
    expect(run).toEqual(fresh);

    tick(run, 900);
    expect(center(run.paddle)).toBe(450 + BOARD.paddleSpeed);
    for (let i = 0; i < 180; i++) tick(run, 900);
    expect(run.paddle.x + run.paddle.width).toBeCloseTo(890.1);
    for (let i = 0; i < 180; i++) tick(run, 0);
    expect(run.paddle.x).toBeCloseTo(9.9);
    expect(run.ball.x).toBe(center(run.paddle));
    expect(serve(run)).toBe(true);
    expect(run.ball.dx).toBe(0);
    expect(run.ball.dy).toBe(-BOARD.ballSpeed);
    const launched = { ...run.ball };
    expect(serve(run)).toBe(false);
    expect(run.ball).toEqual(launched);
});

test('untouched center serve breaks the first marked brick within three seconds', () => {
    const { run, hit } = opening();
    expect(hit).toBeLessThanOrEqual(180);
    expect(run.bricks.filter((brick) => brick.destroyed)).toHaveLength(1);
    expect(run.ball.dy).toBeGreaterThan(0);
});

for (const side of [-1, 0, 1]) {
    test(`paddle contact ${side} aims the real return without changing speed`, () => {
        const { run } = opening();
        const target = run.ball.x - side * run.paddle.width / 4;
        advanceUntil(run, target, () => run.ball.dy < 0);
        expect(run.lives).toBe(3);
        expect(Math.sign(run.ball.dx)).toBe(side);
        expect(Math.hypot(run.ball.dx, run.ball.dy)).toBeCloseTo(BOARD.ballSpeed, 10);
    });
}

test('a miss costs one life, keeps the board, and docks the next serve', () => {
    const { run } = opening();
    advanceUntil(run, 0, (event) => event?.missed);
    expect(run.lives).toBe(2);
    expect(run.phase).toBe('ready');
    expect(run.bricks.filter((brick) => brick.destroyed)).toHaveLength(1);
    expect(run.ball).toMatchObject({ x: 450, dx: 0, dy: 0 });
    expect(serve(run)).toBe(true);
});

test('stay under the opening drop, return the ball, and widen the paddle', () => {
    const { run } = opening();
    expect(run.drops).toHaveLength(1);
    expect(center(run.drops[0])).toBe(450);
    advanceUntil(run, null, () => run.ball.dy < 0);
    advanceUntil(run, null, (event) => event?.caught);
    expect(run.lives).toBe(3);
    expect(run.paddle.width).toBeCloseTo(BOARD.paddle.width * BOARD.wideScale);
    expect(run.drops).toHaveLength(0);

    advanceUntil(run, null, (event) => event?.brick && !event.brick.marked);
    expect(run.drops).toHaveLength(0);
});

test('an uncaught drop leaves the board without costing a life', () => {
    const { run } = opening();
    expect(run.drops).toHaveLength(1);
    advanceUntil(run, null, () => run.ball.dy < 0);
    advanceUntil(run, 0, () => run.drops.length === 0);
    expect(run.lives).toBe(3);
    expect(run.wideTicks).toBe(0);
    expect(run.paddle.width).toBe(BOARD.paddle.width);
});

function placeDropAbovePaddle(run) {
    const size = BOARD.dropSize;
    run.drops.push({ x: center(run.paddle) - size / 2, y: run.paddle.y - size, width: size, height: size });
}

for (const edge of [0, 900]) {
    test(`wider paddle refreshes without stacking and expires at edge ${edge}`, () => {
        const run = createRun();
        for (let i = 0; i < 180; i++) tick(run, edge);
        serve(run);
        run.ball.dy = 0;
        placeDropAbovePaddle(run);
        expect(tick(run, edge)?.caught).toBe(true);
        const wider = run.paddle.width;
        expect(wider).toBeGreaterThan(BOARD.paddle.width);
        for (let i = 0; i < 20; i++) tick(run, edge);
        expect(run.wideTicks).toBe(BOARD.wideDurationTicks - 20);
        placeDropAbovePaddle(run);
        expect(tick(run, edge)?.caught).toBe(true);
        expect(run.paddle.width).toBe(wider);
        expect(run.wideTicks).toBe(BOARD.wideDurationTicks);
        for (let i = 1; i < BOARD.wideDurationTicks; i++) tick(run, edge);
        expect(run.paddle.width).toBe(wider);
        tick(run, edge);
        expect(run.wideTicks).toBe(0);
        expect(run.paddle.width).toBe(BOARD.paddle.width);
        expect(run.paddle.x).toBeGreaterThanOrEqual(9.9 - 0.001);
        expect(run.paddle.x + run.paddle.width).toBeLessThanOrEqual(890.1 + 0.001);
    });
}

test('a miss clears a caught bonus and any pending drops, even one in catch range', () => {
    const { run } = opening();
    advanceUntil(run, null, (event) => event?.caught);
    expect(run.wideTicks).toBeGreaterThan(0);
    run.ball.y = BOARD.height + run.ball.radius - 1;
    run.ball.dy = BOARD.ballSpeed;
    placeDropAbovePaddle(run);
    expect(tick(run)).toEqual({ missed: true });
    expect(run.drops).toHaveLength(0);
    expect(run.wideTicks).toBe(0);
    expect(run.paddle.width).toBe(BOARD.paddle.width);
    expect(run.lives).toBe(2);
});

function breakNext(run, target) {
    let brick;
    advanceUntil(run, target, (event) => {
        if (event?.missed) throw new Error('Lost a life on the recorded rally');
        brick = event?.brick;
        return brick;
    });
    return [center(brick), brick.y];
}

const returned = (run) => run.ball.dy < 0 && run.ball.y === run.paddle.y - run.ball.radius;

function laterDrop() {
    const { run } = opening();
    for (const [target, brickX, brickY] of [[445, 525, 255], [529, 600, 192], [557, 750, 192]]) {
        expect(breakNext(run, target)).toEqual([brickX, brickY]);
    }
    expect(run.drops.map(center)).toEqual([750]);
    expect(run.wideTicks).toBe(0);
    expect(run.lives).toBe(3);
    return run;
}

test('later drop: an inside-edge catch leaves time to save the return', () => {
    const run = laterDrop();
    for (let i = 0; i < 60; i++) tick(run);
    const catchAt = 60 + advanceUntil(run, 680, (event) => event?.caught);
    expect(catchAt).toBe(136);
    expect(center(run.paddle)).toBe(680);
    // Leave four ticks to react to the catch before moving back toward the ball.
    for (let i = 0; i < 4; i++) tick(run);
    const backAt = catchAt + 4 + advanceUntil(run, 260, () => returned(run), 80);
    expect(backAt).toBe(189);
    expect(run.lives).toBe(3);
});

test('later drop: centering on the present costs a life, skipping saves it', () => {
    const chase = laterDrop();
    const skip = structuredClone(chase);
    expect(advanceUntil(chase, 750, (event) => event?.caught)).toBe(136);
    expect(advanceUntil(chase, 260, (event) => event?.missed, 80)).toBe(69);
    expect(chase.lives).toBe(2);

    expect(advanceUntil(skip, 260, () => returned(skip), 240)).toBe(189);
    expect(skip.drops).toHaveLength(0);
    expect(skip.wideTicks).toBe(0);
    expect(skip.lives).toBe(3);
});

function expectStoppedAndReplayable(run, phase) {
    expect(run.phase).toBe(phase);
    const stopped = structuredClone(run);
    expect(serve(run)).toBe(false);
    expect(tick(run, 40)).toBeUndefined();
    for (let i = 1; i < 180; i++) tick(run, 40);
    expect(run).toEqual(stopped);

    const replay = createRun();
    expect(replay.phase).toBe('ready');
    expect(replay.lives).toBe(3);
    expect(replay.bricks.filter((brick) => brick.destroyed)).toHaveLength(0);
    expect(replay.drops).toHaveLength(0);
    expect(replay.wideTicks).toBe(0);
    expect(replay.paddle.width).toBe(BOARD.paddle.width);
    expect(replay.ball).toMatchObject({ x: 450, dx: 0, dy: 0 });
    serve(replay);
    tick(replay, 0);
    expect(run).toEqual(stopped);
}

test('clear a fresh board in one serve without either present, then replay', () => {
    const run = createRun();
    expect(serve(run)).toBe(true);
    let catches = 0;
    for (const [targetX, ticks, remaining] of winInputs) {
        for (let frame = 0; frame < ticks; frame++) if (tick(run, targetX)?.caught) catches++;
        expect(run.bricks.filter((brick) => !brick.destroyed)).toHaveLength(remaining);
    }
    expect(catches).toBe(0);
    expect(run.lives).toBe(3);
    expectStoppedAndReplayable(run, 'won');
});

test('three real misses end the run and replay restores all lives and bricks', () => {
    const run = createRun();
    for (const remaining of [11, 10, 10]) {
        expect(serve(run)).toBe(true);
        advanceUntil(run, 0, (event) => event?.missed);
        expect(run.bricks.filter((brick) => !brick.destroyed)).toHaveLength(remaining);
        expect(run.drops).toHaveLength(0);
    }
    expect(run.lives).toBe(0);
    expectStoppedAndReplayable(run, 'lost');
});
