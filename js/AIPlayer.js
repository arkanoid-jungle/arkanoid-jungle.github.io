import { planPaddle, steer, simulate, brickIndex } from './ai-planner.js';

/**
 * AI player. Plans from what is on screen and drives the paddle with the same keys,
 * acceleration, energy drain and walls as a keyboard player.
 */
export class AIPlayer {
    constructor(game) {
        this.game = game;
        this.paddle = game.paddle;
        this.enabled = false;
        this.debugMode = false;

        // Mode settings used by the 1-5 keys and AutoTester.
        this.config = {
            aggressiveMode: true, // aim returns at bricks; false returns from the paddle centre
            presentPriority: 1, // 0 ignores gifts; higher accepts tighter detours
            maxSpeed: 10 // AI top paddle speed; the energy-adjusted player limit always applies
        };

        this.targetPosition = null;
        this.plan = null;
        this.planMemo = {};
        this.resetStats();
    }

    syncPaddle() {
        this.paddle = this.game?.paddle || this.paddle;
        return this.paddle;
    }

    toggle(enabled = null) {
        const was = this.enabled;
        this.enabled = enabled !== null ? enabled : !this.enabled;
        if (this.enabled && !was) this.rebase();
        console.log(this.enabled ? 'AI Player ENABLED' : 'AI Player DISABLED - Manual control');
        return this.enabled;
    }

    // One decision per simulation step, from live state, so a brick hit or blast never leaves a stale landing.
    update() {
        if (!this.enabled || this.game.gameState !== 'playing' || !this.syncPaddle()) return;

        if (!this.game.ballLaunched) this.game.tryServe();
        this.stats.totalDecisions++;
        if (!this.game.balls?.length) return;

        const { aggressiveMode, presentPriority, maxSpeed } = this.config;
        this.plan = planPaddle(this.game, this.planMemo, {
            aim: aggressiveMode,
            giftMargin: presentPriority > 0 ? 8 + 40 * Math.max(0, 1 - presentPriority) : Infinity,
            cap: maxSpeed
        });
        this.targetPosition = this.plan.target;
        this.pressKeys(steer(this.paddle, this.plan.target, maxSpeed));
    }

    // Same input path as a keyboard player: energy effects, then one key or none.
    pressKeys(direction) {
        const paddle = this.syncPaddle();
        if (!paddle) return;
        paddle.applyEnergyEffects(this.game.energySystem);
        paddle.update(direction < 0, direction > 0, this.game.energySystem, this.game.canvas.width);
    }

    // Live landing prediction for one ball, including visible brick contacts and fields.
    predictLanding(ball, trace = null) {
        const { canvas, paddle, levelManager } = this.game;
        return simulate(ball, { canvas, field: levelManager.specials?.field, paddleY: paddle.y,
            index: brickIndex(levelManager), trace });
    }

    // Game calls this after every tick while the AI is on, so final misses and final breaks are counted.
    // Counts returns, planned-angle returns, lost balls, gifts and breaks.
    observe() {
        const game = this.game;
        const paddle = this.syncPaddle();
        if (!paddle) return;
        const seen = this.seen;
        for (const ball of game.balls) {
            const before = seen.dy.get(ball);
            if (before > 0 && ball.dy < 0 && ball.y > paddle.y - 40) {
                this.stats.ballsSaved++;
                const offset = (ball.x - paddle.x - paddle.width / 2) / (paddle.width / 2);
                if (this.plan?.aim && Math.abs(offset - this.plan.aim.aim) < 0.1) this.stats.perfectHits++;
            }
            seen.dy.set(ball, ball.dy);
        }
        const lives = game.lives?.lives ?? 0;
        if (seen.lives !== null && lives < seen.lives) this.stats.ballsLost += seen.lives - lives;
        seen.lives = lives;
        const caught = game.presentSystem?.stats?.presentsCaught ?? 0;
        this.stats.presentsCollected += caught >= seen.caught ? caught - seen.caught : caught;
        seen.caught = caught;
        // The counter restarts at zero when the next level loads.
        const broken = game.levelManager?.bricksDestroyed ?? 0;
        this.stats.bricksDestroyed += broken >= seen.broken ? broken - seen.broken : broken;
        seen.broken = broken;
        const returns = this.stats.ballsSaved + this.stats.ballsLost;
        this.stats.accuracy = returns ? this.stats.ballsSaved / returns : 0;
    }

    getPerformanceReport() {
        return { enabled: this.enabled, stats: { ...this.stats }, config: { ...this.config }, lastPlan: this.plan?.reason ?? null };
    }

    resetStats() {
        this.stats = {
            ballsSaved: 0,
            ballsLost: 0,
            presentsCollected: 0,
            bricksDestroyed: 0,
            perfectHits: 0,
            totalDecisions: 0,
            accuracy: 0
        };
        this.rebase();
    }

    // Start counting from the current game state, so play while the AI was off is not credited to it.
    rebase() {
        this.seen = {
            dy: new WeakMap(),
            lives: this.game?.lives?.lives ?? null,
            caught: this.game?.presentSystem?.stats?.presentsCaught ?? 0,
            broken: this.game?.levelManager?.bricksDestroyed ?? 0
        };
    }

    setConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.planMemo = {};
    }

    toggleDebug() {
        this.debugMode = !this.debugMode;
        console.log(`AI Debug Mode: ${this.debugMode ? 'ON' : 'OFF'}`);
        return this.debugMode;
    }

    // Overlay of the live plan: predicted path to the paddle line, landing, chosen centre and reason.
    drawDebug(ctx) {
        if (!this.debugMode || !this.enabled || !this.syncPaddle() || !this.plan) return;
        const { landing, target, reason, aim } = this.plan;
        ctx.save();
        if (landing?.ball) {
            const trace = [];
            this.predictLanding(landing.ball, trace);
            ctx.strokeStyle = 'rgba(255, 235, 59, 0.8)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(landing.ball.x, landing.ball.y);
            for (let i = 0; i < trace.length; i += 2) ctx.lineTo(trace[i], trace[i + 1]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#ffeb3b';
            ctx.beginPath();
            ctx.arc(landing.x, this.paddle.y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.strokeStyle = reason === 'gift' ? '#ff80ab' : '#69f0ae';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(target, this.paddle.y - 18);
        ctx.lineTo(target, this.paddle.y + this.paddle.height + 6);
        ctx.stroke();

        const lines = [
            `AI ${reason}${landing ? ` · lands in ${landing.steps}` : ''}`,
            aim ? `aim ${aim.aim.toFixed(2)} · next break ${aim.broke ? aim.steps : 'none'}` : 'aim -',
            `saved ${this.stats.ballsSaved} · lost ${this.stats.ballsLost} · gifts ${this.stats.presentsCollected}`,
            `energy ${(this.game.energySystem.getEnergyPercentage() * 100).toFixed(0)}% · x${this.game.energySystem.getSpeedMultiplier().toFixed(2)}`
        ];
        ctx.font = '13px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(12, 60, 300, lines.length * 17 + 8);
        ctx.fillStyle = '#e0f2f1';
        lines.forEach((line, i) => ctx.fillText(line, 18, 78 + i * 17));
        ctx.restore();
    }

    destroy() {
        this.enabled = false;
        this.plan = null;
    }
}
