// Opt-in full-clear benchmark. Real Game.update with the default AI, 3 lives and seeded Math.random.
// Optional globalThis.CLEAR_CASES = [[level, seed], ...]; globalThis.CLEAR_STEPS bounds each run.
(async () => {
    const { Game } = await import('/js/Game.js');
    const random = Math.random;
    const limit = globalThis.CLEAR_STEPS ?? 36000;
    const cases = globalThis.CLEAR_CASES ?? [1, 25, 50].flatMap(level => [1, 7, 42, 314, 2026].map(seed => [level, seed]));
    const results = [];
    let seed;
    try {
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        for (const [level, initialSeed] of cases) {
            seed = initialSeed;
            const game = new Game();
            await game.ready;
            game.audioManager = null;
            await game.levelManager.startAtLevel(level);
            game.gameState = 'playing';
            game.aiPlayer.enabled = true;
            game.simulationTime = 0;
            const board = game.levelManager;
            // AI decision cost, kept apart from this harness's own diagnostic predictions.
            const cost = { calls: 0, ms: 0, max: 0, endCalls: 0, endMs: 0 };
            const decide = game.aiPlayer.update.bind(game.aiPlayer);
            let endgame = false;
            game.aiPlayer.update = () => {
                const t = performance.now();
                decide();
                const d = performance.now() - t;
                cost.calls++; cost.ms += d; cost.max = Math.max(cost.max, d);
                if (endgame) { cost.endCalls++; cost.endMs += d; }
            };
            const live = () => board.bricks.flat().filter(b => !b.destroyed && b.type !== 'gate').length;
            const losses = [];
            const history = [];
            let lives = game.lives.lives;
            let steps = 0;
            let outcome = 'timeout';
            let minEnergy = 1;
            const milestones = {};
            const marks = [['half', Math.floor(board.totalBricks / 2)], ['twelve', 12], ['three', 3]];
            const started = performance.now();
            while (steps < limit) {
                const ball = game.balls.find(b => b.dy > 0) ?? game.balls[0];
                const paddle = game.paddle;
                const landing = ball && game.ballLaunched && ball.y < paddle.y ? game.aiPlayer.predictLanding(ball) : null;
                const prediction = landing?.landed ? landing.x : null;
                history.push({ step: steps, x: ball?.x, y: ball?.y, dy: ball?.dy, prediction, balls: game.balls.length,
                    paddle: paddle.x, width: paddle.width, velocity: paddle.velocity,
                    energy: game.energySystem.getEnergyPercentage(), mult: game.energySystem.getSpeedMultiplier(),
                    target: game.aiPlayer.targetPosition, presents: game.presentSystem.activePresents.length });
                if (history.length > 240) history.shift();
                game.update();
                steps++;
                minEnergy = Math.min(minEnergy, game.energySystem.getEnergyPercentage());
                if (steps % 60 === 0) {
                    const left = live();
                    endgame = left <= 60;
                    for (const [name, count] of marks) if (left <= count && !(name in milestones)) milestones[name] = steps;
                }
                if (game.lives.lives < lives) {
                    lives = game.lives.lives;
                    losses.push(diagnose(history, paddle.y));
                }
                if (board.levelState !== 'playing' && board.currentLevel === level && !live()) { outcome = 'clear'; break; }
                if (game.gameState === 'gameOver') { outcome = 'death'; break; }
            }
            const leftTypes = {};
            for (const b of board.bricks.flat()) if (!b.destroyed && b.type !== 'gate') leftTypes[b.type] = (leftTypes[b.type] ?? 0) + 1;
            results.push({ level, initialSeed, outcome, steps, lives: game.lives.lives, left: live(), leftTypes, milestones,
                total: board.totalBricks, minEnergy: +minEnergy.toFixed(3), losses,
                msPerUpdate: +((performance.now() - started) / steps).toFixed(4),
                aiMs: { mean: +(cost.ms / cost.calls).toFixed(4), max: +cost.max.toFixed(2),
                    endgameMean: cost.endCalls ? +(cost.endMs / cost.endCalls).toFixed(4) : null } });
        }
        const summary = {};
        for (const r of results) {
            const s = summary[r.level] ??= { clear: 0, death: 0, timeout: 0, losses: 0 };
            s[r.outcome]++;
            s.losses += r.losses.length;
        }
        return { limit, summary, results };
    } finally {
        Math.random = random;
    }

    // Classify one lost ball from the steps leading to it.
    function diagnose(history, paddleY) {
        let cross = history.length - 1;
        while (cross > 0 && !(history[cross].y + 9.9 > paddleY && history[cross - 1].y + 9.9 <= paddleY)) cross--;
        const at = history[cross];
        let stable = cross;
        while (stable > 0 && history[stable - 1].prediction !== null &&
            Math.abs(history[stable - 1].prediction - at.x) < 1) stable--;
        const from = history[stable];
        const center = at.paddle + at.width / 2;
        return {
            cross: at.step, available: cross - stable, crossX: +at.x?.toFixed(1), paddle: [+at.paddle.toFixed(1), +(at.paddle + at.width).toFixed(1)],
            miss: +(Math.abs(at.x - center) - at.width / 2).toFixed(1),
            startGap: +(Math.abs(at.x - (from.paddle + from.width / 2)) - from.width / 2).toFixed(1),
            startVelocity: +from.velocity.toFixed(2), energy: +from.energy.toFixed(3), mult: from.mult,
            target: at.target == null ? null : +at.target.toFixed(1), presents: at.presents, balls: at.balls
        };
    }
})();
