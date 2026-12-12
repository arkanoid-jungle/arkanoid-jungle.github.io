// Brick glow rendering: no live shadow blur on bricks, a bounded sprite cache, and the same pixels as the
// original blurred effects at the cached blur steps.
(async () => {
    const { Game } = await import('/js/Game.js');
    const { Brick } = await import('/js/Brick.js');
    const glow = await import('/js/glow-cache.js');
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const report = {};
    const canvas = (w = 900, h = 900) => Object.assign(document.createElement('canvas'), { width: w, height: h });

    // The same effect code drawn with live shadow blur, with an optional blur rule. The visual reference.
    function original(ctx, b, blurRule = (blur) => blur) {
        ctx.save();
        if (b.type === 'explosive') {
            const p = Math.sin(b.pulsePhase * 1.5) * 0.25 + 0.65;
            ctx.shadowColor = '#FF5A2E';
            ctx.shadowBlur = blurRule(10 * p, 10);
            ctx.strokeStyle = '#FF7958';
            ctx.lineWidth = 2;
            ctx.globalAlpha = p;
            ctx.strokeRect(b.x - 1, b.y - 1, b.width + 2, b.height + 2);
        } else if (b.type === 'diamond' && b.sparkle) {
            const s = Math.sin(b.pulsePhase * 2) * 0.25 + 0.6;
            ctx.shadowColor = '#81DEFF';
            ctx.shadowBlur = blurRule(8 * s, 8);
            ctx.strokeStyle = '#81DEFF';
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = s * 0.8;
            ctx.strokeRect(b.x - 1, b.y - 1, b.width + 2, b.height + 2);
        }
        if (b.durabilityBonus > 0) {
            const q = Math.sin(b.pulsePhase * 0.8) * 0.15 + 0.4;
            ctx.shadowColor = '#FFD270';
            ctx.shadowBlur = blurRule(6 * q, 6);
            ctx.strokeStyle = '#FFD270';
            ctx.lineWidth = 1;
            ctx.globalAlpha = q;
            ctx.strokeRect(b.x, b.y, b.width, b.height);
        }
        ctx.restore();
    }
    const compare = (a, b) => {
        const x = a.getContext('2d').getImageData(0, 0, a.width, a.height).data;
        const y = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
        // Compare premultiplied colour: RGB at alpha 1/255 carries no visible information.
        let sum = 0, max = 0, lit = 0;
        for (let i = 0; i < x.length; i += 4) {
            for (let c = 0; c < 4; c++) {
                const d = c === 3 ? Math.abs(x[i + 3] - y[i + 3])
                    : Math.abs(x[i + c] * x[i + 3] - y[i + c] * y[i + 3]) / 255;
                sum += d;
                if (d > max) max = d;
            }
            if (x[i + 3] || y[i + 3]) lit++;
        }
        return { mean: sum / x.length, max, lit };
    };

    // Same pixels as live-blurred effect code at each cached blur step.
    {
        const worst = { quantized: 0, quantizedMax: 0, continuous: 0 };
        const cases = [['explosive', 0], ['diamond', 0], ['metal', 2], ['diamond', 1]];
        for (const [type, bonus] of cases) {
            let lit = 0;
            for (let phase = 0; phase < 2 * Math.PI; phase += 0.37) {
                const brick = new Brick(60, 50, 34, 25, type, 0, 50, null);
                Object.assign(brick, { pulsePhase: phase, durabilityBonus: bonus });
                const cached = canvas(160, 140), quantized = canvas(160, 140), live = canvas(160, 140);
                brick.drawSpecialEffects(cached.getContext('2d'));
                original(quantized.getContext('2d'), brick, glow.glowBlur);
                original(live.getContext('2d'), brick);
                const q = compare(cached, quantized), c = compare(cached, live);
                lit += q.lit;
                worst.quantized = Math.max(worst.quantized, q.mean);
                worst.quantizedMax = Math.max(worst.quantizedMax, q.max);
                worst.continuous = Math.max(worst.continuous, c.mean);
            }
            assert(lit > 0, 'Effect drew nothing for ' + type);
        }
        // Premultiplied 0-255 units.
        assert(worst.quantized < 0.1 && worst.quantizedMax <= 6, 'Cached glow differs: ' + JSON.stringify(worst));
        assert(worst.continuous < 0.5, 'Blur steps too coarse: ' + JSON.stringify(worst));
        report.pixels = Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(4)]));
    }

    // TNT pulses still move between frames.
    {
        const brick = new Brick(60, 50, 34, 25, 'explosive', 0, 50, null);
        const a = canvas(160, 140), b = canvas(160, 140);
        brick.pulsePhase = 0.3;
        brick.drawSpecialEffects(a.getContext('2d'));
        brick.pulsePhase = 1.4;
        brick.drawSpecialEffects(b.getContext('2d'));
        assert(compare(a, b).mean > 0.1, 'Pulse did not move');
    }

    // A seeded level 50 board draws without live brick blur and reaches a steady cache.
    {
        const random = Math.random;
        let seed = 17;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        let game;
        try {
            game = new Game();
            await game.ready;
            game.audioManager = null;
            await game.levelManager.startAtLevel(50);
        } finally {
            Math.random = random;
        }
        const proto = CanvasRenderingContext2D.prototype;
        const desc = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
        let blurs = 0;
        Object.defineProperty(proto, 'shadowBlur', { configurable: true, get: desc.get,
            set(v) { if (v > 0) blurs++; desc.set.call(this, v); } });
        const ctx = canvas().getContext('2d');
        const bricks = game.levelManager.bricks.flat().filter(b => !b.destroyed);
        const frames = () => { for (let f = 0; f < 200; f++) for (const b of bricks) { b.pulsePhase += 0.05; b.draw(ctx); } };
        try {
            glow.clearGlowCache();
            frames();
            const first = { ...glow.glowStats, size: glow.glowCacheSize(), blurs };
            // Blur runs only while a sprite is created, once per miss, and never on a warm frame.
            assert(first.blurs === first.misses, `Blur outside sprite creation: ${first.blurs} vs ${first.misses}`);
            frames();
            assert(blurs === first.blurs, `Live brick blur ${blurs - first.blurs}`);
            assert(glow.glowStats.misses === first.misses && !glow.glowStats.evictions, 'Cache not steady');
            // Three glow shapes per brick size (TNT rim, crystal rim, bonus rim).
            assert(first.size > 0 && first.size <= 3 * glow.GLOW_STEPS, 'Cache size ' + first.size);
            report.board = { glowing: bricks.filter(b => b.special).length, sprites: first.size,
                hitRate: +(glow.glowStats.hits / (glow.glowStats.hits + glow.glowStats.misses)).toFixed(5) };
        } finally {
            Object.defineProperty(proto, 'shadowBlur', desc);
        }
    }

    // A playing frame: balanced save/restore, no live blur or filter once warm, bounded caches, no painted orb.
    {
        const { drawPlayfield, playfieldCacheSize } = await import('/js/playfield-render.js');
        let seed = 17;
        const random = Math.random;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        let game;
        try {
            game = new Game();
            await game.ready;
            game.audioManager = null;
            await game.levelManager.startAtLevel(50);
            game.gameState = 'playing';
        } finally {
            Math.random = random;
        }
        await game.backImg.decode().catch(() => {});
        const ctx = canvas().getContext('2d');
        const proto = CanvasRenderingContext2D.prototype;
        const blurDesc = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
        const filterDesc = Object.getOwnPropertyDescriptor(proto, 'filter');
        const { save, restore } = proto;
        let depth = 0, blurs = 0, filters = 0;
        drawPlayfield(game, ctx); // cold frame builds the caches
        Object.defineProperty(proto, 'shadowBlur', { configurable: true, get: blurDesc.get,
            set(v) { if (v > 0) blurs++; blurDesc.set.call(this, v); } });
        Object.defineProperty(proto, 'filter', { configurable: true, get: filterDesc.get,
            set(v) { if (v !== 'none') filters++; filterDesc.set.call(this, v); } });
        proto.save = function () { depth++; return save.call(this); };
        proto.restore = function () { depth--; return restore.call(this); };
        try {
            for (let f = 0; f < 60; f++) { game.simulationTime += 1000 / 60; drawPlayfield(game, ctx); }
        } finally {
            Object.defineProperty(proto, 'shadowBlur', blurDesc);
            Object.defineProperty(proto, 'filter', filterDesc);
            Object.assign(proto, { save, restore });
        }
        assert(depth === 0, 'Unbalanced save/restore ' + depth);
        assert(blurs === 0 && filters === 0, `Live blur ${blurs} or filter ${filters} on warm frames`);
        assert(playfieldCacheSize() <= 96, 'Playfield cache ' + playfieldCacheSize());
        // The painting's glass orb sat at about (458, 742): that spot must be no brighter than the pond around it.
        const mean = (x, y, size) => {
            const d = ctx.getImageData(x, y, size, size).data;
            let sum = 0;
            for (let i = 0; i < d.length; i += 4) sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
            return sum / (d.length / 4);
        };
        const bright = +(mean(448, 732, 20) - mean(420, 700, 120)).toFixed(1);
        assert(bright < 12, 'Painted orb still visible: +' + bright + ' over the pond');
        report.playfield = { cache: playfieldCacheSize(), orbOverPond: bright };
    }

    // Serve prompt and clear track geometry on real boards.
    {
        const { servePromptLayout, clearProgress } = await import('/js/playfield-render.js');
        const ctx = canvas().getContext('2d');
        let seed = 17;
        const random = Math.random;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const game = new Game();
        try {
            await game.ready;
            game.audioManager = null;
            const prompt = report.prompt = {};
            for (let level = 1; level <= 50; level++) {
                await game.levelManager.startAtLevel(level);
                const field = game.levelManager.specials?.field;
                if (!field) continue;
                for (const phase of ['initial', 'reserve']) {
                    game.resetBall();
                    Object.assign(game, { gameState: 'playing', keys: {}, mouseX: null });
                    game.lives.lives = 3;
                    if (phase === 'reserve') {
                        // The real loss path: the ball leaves the field, a life is spent, the pearl re-docks.
                        game.ballLaunched = true;
                        Object.assign(game.balls[0], { y: 905, dx: 0, dy: 6 });
                        game.update();
                        assert(game.lives.lives === 2 && !game.ballLaunched, `L${level} re-serve did not dock`);
                    }
                    game.dockBalls();
                    const ball = game.balls[0];
                    for (const compact of [false, true]) {
                        const layout = servePromptLayout(game, ctx, compact);
                        const tag = `L${level} ${phase} ${compact ? 'compact' : 'desktop'}`;
                        // The whole ring (plus 8 units) stays visible.
                        const r = field.radius + 8;
                        const clearOfRing = p => p.y >= field.y + r - 0.5 || p.y + p.height <= field.y - r + 0.5 ||
                            p.x - p.width / 2 >= field.x + r - 0.5 || p.x + p.width / 2 <= field.x - r + 0.5;
                        for (const p of layout.panels) {
                            assert(clearOfRing(p), `${tag}: prompt covers the ring`);
                            assert(p.y >= layout.lane[0] - 0.5 && p.y + p.height <= layout.lane[1] + 0.5, `${tag}: prompt leaves the lane`);
                            assert(p.y + p.height <= ball.y - ball.radius - 11.5, `${tag}: prompt meets the pearl`);
                            assert(p.x - p.width / 2 >= 9.9 && p.x + p.width / 2 <= 890.1, `${tag}: prompt crosses a wall`);
                            assert(p.rows.length && p.rows.every(row => row.h >= (compact ? 26 : 18)), `${tag}: unreadable rows`);
                        }
                        const [a, b] = layout.panels;
                        assert(!b || a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width / 2 <= b.x - b.width / 2 ||
                            b.x + b.width / 2 <= a.x - a.width / 2, `${tag}: panels overlap`);
                        prompt[tag] = layout.panels.map(p => (p.width < 600 ? 'side' : 'full') + '@' + Math.round(p.x)).join('+');
                    }
                }
            }
            // Clear track: a closed gate never counts, a regenerated brick counts again.
            await game.levelManager.startAtLevel(7);
            const lm = game.levelManager;
            const bricks = lm.bricks.flat();
            assert(bricks.some(b => b.type === 'gate' && !b.destroyed), 'Level 7 has no closed gate');
            for (const b of bricks) if (b.type !== 'gate') b.destroyed = true;
            assert(clearProgress(lm) === 1, 'Gates held the track below 100%');
            const sprout = bricks.find(b => b.type !== 'gate');
            sprout.type = 'regenerating';
            sprout.regenerate();
            const after = clearProgress(lm);
            assert(after < 1 && Math.abs(after - (1 - 1 / lm.totalBricks)) < 1e-9, 'Regenerated brick not counted: ' + after);
            report.clearTrack = { totalBricks: lm.totalBricks, afterRegrow: +after.toFixed(4) };
        } finally {
            Math.random = random;
        }
    }

    // The cache is bounded and evicts the oldest sprite.
    {
        glow.clearGlowCache();
        const ctx = canvas(40, 40).getContext('2d');
        for (let w = 1; w <= glow.GLOW_LIMIT + 40; w++) {
            glow.drawGlowShadow(ctx, { kind: 'stroke', width: w, height: 4, lineWidth: 1, glow: '#fff' }, 0, 0, 2, 8);
        }
        assert(glow.glowCacheSize() === glow.GLOW_LIMIT && glow.glowStats.evictions === 40, 'Cache bound');
        glow.clearGlowCache();
    }
    return report;
})();
