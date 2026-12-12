// Campaign ceiling: the ball turns at the header underside (y 90 at 900), never enters the header, and the
// first brick row leaves a full passage. Drives the live Game.update loop on seeded boards; the AI planner
// must predict the same ceiling.
(async () => {
    const { Game } = await import('/js/Game.js');
    const { campaignBounds } = await import('/js/campaign-geometry.js');
    const { launchBall } = await import('/js/ball-physics.js');
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const report = {};
    const random = Math.random;
    let seed = 17;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

    async function board(level) {
        seed = 17 + level;
        const game = new Game();
        await game.ready;
        game.audioManager = null;
        await game.levelManager.startAtLevel(level);
        Object.assign(game, { gameState: 'playing', keys: {}, mouseX: null, inputMode: 'keyboard', ballLaunched: true });
        game.aiPlayer.enabled = false;
        return game;
    }
    // Step the live loop; return the highest point any ball reached and the speeds seen.
    function run(game, steps, until = () => false) {
        let top = Infinity, turned = 0;
        const speeds = new Set();
        for (let i = 0; i < steps; i++) {
            const before = game.balls.map(b => b.dy);
            game.update();
            for (const [k, b] of game.balls.entries()) {
                top = Math.min(top, b.y - b.radius);
                speeds.add(Math.hypot(b.dx, b.dy).toFixed(9));
                if (before[k] < 0 && b.dy > 0 && b.y - b.radius < 90 + 1e-6) turned++;
            }
            if (until(game)) break;
        }
        return { top, turned, speeds };
    }
    const one = (game, x, y, angle, extra = {}) => {
        const ball = game.balls[0];
        Object.assign(ball, { x, y, powerShot: false, ...extra });
        launchBall(ball, game.levelManager.ballSpeed, angle);
        game.balls.length = 1;
        return ball;
    };

    try {
        for (const level of [1, 50]) {
            const game = await board(level);
            const lm = game.levelManager;
            const r = game.balls[0].radius;
            const ceiling = campaignBounds(game.canvas).top;
            assert(Math.abs(ceiling - 90) < 1e-9, 'Ceiling ' + ceiling);
            const live = lm.bricks.flat().filter(b => !b.destroyed);
            const firstRow = Math.min(...live.map(b => b.y));
            const gridBottom = Math.max(...live.map(b => b.y + b.height));
            assert(Math.abs(firstRow - 126) < 1e-9 && firstRow - ceiling >= 2 * r + 10, `L${level} first row ${firstRow}`);
            assert(gridBottom <= 540 + 1e-9, `L${level} grid bottom ${gridBottom}`);
            const out = report['L' + level] = { firstRow, gridBottom: +gridBottom.toFixed(3) };

            // Normal ball through the passage to the ceiling and back down, same speed.
            one(game, 450, 108, -0.6);
            let res = run(game, 40, g => g.balls[0].dy > 0);
            assert(Math.abs(res.top - ceiling) < 1e-9 && res.turned === 1, `L${level} normal: top ${res.top}`);
            assert(res.speeds.size === 1, `L${level} normal: speed changed`);

            // Top corners: both axes reflect, the ball stays inside the walls and below the header.
            for (const [x, angle] of [[22, -Math.PI / 4], [878, Math.PI / 4]]) {
                const ball = one(game, x, 106, angle);
                res = run(game, 20, g => g.balls[0].dy > 0);
                assert(res.top >= ceiling - 1e-9 && ball.dy > 0 && Math.sign(ball.dx) === -Math.sign(Math.sin(angle)),
                    `L${level} corner ${x}`);
                assert(ball.x - r >= game.canvas.width * 0.011 - 1e-9 && ball.x + r <= game.canvas.width * 0.989 + 1e-9, `L${level} corner wall`);
                assert(res.speeds.size === 1, `L${level} corner speed`);
            }

            // Moving away while touching: clamp under the ceiling, keep the direction.
            const away = one(game, 450, 95, 0);
            Object.assign(away, { dx: 1, dy: 2 });
            game.update();
            assert(Math.abs(away.y - (ceiling + r)) < 1e-9 && away.dy === 2 && away.dx === 1, `L${level} away: ${away.y} ${away.dy}`);

            // Power shot: up an emptied column, through the first-row brick without bouncing, then the ceiling.
            const cap = lm.bricks.flat().find(b => !b.destroyed && b.y === firstRow && b.type !== 'gate' && !b.glass && b.x > 300);
            for (const b of lm.bricks.flat()) if (b !== cap && Math.abs(b.x - cap.x) < 1) b.destroyed = true;
            const power = one(game, cap.x + cap.width / 2, 600, 0, { powerShot: true });
            res = run(game, 200, () => power.dy > 0);
            assert(cap.destroyed && power.dy > 0 && Math.abs(res.top - ceiling) < 1e-9 && res.turned === 1,
                `L${level} power: top ${res.top}, cap ${cap.destroyed}`);
            assert(res.speeds.size === 1, `L${level} power speed`);

            // Multiball: every ball turns at the ceiling.
            one(game, 450, 300, 0);
            game.presentSystem.spawnBalls(game.balls);
            assert(game.balls.length >= 3, 'Multiball did not spawn');
            game.balls.forEach((b, i) => {
                Object.assign(b, { x: 200 + i * 250, y: 106, powerShot: false });
                launchBall(b, lm.ballSpeed, -0.5 + i * 0.4);
            });
            res = run(game, 30, g => g.balls.every(b => b.dy > 0));
            assert(res.top >= ceiling - 1e-9 && game.balls.every(b => b.dy > 0) && res.turned >= 3, `L${level} multiball`);
            out.multiball = game.balls.length;

            // Ejection from a first-row brick into the passage, then the ceiling: never above it, never stuck.
            const target = lm.bricks.flat().find(b => !b.destroyed && b.y === firstRow && b.type !== 'gate' && b.x > 100);
            const ejected = one(game, target.x + target.width / 2, 106, Math.PI - 0.2);
            res = run(game, 240);
            assert(res.top >= ceiling - 1e-9, `L${level} ejection: top ${res.top}`);
            assert(game.balls.length && Number.isFinite(ejected.x), `L${level} ejection lost the ball`);
            out.ejectionTop = +res.top.toFixed(6);
        }

        // Planner parity: predicted landing equals the live landing for paths that turn at the ceiling.
        // Each path starts from a fresh level 1 with open sky (one live brick in a corner keeps the level in play).
        {
            const game = await board(1);
            const lm = game.levelManager;
            let ceilingPaths = 0, exact = 0;
            for (let k = 0; k < 24; k++) {
                await lm.startAtLevel(1);
                const keep = lm.bricks.flat().filter(b => !b.destroyed).sort((a, b) => a.x - b.x || b.y - a.y)[0];
                for (const b of lm.bricks.flat()) if (b !== keep) b.destroyed = true;
                Object.assign(game, { gameState: 'playing', ballLaunched: true });
                game.lives.lives = 3;
                if (!game.balls.length) game.resetBall();
                const ball = one(game, 120 + k * 28, 640, -0.55 + k * 0.05);
                game.paddle.x = ball.x < 450 ? 760 : 20; // out of the way: land, don't return
                const trace = [];
                const prediction = game.aiPlayer.predictLanding({ ...ball }, trace);
                if (!prediction.landed || prediction.breaks) continue;
                let minY = Infinity;
                for (let i = 1; i < trace.length; i += 2) minY = Math.min(minY, trace[i]);
                if (minY - ball.radius > 90 + 1e-6) continue;
                ceilingPaths++;
                for (let i = 0; i < prediction.steps; i++) game.update();
                if (game.ballLaunched && Math.abs(game.balls[0].x - prediction.x) < 1e-6) exact++;
            }
            assert(ceilingPaths >= 12 && exact === ceilingPaths, `Planner parity ${exact}/${ceilingPaths}`);
            report.plannerParity = `${exact}/${ceilingPaths}`;
        }
    } finally {
        Math.random = random;
    }
    return report;
})();
