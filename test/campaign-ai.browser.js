// Campaign AI regression: live prediction, keyboard parity, settling, modes and the old level 50 early loss.
(async () => {
    const { Game } = await import('/js/Game.js');
    const { steer, returnPath, brickIndex } = await import('/js/ai-planner.js');
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const random = Math.random;
    let seed;
    const fresh = async (level, initialSeed) => {
        seed = initialSeed;
        const game = new Game();
        await game.ready;
        game.audioManager = null;
        await game.levelManager.startAtLevel(level);
        game.gameState = 'playing';
        game.simulationTime = 0;
        return game;
    };
    const report = {};
    try {
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

        // The old AI lost its first ball at step 293 on level 50, seed 7, and lost every level 50 run.
        report.earlyLevel50 = [];
        for (const initialSeed of [1, 7, 42, 314, 2026]) {
            const game = await fresh(50, initialSeed);
            game.aiPlayer.enabled = true;
            for (let i = 0; i < 3000; i++) game.update();
            assert(game.lives.lives === 3, 'Level 50 early loss, seed ' + initialSeed);
            assert(game.aiPlayer.stats.ballsSaved > 20 && !game.aiPlayer.stats.ballsLost, 'AI stats ' + initialSeed);
            report.earlyLevel50.push(game.levelManager.bricksDestroyed);
        }

        // A landing predicted as the ball leaves the paddle matches the real crossing through bricks.
        {
            const game = await fresh(50, 42);
            game.aiPlayer.enabled = true;
            // A paddle return changes velocity in the same update that crosses the line, so x is the crossing x.
            let pending = null, exact = 0, total = 0;
            for (let i = 1; i <= 4000; i++) {
                const ball = game.balls[0];
                const before = ball.dy;
                game.update();
                if (!(before > 0 && ball.dy < 0 && ball.y > game.paddle.y - 40)) continue;
                if (pending?.ball === ball) {
                    total++;
                    if (Math.abs(ball.x - pending.x) < 1e-6 && i === pending.at) exact++;
                }
                const landing = game.aiPlayer.predictLanding(ball);
                pending = landing?.landed ? { ball, x: landing.x, at: i + landing.steps } : null;
            }
            assert(total > 20 && exact / total > 0.9, `Prediction ${exact}/${total}`);
            report.prediction = { exact, total };
        }

        // The AI drives the same keyboard physics and energy as a player holding the same key.
        {
            const player = await fresh(25, 1);
            const ai = await fresh(25, 1);
            player.keys.ArrowRight = true;
            ai.aiPlayer.enabled = true;
            ai.aiPlayer.update = function () { this.pressKeys(1); };
            for (let i = 0; i < 90; i++) { player.update(); ai.update(); }
            assert(player.paddle.x === ai.paddle.x && player.paddle.velocity === ai.paddle.velocity, 'Paddle parity');
            assert(player.energySystem.config.currentEnergy === ai.energySystem.config.currentEnergy, 'Energy parity');
            report.parity = { x: player.paddle.x, energy: +player.energySystem.getEnergyPercentage().toFixed(4) };
        }

        // Steering settles on a target without reversing more than once and then stops pressing keys.
        {
            const game = await fresh(1, 1);
            const paddle = game.paddle;
            for (const goal of [paddle.x + paddle.width / 2 + 320, 120]) {
                let flips = 0, last = 0, settledAt = null;
                for (let i = 0; i < 240; i++) {
                    const key = steer(paddle, goal);
                    if (key && last && key !== last) flips++;
                    if (key) last = key;
                    paddle.applyEnergyEffects(game.energySystem);
                    paddle.update(key < 0, key > 0, game.energySystem, game.canvas.width);
                    const off = Math.abs(paddle.x + paddle.width / 2 - goal);
                    if (off < 3 && Math.abs(paddle.velocity) < 0.1) settledAt ??= i;
                    else if (settledAt !== null && off >= 3) throw new Error('Drifted after settling');
                }
                assert(settledAt !== null && settledAt < 120 && flips <= 1, `Steer ${goal}: ${settledAt} ${flips}`);
            }
        }

        // Defensive mode returns from the centre, and zero gift priority never detours.
        {
            const game = await fresh(1, 7);
            game.aiPlayer.enabled = true;
            game.aiPlayer.setConfig({ aggressiveMode: false, presentPriority: 0 });
            const reasons = new Set();
            for (let i = 0; i < 3000; i++) {
                game.update();
                const plan = game.aiPlayer.plan;
                if (plan?.aim) assert(plan.aim.aim === 0, 'Defensive aim');
                if (plan) reasons.add(plan.reason);
            }
            assert(!reasons.has('gift') && reasons.has('return'), 'Gift mode ' + [...reasons]);
        }
        // A return starts from the ball's post-move crossing point. Find an angle where starting from the paddle
        // line instead would change whether the return reaches a brick, then check the real game agrees.
        {
            const game = await fresh(1, 3);
            const { paddle, levelManager: board } = game;
            for (const b of board.bricks.flat()) b.destroyed = true;
            const brick = board.bricks[0][0];
            Object.assign(brick, { destroyed: false, type: 'standard', glass: false, veiled: false,
                x: 335, y: 570, width: 34, height: 25, currentDurability: 1 });
            const radius = game.balls[0].radius;
            // Review case: paddle line about 837, ball radius about 9.9, incoming at (470, 825) falling 8.5 per tick.
            const before = paddle.y - radius - 2.1;
            const landing = { x: 470, y: before + 8.5, radius, speed: 8.5 };
            assert(landing.y + radius > paddle.y && before + radius <= paddle.y, 'Discrete crossing');
            const half = paddle.width / 2;
            const context = { canvas: game.canvas, field: null, paddleY: paddle.y, index: brickIndex(board) };
            const reaches = path => path.breaks > 0 && !path.landed;
            let edge = null;
            for (let center = landing.x - half + 7; center <= landing.x + half - 7 && !edge; center += 0.05) {
                const live = returnPath(landing, center, half, context);
                const line = returnPath({ ...landing, y: paddle.y - radius }, center, half, context);
                if (reaches(live) && !reaches(line)) edge = { center, live };
            }
            assert(edge, 'No crossing-sensitive angle');
            Object.assign(paddle, { x: edge.center - half, velocity: 0 });
            Object.assign(game.balls[0], { x: landing.x, y: before, dx: 0, dy: 8.5, powerShot: false });
            Object.assign(game, { ballLaunched: true, keys: {}, mouseX: null, inputMode: 'keyboard' });
            let brokeAt = null;
            for (let tick = 1; tick <= edge.live.steps + 3 && brokeAt === null; tick++) {
                game.update();
                if (brick.destroyed) brokeAt = tick;
            }
            assert(brokeAt === 1 + edge.live.steps, `Return contact ${brokeAt} vs ${1 + edge.live.steps}`);
            report.crossingEdge = { center: +edge.center.toFixed(2), ticks: brokeAt };
        }

        // Outcomes are counted at the tick boundary, including the miss that ends the game.
        {
            const game = await fresh(1, 5);
            game.lives.lives = 1;
            game.aiPlayer.enabled = true;
            game.aiPlayer.update = function () { if (!this.game.ballLaunched) this.game.tryServe(); this.pressKeys(-1); };
            for (let i = 0; i < 3000 && game.gameState === 'playing'; i++) game.update();
            assert(game.gameState === 'gameOver' && game.aiPlayer.stats.ballsLost === 1, 'Terminal loss counted');
            assert(game.aiPlayer.stats.accuracy === 0, 'Accuracy after a terminal loss');
        }

        // ...and the break that completes a level.
        {
            const game = await fresh(1, 5);
            const board = game.levelManager;
            const center = game.paddle.x + game.paddle.width / 2;
            const last = board.bricks.flat().filter(b => !b.destroyed && b.x < center && b.x + b.width > center)
                .sort((a, b) => b.y - a.y)[0];
            for (const b of board.bricks.flat()) if (b !== last) b.destroyed = true;
            game.aiPlayer.enabled = true;
            let ticks = 0;
            while (board.levelState === 'playing' && ticks < 3000) { game.update(); ticks++; }
            assert(board.levelState !== 'playing' && game.aiPlayer.stats.bricksDestroyed === 1, 'Final break counted');
        }

        // A mode cap below the player's limit holds through normal paddle updates. The player limit stays the outer bound.
        {
            for (const [cap, limit] of [[4, 4], [10, null]]) {
                const game = await fresh(1, 7);
                game.aiPlayer.enabled = true;
                game.aiPlayer.setConfig({ maxSpeed: cap });
                let top = 0;
                for (let i = 0; i < 2000; i++) {
                    game.update();
                    top = Math.max(top, Math.abs(game.paddle.velocity));
                    assert(top <= (limit ?? game.paddle.keyboardMaxSpeed) + 1e-9, `Speed ${top} over cap ${cap}`);
                }
                assert(top > (limit ?? 10) - 1, `Cap ${cap} never approached: ${top}`);
                report['cap' + cap] = +top.toFixed(3);
            }
        }
        return report;
    } finally {
        Math.random = random;
    }
})();
