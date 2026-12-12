// Brick variants: four authored, visibly different faces per campaign brick type, chosen per slot (level, row,
// column) without RNG, cached in a bounded sprite cache, with gift, damage, hit counts, hardening, reveal and
// gate cues drawn above every style.
(async () => {
    const { Game } = await import('/js/Game.js');
    const { Brick } = await import('/js/Brick.js');
    const art = await import('/js/brick-art.js');
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const report = {};
    const random = Math.random;
    let seed = 23;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    await art.brickAtlas().decode().catch(() => {});
    const rowsOf = (g, r, c) => Array.from({ length: r }, (_, i) => g.slice(i * c, (i + 1) * c).join(''));

    try {
        // 1. Exact, stable selection with no RNG.
        let calls = 0;
        const seeded = Math.random;
        Math.random = () => { calls++; return seeded(); };
        const small = art.variantGrid(1, 6, 8), deep = art.variantGrid(50, 4, 20);
        assert(calls === 0, 'variantGrid must not use Math.random');
        Math.random = seeded;
        assert(JSON.stringify(rowsOf(small, 6, 8)) === JSON.stringify(['02010203', '10202012', '23131320', '01023231', '32301323', '01020212']), 'L1 6×8 golden variants');
        assert(JSON.stringify(rowsOf(deep, 4, 20)) === JSON.stringify(['02130131030103203230', '13202313121320312323', '31030121232012101010', '02312303021230213203']), 'L50 golden variants');
        assert(art.variantGrid(50, 4, 20).join('') === deep.join(''), 'repeatable');

        const game = new Game();
        await game.ready;
        game.audioManager = null;
        const fallback = Brick.prototype.draw3DBrick;
        let fallbacks = 0;
        Brick.prototype.draw3DBrick = function () { fallbacks++; };
        const scratch = Object.assign(document.createElement('canvas'), { width: 900, height: 900 }).getContext('2d');
        const shares = [];
        for (let level = 1; level <= game.levelManager.maxLevel; level++) {
            await game.levelManager.startAtLevel(level);
            const cols = game.levelManager.bricks, columns = cols.length, rows = cols[0].length;
            const grid = art.variantGrid(level, rows, columns);
            const counts = [0, 0, 0, 0];
            for (let c = 0; c < columns; c++) {
                for (let r = 0; r < rows; r++) {
                    const v = cols[c][r].variant;
                    assert(v === grid[r * columns + c], `L${level} slot ${r},${c} variant`);
                    if (c) assert(v !== cols[c - 1][r].variant, `L${level} run at ${r},${c}`);
                    if (r) assert(v !== cols[c][r - 1].variant, `L${level} column run at ${r},${c}`);
                    counts[v]++;
                }
            }
            for (let r = 1; r < rows; r++) assert(grid.slice(r * columns, (r + 1) * columns).join('') !== grid.slice((r - 1) * columns, r * columns).join(''), `L${level} repeated row`);
            for (let r = 2; r < rows; r++) assert(grid.slice(r * columns, (r + 1) * columns).join('') !== grid.slice((r - 2) * columns, (r - 1) * columns).join(''), `L${level} checkerboard rows`);
            const total = rows * columns;
            shares.push(...counts.map(n => n / total));
            if (rows * columns >= 40) assert(counts.every(n => n / total > 0.12 && n / total < 0.4), `L${level} mix ${counts}`);
            for (const tile of cols.flat()) tile.draw(scratch);
            assert(art.faceCacheSize() <= 320, 'bounded face cache');
        }
        Brick.prototype.draw3DBrick = fallback;
        assert(fallbacks === 0, `every campaign brick type has authored art (${fallbacks} fallbacks)`);
        report.variantShare = [Math.min(...shares).toFixed(2), Math.max(...shares).toFixed(2)];

        // Restarting a level gives the same variants; play state never changes them.
        await game.levelManager.startAtLevel(50);
        const first = game.levelManager.bricks.flat().map(b => b.variant).join('');
        await game.levelManager.startAtLevel(50);
        assert(game.levelManager.bricks.flat().map(b => b.variant).join('') === first, 'L50 variants stable across restarts');

        // 2. Warm frames paint nothing new and stay well inside the bound.
        const tiles = game.levelManager.bricks.flat();
        for (const tile of tiles) tile.draw(scratch);
        const keys = new Set(tiles.filter(b => !b.destroyed).map(art.faceKey)).size;
        const before = art.facesPainted();
        let rng = 0;
        Math.random = () => { rng++; return seeded(); };
        for (let frame = 0; frame < 120; frame++) for (const tile of tiles) tile.draw(scratch);
        Math.random = seeded;
        assert(art.facesPainted() === before, `warm frames repainted ${art.facesPainted() - before} faces`);
        assert(keys < 320 && art.faceCacheSize() <= 320, `L50 faces ${keys}`);
        assert(rng === 0, 'drawing uses no RNG');
        report.cache = { l50Faces: keys, size: art.faceCacheSize(), paintedAllLevels: before };

        // 3. Visible distinctness at real size: silhouette and structure, not tint.
        const S = 2;
        function face(type, w, h, v, o = {}) {
            const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * S), height: Math.ceil(h * S) });
            const g = c.getContext('2d');
            g.scale(S, S);
            const b = new Brick(0, 0, w, h, type, 0, o.level ?? 50, { durabilityBonusChance: 0, maxDurability: 2 });
            b.variant = v;
            b.pulsePhase = 0;
            if (o.hp) b.maxDurability = b.currentDurability = o.hp;
            if (o.left) b.currentDurability = o.left;
            if (o.chain) b.chain = true;
            if (o.gift) b.gift = 'EXPAND_PADDLE';
            if (o.revealed) b.revealed = true;
            calls = 0;
            Math.random = () => { calls++; return seeded(); };
            if (o.full) b.draw(g); else art.drawBrickFace(g, b);
            Math.random = seeded;
            assert(calls === 0, `${type} paint uses no RNG`);
            return g.getImageData(0, 0, c.width, c.height).data;
        }
        const luma = d => {
            const out = new Float32Array(d.length / 4);
            let mean = 0;
            for (let i = 0; i < out.length; i++) mean += (out[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) * d[i * 4 + 3] / 255);
            mean /= out.length;
            for (let i = 0; i < out.length; i++) out[i] -= mean;
            return out;
        };
        const sizes = { dense: [39.81, 16.9], wide: [105.525, 20] };
        const types = ['standard', 'metal', 'gold', 'diamond', 'regenerating', 'explosive', 'glass', 'hardened', 'mist', 'hardenedMist', 'gate', 'switch'];
        const minimum = { silhouette: Infinity, structure: Infinity };
        for (const [name, [w, h]] of Object.entries(sizes)) {
            for (const type of types) {
                for (const chain of type === 'explosive' ? [false, true] : [false]) {
                    const faces = [0, 1, 2, 3].map(v => face(type, w, h, v, { chain, revealed: true }));
                    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
                        let mask = 0, diff = 0;
                        const la = luma(faces[a]), lb = luma(faces[b]);
                        for (let i = 0; i < la.length; i++) {
                            if ((faces[a][i * 4 + 3] > 127) !== (faces[b][i * 4 + 3] > 127)) mask++;
                            diff += Math.abs(la[i] - lb[i]);
                        }
                        diff /= la.length;
                        minimum.silhouette = Math.min(minimum.silhouette, mask);
                        minimum.structure = Math.min(minimum.structure, diff);
                        assert(mask >= 8, `${name} ${type}${chain ? ' chain' : ''} v${a}/v${b} share a silhouette (${mask})`);
                        assert(diff >= 6, `${name} ${type}${chain ? ' chain' : ''} v${a}/v${b} too similar (${diff.toFixed(1)})`);
                    }
                }
            }
        }
        report.distinct = { silhouettePx: minimum.silhouette, structure: +minimum.structure.toFixed(1) };

        // 4. State cues stay readable above every style.
        const cream = d => { let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 245 && d[i + 1] > 235 && d[i + 2] > 200 && d[i + 3] > 200) n++; return n; };
        const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 60) n++; return n; };
        const at = (d, w, x, y) => { const i = (Math.round(y * S) * Math.ceil(w * S) + Math.round(x * S)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
        const banner = { chain: Infinity, ordinary: 0 };
        for (const [name, [w, h]] of Object.entries(sizes)) {
            for (let v = 0; v < 4; v++) {
                // Chain TNT always carries its cream banner; ordinary bundles never do.
                banner.chain = Math.min(banner.chain, cream(face('explosive', w, h, v, { chain: true })));
                banner.ordinary = Math.max(banner.ordinary, cream(face('explosive', w, h, v)));
                // Gift leaf: brass on the leaf blade (just off the vein) on every style.
                for (const type of ['standard', 'metal', 'regenerating']) {
                    const [r, g, b] = at(face(type, w, h, v, { gift: true }), w, w * 0.45 + h * 0.07, h * 0.63);
                    assert(r > 220 && g > 180 && b < 160, `${name} ${type} v${v} gift leaf hidden (${r},${g},${b})`);
                }
                // Hit counter and damage chip sit above the face.
                for (const type of ['standard', 'metal', 'gold', 'diamond', 'regenerating', 'explosive']) {
                    const full = face(type, w, h, v, { hp: 3, full: true });
                    const sw = Math.max(9, Math.min(Math.round(h * 0.95), Math.round(w * 0.38)));
                    const [r, g, b] = at(full, w, w - sw - 1, 2.5);
                    assert(r < 20 && g < 40 && b < 45, `${name} ${type} v${v} hit counter covered (${r},${g},${b})`);
                    const hurt = face(type, w, h, v, { hp: 3, left: 1, full: true });
                    assert(differ(full, hurt) > 20, `${name} ${type} v${v} damage not visible`);
                    const [cr, cg, cb] = at(hurt, w, 5.5, 1);
                    assert(cr < 60 && cg < 75 && cb < 75, `${name} ${type} v${v} damage chip covered (${cr},${cg},${cb})`);
                }
                // Reinforced and hardened panes lose their inner frame on the first hit; mist changes when revealed.
                for (const type of ['hardened', 'hardenedMist']) {
                    assert(differ(face(type, w, h, v, { revealed: true }), face(type, w, h, v, { revealed: true, left: 1 })) > 30, `${name} ${type} v${v} hardening cue`);
                }
                for (const type of ['mist', 'hardenedMist']) {
                    assert(differ(face(type, w, h, v), face(type, w, h, v, { revealed: true })) > 60, `${name} ${type} v${v} reveal cue`);
                }
            }
        }
        assert(banner.chain >= 30 && banner.ordinary <= 6, `TNT banner chain ${banner.chain} / ordinary ${banner.ordinary}`);
        report.tntBannerPx = banner;

        // Gates and the switch that opens them share one sun mark per board, whatever their slot variants.
        for (const level of [7, 10, 50]) {
            await game.levelManager.startAtLevel(level);
            const suns = new Set(game.levelManager.bricks.flat().filter(b => b.type === 'gate' || b.type === 'switch').map(b => art.faceKey(b).split('|').pop()));
            assert(suns.size === 1, `L${level} gate and switch suns match (${[...suns]})`);
        }
    } finally {
        Math.random = random;
    }
    return report;
})();
