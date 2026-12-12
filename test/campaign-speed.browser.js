// Campaign regression checks. Run on a fresh campaign page (/) in a disposable browser session.
(async () => {
    const { Game } = await import('/js/Game.js');
    const game = new Game();
    await game.ready;
    await game.levelManager.startAtLevel(1);
    game.gameState = 'playing';
    game.audioManager = null;
    game.addEventListeners();
    document.addEventListener("keydown", event => game.handleKeyDown(event));
    const serves = {};
    for (const input of ['click', 'Enter', ' ', 're-serve', 'multi']) {
        game.resetBall();
        if (input === 'multi') game.presentSystem.spawnBalls(game.balls);
        if (input === 'click') document.dispatchEvent(new MouseEvent('click'));
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: input === 'Enter' ? input : ' ' }));
        if (!game.ballLaunched) throw new Error('No serve: ' + input);
        serves[input] = game.balls.map(({x, y, dx, dy}) => ({x, y, dx, dy}));
        game.balls[0].dx = 9;
        document.dispatchEvent(new MouseEvent('click'));
        if (game.balls[0].dx !== 9) throw new Error('Double serve');
    }
    game.resetBall();
    const ball = game.balls[0];
    const sample = () => ({ dx: ball.dx, dy: ball.dy, speed: Math.hypot(ball.dx, ball.dy) });
    const report = { serves, levelTarget: game.levelManager.levelConfig.gameBalance.ballSpeed };
    game.handleKeyDown(new KeyboardEvent('keydown', { key: ' ' }));
    report.space = sample();
    game.ballLaunched = false;
    ball.dx = ball.dy = 0;
    game.aiPlayer.enabled = true;
    game.aiPlayer.update();
    report.ai = sample();
    game.aiPlayer.enabled = false;

    // Isolate free flight. Simulate one second after the loop's initial synchronous call.
    game.levelManager.update = () => {};
    game.levelManager.bricks = [];
    game.render = () => {};
    const raf = window.requestAnimationFrame;
    const now = Object.getOwnPropertyDescriptor(performance, 'now');
    try {
        let next, time = 1000;
        window.requestAnimationFrame = callback => { next = callback; };
        Object.defineProperty(performance, 'now', { configurable: true, value: () => time });
        game.startGameLoop();
        for (const hz of [30, 60, 120, 144]) {
            Object.assign(ball, { x: 450, y: 790, dx: 0, dy: -2 });
            const start = time;
            for (let frame = 1; frame <= hz; frame++) {
                time = start + frame * 1000 / hz;
                next(time);
            }
            report[hz + 'HzTravel'] = 790 - ball.y;
        }
    } finally {
        window.requestAnimationFrame = raf;
        if (now) Object.defineProperty(performance, 'now', now);
        else delete performance.now;
    }

    // Offset is a fraction of the paddle half-width. Feed each return back at its new speed.
    function returnAt(offset) {
        ball.x = game.paddle.x + game.paddle.width * (1 + offset) / 2;
        ball.dy = Math.abs(ball.dy);
        game.handlePaddleCollision(ball);
        return sample();
    }
    Object.assign(ball, { dx: 0, dy: 4 });
    report.edge = Array.from({ length: 10 }, () => returnAt(0.9).speed);
    Object.assign(ball, { dx: 0, dy: 4 });
    game.presentSystem.applySlowBall(game.balls);
    report.pickup = sample();
    report.center = returnAt(0);
    game.presentSystem.updateEffectTimers(game.presentSystem.activeEffects.slowBall.duration + 1);
    report.expired = sample();
    const failures = [];
    function check(condition, name) {
        if (!condition) failures.push(name);
    }
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    for (const [input, balls] of Object.entries(serves)) {
        check(balls.length === (input === 'multi' ? 3 : 1), input + ' count');
        check(balls.every(b => b.dy < 0 && near(Math.hypot(b.dx, b.dy), report.levelTarget)), input + ' launch');
    }
    check(near(report.space.speed, report.levelTarget) && near(report.ai.speed, report.levelTarget), 'serve speed');
    for (const hz of [30, 60, 120, 144]) check(report[hz + 'HzTravel'] === 120, hz + ' Hz');
    check(report.edge.every(speed => near(speed, 4)), 'edge drift');
    check(near(report.pickup.speed, 2.8) && near(report.center.speed, 2.8), 'double slowdown');
    check(near(report.expired.dy, -4), 'expiry direction');
    check(near(returnAt(-0.9).speed, 4) && ball.dx < 0, 'left edge');
    const system = game.presentSystem;
    system.applySlowBall(game.balls);
    system.updateEffectTimers(200);
    system.applySlowBall(game.balls);
    check(near(sample().speed, 2.8), 'refresh stacks');
    system.updateEffectTimers(300);
    const remaining = system.activeEffects.slowBall.duration;
    system.spawnBalls(game.balls);
    check(system.activeEffects.slowBall.duration === remaining, 'multiball refreshed slow');
    check(game.balls.length === 3 && game.balls.every(b => near(Math.hypot(b.dx, b.dy), 2.8)), 'slow split');
    await game.levelManager.startAtLevel(2);
    const target = game.levelManager.levelConfig.gameBalance.ballSpeed;
    check(game.balls.every(b => near(Math.hypot(b.dx, b.dy), target * 0.7)), 'level transition');
    game.resetBall();
    game.tryServe();
    check(near(game.balls[0].dy, -target * 0.7), 'slow re-serve');
    system.updateEffectTimers(remaining + 1);
    check(near(game.balls[0].dy, -target), 'new level expiry');
    const energy = game.energySystem;
    energy.reset();
    check(energy.getEnergyPercentage() === 1, 'full reset');
    energy.config.currentEnergy *= 0.1;
    energy.update(1000 / 60, 0);
    game.paddle.applyEnergyEffects(energy);
    check(game.paddle.keyboardMaxSpeed < game.paddle.baseKeyboardMaxSpeed, 'fatigue');
    check(energy.getEnergyPercentage() > 0.1, 'rest recovery');
    if (failures.length) throw new Error(failures.join(', '));
    return report;
})();
