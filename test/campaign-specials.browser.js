// Exercise real campaign bricks, drop selection and the AI's wall/field prediction.
(async () => {
    const { Game } = await import('/js/Game.js');
    const { PRESENT_TYPES } = await import('/js/Present.js');
    const game = new Game();
    await game.ready;
    game.audioManager = null;
    game.gameState = 'playing';
    const board = game.levelManager;
    const drops = game.presentSystem;
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const cells = () => board.bricks.flat().filter(b => !b.destroyed);
    const find = type => cells().find(b => b.type === type);
    const ball = game.balls[0];
    const hit = (brick, powerShot = false) => {
        Object.assign(ball, { x: brick.x + brick.width / 2, y: brick.y + brick.height + ball.radius - 1,
            dx: 0, dy: -board.ballSpeed, powerShot });
        game.handleBrickCollision(ball, brick);
    };
    const gifts = ['EXPAND_PADDLE', 'ENERGY_BOOST', 'SHIELD', 'MULTI_BALL',
        'POWER_SHOT', 'BONUS_POINTS', 'ENERGY_FREE', 'SLOW_BALL'];
    let gates = 0;
    const gatedLevels = [];
    for (let level = 1; level <= 50; level++) {
        await board.startAtLevel(level);
        if (level <= 8) {
            drops.spawnPresent(100, 100);
            assert(drops.activePresents[0]?.type === gifts[level - 1], 'Intro gift ' + level);
        }
        for (let i = 0; i < 40; i++) {
            assert(PRESENT_TYPES[drops.selectPresentType()].level <= level, 'Early gift ' + level);
        }
        const gate = find('gate');
        if (gate) {
            gates++;
            gatedLevels.push(level);
            const key = find('switch');
            assert(key && key.y === Math.max(...cells().map(b => b.y)), 'Blocked switch');
            assert(board.totalBricks === cells().filter(b => b.type !== 'gate').length, 'Gate counted');
            hit(gate, true);
            assert(ball.dy > 0 && !gate.destroyed && ball.powerShot, 'Gate bypass');
            hit(key);
            assert(!find('gate') && board.bricksDestroyed === 1, 'Unlock');
        }
    }

    await board.startAtLevel(4);
    const charges = cells().filter(b => b.chain);
    assert(charges.length === 4, 'TNT layout');
    hit(charges[0]);
    for (let i = 0; i < 5; i++) board.updateSpecialEffects();
    assert(charges.every(b => b.destroyed) && !board.specialBrickEffects.length, 'TNT chain');
    assert(board.bricksDestroyed === board.totalBricks - cells().length, 'Duplicate destruction');

    await board.startAtLevel(5);
    const pane = find('hardened');
    hit(pane);
    assert(ball.dy > 0 && pane.currentDurability === 1, 'First pane');
    hit(pane);
    assert(ball.dy < 0 && pane.destroyed, 'Second pane');
    hit(find('glass'));
    assert(ball.dy < 0, 'Single pane');

    await board.startAtLevel(6);
    const mist = find('mist');
    ball.y = 800;
    board.update(1000 / 60);
    assert(!mist.revealed, 'Distant mist');
    Object.assign(ball, { x: mist.x, y: mist.y + mist.height + 40 });
    board.update(1000 / 60);
    assert(mist.revealed, 'Mist proximity');

    await board.startAtLevel(15);
    const hiddenPane = find('hardenedMist');
    assert(hiddenPane.veiled && hiddenPane.currentDurability === 2, 'Hardened mist');
    hit(hiddenPane);
    assert(ball.dy > 0 && !hiddenPane.destroyed, 'Hardened mist bounce');
    hit(hiddenPane);
    assert(ball.dy < 0 && hiddenPane.destroyed, 'Hardened mist shatter');

    for (const level of [8, 9]) {
        await board.startAtLevel(level);
        const field = board.specials.field;
        Object.assign(ball, { x: field.x - field.radius * 0.4, y: field.y - field.radius,
            dx: 0, dy: board.ballSpeed });
        const prediction = game.aiPlayer.predictLanding(ball);
        assert(prediction?.landed, 'AI field landing');
        for (let i = 0; i < prediction.steps - 1; i++) game.updateBall(ball);
        assert(level === 8 ? ball.dx > 0 : ball.dx < 0, 'Wrong field direction');
        assert(Math.abs(Math.hypot(ball.dx, ball.dy) - board.ballSpeed) < 1e-8, 'Field speed');
        game.updateBall(ball);
        assert(Math.abs(prediction.x - ball.x) < 1e-6, 'AI field prediction');
    }

    // Real serve: dock the ball, park the paddle under the switch and let the game loop break it.
    const served = [];
    const serveAtSwitch = async level => {
        await board.startAtLevel(level);
        drops.reset();
        game.resetBall();
        Object.assign(game, { keys: {}, mouseX: null, inputMode: 'keyboard' });
        game.aiPlayer.enabled = false;
        const { paddle, canvas } = game;
        const key = find('switch');
        const gatesBefore = cells().filter(b => b.type === 'gate');
        assert(key && gatesBefore.length, 'Serve layout ' + level);
        const wall = canvas.width * 0.011;
        paddle.velocity = 0;
        paddle.x = Math.max(wall, Math.min(canvas.width - wall - paddle.width,
            key.x + key.width / 2 - paddle.width / 2));
        const center = paddle.x + paddle.width / 2;
        assert(center > key.x && center < key.x + key.width, 'Paddle not under switch ' + level);
        const lives = game.lives.lives;
        const score = game.score.score;
        const shut = () => !key.destroyed && gatesBefore.every(b => !b.destroyed);
        assert(shut(), 'Opened before dock ' + level);
        game.update();
        const docked = game.balls[0];
        assert(shut(), 'Opened while docked ' + level);
        assert(!game.ballLaunched && !docked.dx && !docked.dy && docked.x === center, 'Docked ' + level);
        assert(game.tryServe() && game.ballLaunched, 'Serve ' + level);
        const limit = Math.ceil((docked.y - key.y) / board.ballSpeed) + 2;
        let steps = 0;
        while (!key.destroyed && steps < limit) {
            game.update();
            steps++;
            assert(key.destroyed || gatesBefore.every(b => !b.destroyed), 'Gate opened early ' + level);
        }
        assert(key.destroyed, 'Switch missed ' + level);
        assert(gatesBefore.every(b => b.destroyed) && !find('gate'), 'Gates still shut ' + level);
        assert(board.bricksDestroyed === 1 && game.score.score - score === key.getPoints(), 'Gate points ' + level);
        assert(game.lives.lives === lives && game.balls.length === 1 && paddle.x === center - paddle.width / 2,
            'Serve lost ' + level);
        assert(!drops.stats.presentsCaught, 'Bonus used ' + level);
        const ballAfter = game.balls[0];
        return JSON.stringify([steps, ballAfter.x, ballAfter.y, ballAfter.dx, ballAfter.dy, gatesBefore.length]);
    };
    // Independent expectation from docs/CAMPAIGN.md: sun gate at 7, vault at 10, then each chapter's gate and vault.
    const expectedGated = [7, 10, 13, 20, 23, 30, 33, 40, 43, 50];
    assert(JSON.stringify(gatedLevels) === JSON.stringify(expectedGated), 'Gated boards ' + gatedLevels);
    for (const level of expectedGated) {
        const first = await serveAtSwitch(level);
        assert(first === await serveAtSwitch(level), 'Serve not repeatable ' + level);
        served.push(level);
    }
    assert(served.length === gates && gates === expectedGated.length, 'Served gate boards');
    return { levels: 50, gates, gifts: gifts.length, charges: charges.length, fields: 2, served };
})();
