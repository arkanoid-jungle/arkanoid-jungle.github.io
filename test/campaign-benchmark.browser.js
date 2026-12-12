// Run on a fresh campaign page (/). Seed the simulation only, leaving the live game untouched.
(async () => {
    const { Game } = await import('/js/Game.js');
    const random = Math.random;
    const results = [];
    let seed;
    try {
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const cases = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(level => [level, 42]);
        for (const value of [1, 7, 42, 314, 2026]) cases.push([25, value], [50, value]);
        for (const [level, initialSeed] of cases) {
            seed = initialSeed;
            const game = new Game();
            await game.ready;
            game.audioManager = null;
            await game.levelManager.startAtLevel(level);
            game.gameState = 'playing';
            game.aiPlayer.enabled = true;
            game.simulationTime = 0;
            const start = performance.now();
            let firstBreak = null;
            let steps = 0;
            let maxDrift = 0;
            while (steps < 3600 && game.gameState === 'playing' && game.levelManager.levelState === 'playing') {
                game.update();
                steps++;
                if (game.levelManager.bricksDestroyed && !firstBreak) firstBreak = steps;
                for (const ball of game.balls) {
                    if (!game.ballLaunched) continue;
                    const error = Math.abs(Math.hypot(ball.dx, ball.dy) - game.levelManager.ballSpeed);
                    maxDrift = Math.max(error, maxDrift);
                    if (!(error < 1e-6) || !Number.isFinite(ball.x + ball.y)) {
                        throw new Error('Invalid motion on level ' + level + ' at step ' + steps);
                    }
                }
            }
            if (!firstBreak) throw new Error('No AI brick destroyed on level ' + level);
            results.push({ level, initialSeed, steps, firstBreak, bricks: game.levelManager.bricksDestroyed,
                lives: game.lives.lives, maxDrift, msPerUpdate: (performance.now() - start) / steps });
        }
        return results;
    } finally {
        Math.random = random;
    }
})();
