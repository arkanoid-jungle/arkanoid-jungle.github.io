// Exercise a real campaign opening, transition and restart without the browser clock.
(async () => {
    const { Game } = await import('/js/Game.js');
    const game = new Game();
    await game.ready;
    game.audioManager = null;
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const field = game.canvas.getBoundingClientRect();
    assert(field.top >= 0 && field.bottom <= innerHeight && field.width <= innerWidth, 'Board clipped');
    game.gameState = 'playing';
    await game.levelManager.startAtLevel(1);
    game.update();
    game.render();
    assert(game.energySystem.getEnergyPercentage() === 1, 'Starting energy');
    assert(game.tryServe(), 'Serve');
    let firstBreak, returned, caught;
    for (let tick = 1; tick <= 500; tick++) {
        game.update();
        const ball = game.balls[0];
        if (!firstBreak && game.levelManager.bricksDestroyed) firstBreak = tick;
        if (!returned && firstBreak && ball.dy < 0) returned = tick;
        if (!caught && game.presentSystem.activeEffects.expandedPaddle.level) caught = tick;
    }
    assert(firstBreak <= 145 && returned < caught && game.lives.lives === 3, 'Opening gift or return');
    game.render();

    // Force the last-brick condition, then use the real transition timer.
    for (const brick of game.levelManager.bricks.flat()) brick.destroyed = true;
    for (let tick = 0; tick < 125; tick++) game.update();
    assert(game.levelManager.currentLevel === 2, 'Level transition');
    assert(game.levelManager.bricks.flat().filter(b => !b.destroyed).length === game.levelManager.totalBricks, 'Brick count');
    game.render();
    for (let miss = 0; miss < 3; miss++) {
        game.tryServe();
        Object.assign(game.balls[0], { y: 920, dy: 4 });
        game.update();
    }
    assert(game.gameState === 'gameOver', 'Game over');
    game.render();
    game.restart();
    assert(game.gameState === 'start' && game.lives.lives === 3 && !game.ballLaunched, 'Replay');
    assert(game.paddle.width === game.initialPositions.paddleWidth && game.score.score === 0, 'Stale bonus or score');
    await game.levelManager.startAtLevel(50);
    game.gameState = 'playing';
    for (const brick of game.levelManager.bricks.flat()) brick.destroyed = true;
    for (let tick = 0; tick < 125; tick++) game.update();
    game.render();
    assert(game.gameState === 'gameOver' && game.levelManager.levelState === 'game_completed', 'Victory');
    return { firstBreak, returned, caught, transition: true, replay: true, victory: true };
})();
