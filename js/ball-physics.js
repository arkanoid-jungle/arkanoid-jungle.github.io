export const sideWallInset = (width) => width * 0.011;

// `top` is the ceiling; the prototype board omits it and keeps its original 3.3% line.
export function moveBall(ball, { width, height, top = height * 0.033 }) {
    ball.x += ball.dx;
    ball.y += ball.dy;

    let wallHits = 0;
    const side = sideWallInset(width);
    if (ball.x - ball.radius <= side || ball.x + ball.radius >= width - side) {
        ball.dx = -ball.dx;
        ball.x = ball.x - ball.radius <= side ? side + ball.radius : width - side - ball.radius;
        wallHits++;
    }

    if (ball.y - ball.radius <= top) {
        ball.dy = Math.abs(ball.dy); // always away from the ceiling, same speed
        ball.y = top + ball.radius;
        wallHits++;
    }
    return wallHits;
}

export function hitsPaddle(ball, paddle) {
    return ball.y + ball.radius > paddle.y &&
        ball.y < paddle.y + paddle.height &&
        ball.x > paddle.x && ball.x < paddle.x + paddle.width &&
        ball.dy > 0;
}

export function paddleHitOffset(ball, paddle) {
    return (ball.x - paddle.x - paddle.width / 2) / (paddle.width / 2);
}

export function hitsBrick(ball, brick) {
    return !brick.destroyed &&
        ball.x + ball.radius > brick.x && ball.x - ball.radius < brick.x + brick.width &&
        ball.y + ball.radius > brick.y && ball.y - ball.radius < brick.y + brick.height;
}

export function bounceOffBrick(ball, brick) {
    const dx = ball.x - (brick.x + brick.width / 2);
    const dy = ball.y - (brick.y + brick.height / 2);
    const overlapX = brick.width / 2 + ball.radius - Math.abs(dx);
    const overlapY = brick.height / 2 + ball.radius - Math.abs(dy);
    if (!(overlapX > 0 && overlapY > 0)) return false;

    if (overlapX < overlapY) {
        ball.dx = -ball.dx;
        ball.x = dx > 0 ? brick.x + brick.width + ball.radius : brick.x - ball.radius;
    } else {
        ball.dy = -ball.dy;
        ball.y = dy > 0 ? brick.y + brick.height + ball.radius : brick.y - ball.radius;
    }
    return true;
}

export function isBallLost(ball, { height }) {
    return ball.y - ball.radius > height;
}

// Angles are measured from straight up. Speed is canvas pixels per simulation step.
export function launchBall(ball, speed, angle) {
    ball.dx = Math.sin(angle) * speed;
    ball.dy = -Math.cos(angle) * speed;
}

export function scaleVelocity(ball, factor) {
    ball.dx *= factor;
    ball.dy *= factor;
}

export function setMovingSpeed(ball, speed) {
    const current = Math.hypot(ball.dx, ball.dy);
    if (current > 0) scaleVelocity(ball, speed / current);
}

export function returnBall(ball, offset) {
    launchBall(ball, Math.hypot(ball.dx, ball.dy), offset * Math.PI / 4);
}
