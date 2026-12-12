import { bounceOffBrick, hitsBrick, hitsPaddle, isBallLost, moveBall, paddleHitOffset, sideWallInset } from './ball-physics.js';

const brickRows = [
    [192, 150, 300, 450, 600, 750],
    [255, 225, 375, 525, 675],
    [318, 225, 450, 675]
];

export const BOARD = Object.freeze({
    width: 900,
    height: 900,
    lives: 3,
    paddle: Object.freeze({ x: 384, y: 837, width: 132, height: 18 }),
    ballRadius: 10,
    ballSpeed: 5.5,
    paddleSpeed: 7,
    maxBounceRadians: Math.PI / 3,
    dropSize: 30,
    dropSpeed: 4.5,
    wideScale: 1.4,
    wideDurationTicks: 480,
    bricks: Object.freeze(brickRows.flatMap(([y, ...centers]) => centers.map((x) => Object.freeze({
        x: x - 64, y, width: 128, height: 36, marked: x === 750 || (x === 450 && y === 318)
    }))))
});

const wall = sideWallInset(BOARD.width);

function clampPaddleX(x, width) {
    return Math.max(wall, Math.min(BOARD.width - wall - width, x));
}

function setPaddleWidth(paddle, width) {
    paddle.x = clampPaddleX(paddle.x + (paddle.width - width) / 2, width);
    paddle.width = width;
}

function dockedBall(paddle) {
    return {
        x: paddle.x + paddle.width / 2,
        y: paddle.y - BOARD.ballRadius - 4,
        radius: BOARD.ballRadius,
        dx: 0,
        dy: 0
    };
}

export function createRun() {
    const paddle = { ...BOARD.paddle };
    return {
        phase: 'ready',
        lives: BOARD.lives,
        paddle,
        ball: dockedBall(paddle),
        bricks: BOARD.bricks.map((brick) => ({ ...brick, destroyed: false })),
        drops: [],
        wideTicks: 0
    };
}

export function serve(run) {
    if (run.phase !== 'ready') return false;
    run.ball.dy = -BOARD.ballSpeed;
    run.phase = 'playing';
    return true;
}

function clearPresents(run) {
    run.drops = [];
    run.wideTicks = 0;
    setPaddleWidth(run.paddle, BOARD.paddle.width);
}

function advanceDrops(run) {
    const { paddle } = run;
    let caught = false;
    run.drops = run.drops.filter((drop) => {
        drop.y += BOARD.dropSpeed;
        if (drop.y >= BOARD.height) return false;
        if (drop.x < paddle.x + paddle.width && drop.x + drop.width > paddle.x &&
            drop.y < paddle.y + paddle.height && drop.y + drop.height > paddle.y) {
            caught = true;
            return false;
        }
        return true;
    });
    if (caught) {
        setPaddleWidth(paddle, BOARD.paddle.width * BOARD.wideScale);
        run.wideTicks = BOARD.wideDurationTicks;
    }
    return caught;
}

export function tick(run, targetX = null) {
    if (run.phase !== 'ready' && run.phase !== 'playing') return;

    const { paddle, ball } = run;
    if (run.wideTicks > 0 && --run.wideTicks === 0) setPaddleWidth(paddle, BOARD.paddle.width);
    if (Number.isFinite(targetX)) {
        const distance = targetX - (paddle.x + paddle.width / 2);
        const move = Math.max(-BOARD.paddleSpeed, Math.min(BOARD.paddleSpeed, distance));
        paddle.x = clampPaddleX(paddle.x + move, paddle.width);
    }

    if (run.phase === 'ready') {
        ball.x = paddle.x + paddle.width / 2;
        return;
    }

    moveBall(ball, BOARD);
    if (hitsPaddle(ball, paddle)) {
        const angle = paddleHitOffset(ball, paddle) * BOARD.maxBounceRadians;
        ball.dx = BOARD.ballSpeed * Math.sin(angle);
        ball.dy = -BOARD.ballSpeed * Math.cos(angle);
        ball.y = paddle.y - ball.radius;
    }

    const brick = run.bricks.find((candidate) => hitsBrick(ball, candidate));
    const broken = brick && bounceOffBrick(ball, brick) ? brick : null;
    if (broken) {
        broken.destroyed = true;
        if (run.bricks.every((candidate) => candidate.destroyed)) {
            clearPresents(run);
            run.phase = 'won';
            return { brick: broken };
        }
        if (broken.marked) {
            const size = BOARD.dropSize;
            run.drops.push({
                x: broken.x + (broken.width - size) / 2,
                y: broken.y + (broken.height - size) / 2,
                width: size,
                height: size
            });
        }
    }

    if (isBallLost(ball, BOARD)) {
        clearPresents(run);
        run.lives--;
        run.phase = run.lives === 0 ? 'lost' : 'ready';
        if (run.phase === 'ready') {
            paddle.x = BOARD.paddle.x;
            run.ball = dockedBall(paddle);
        }
        return { missed: true };
    }

    const caught = run.drops.length > 0 && advanceDrops(run);
    if (broken) return caught ? { brick: broken, caught: true } : { brick: broken };
    if (caught) return { caught: true };
}
