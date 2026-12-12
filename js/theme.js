// The Sun Gate art kit (docs/visual-design.md). Plain values and ctx-only painters: safe to import
// without a browser, no DOM access, no image loads. All sizes are 900 × 900 drawing units.

export const palette = Object.freeze({
    deepWater: '#061D21',
    canopy: '#103B38',
    ironwood: '#532F24',
    ironwoodEdge: '#301D1B',
    ironwoodGrain: '#AD7042',
    brass: '#FFD270',
    brassShade: '#BC732B',
    honey: '#FFE7A6',
    pearl: '#FFF5D8',
    jade: '#61E5C1',
    secondary: '#BBD9CD',
    heat: '#FF7958',
    water: '#81DEFF',
    mist: '#D1ACFF',
    glint: '#FFFFFF'
});

export const fonts = Object.freeze({
    display: 'Georgia, serif',
    ui: '"Trebuchet MS", Arial, sans-serif'
});

export const typeScale = Object.freeze({
    secondary: 16, body: 20, action: 24, score: 32, stateTitle: 48, wordmark: 86
});

export const space = Object.freeze({ unit: 4, related: 8, group: 16, inner: 24, section: 40 });

export const motion = Object.freeze({ crestSettle: 220, press: 80, contact: 100, chips: 160 });

/** Canvas font string, e.g. font(24, 700) or font(48, 700, 'display'). */
export function font(size, weight = 400, family = 'ui') {
    return `${weight} ${size}px ${fonts[family] || family}`;
}

/** Rectangle with 45° cut corners. */
export function cutCornerPath(ctx, x, y, w, h, cut = 8) {
    const c = Math.min(cut, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
}

/** Dark hardwood: cut corners, umber lower lip, honey top line, interrupted grain along the long axis. */
export function drawTimber(ctx, x, y, w, h, { cut = 8, alpha = 1, grain = true } = {}) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    cutCornerPath(ctx, x, y + 3, w, h, cut);
    ctx.fillStyle = palette.ironwoodEdge;
    ctx.fill();
    cutCornerPath(ctx, x, y, w, h - 3, cut);
    ctx.fillStyle = palette.ironwood;
    ctx.fill();
    ctx.clip();
    if (grain) {
        ctx.strokeStyle = palette.ironwoodGrain;
        ctx.globalAlpha *= 0.32;
        ctx.lineWidth = 1;
        const horizontal = w >= h;
        const across = horizontal ? h : w;
        const along = horizontal ? w : h;
        for (let i = 1, lane = 6; lane < across - 4; i++, lane += 7) {
            // Deterministic, interrupted strokes: no texture randomness.
            let pos = ((i * 37) % 23) + 6;
            while (pos < along - 12) {
                const len = 18 + ((i * 13 + pos) % 29);
                ctx.beginPath();
                if (horizontal) { ctx.moveTo(x + pos, y + lane); ctx.lineTo(x + Math.min(pos + len, w - 6), y + lane); }
                else { ctx.moveTo(x + lane, y + pos); ctx.lineTo(x + lane, y + Math.min(pos + len, h - 6)); }
                ctx.stroke();
                pos += len + 10 + ((i * 7 + pos) % 17);
            }
        }
        ctx.globalAlpha /= 0.32;
    }
    ctx.fillStyle = palette.honey;
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(x + cut, y + 1, w - cut * 2, 1);
    ctx.restore();
}

/** Small inset jade rhombus used to pin joints. */
export function drawPin(ctx, x, y, r = 4) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fillStyle = palette.deepWater;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - r + 1.5); ctx.lineTo(x + r - 1.5, y); ctx.lineTo(x, y + r - 1.5); ctx.lineTo(x - r + 1.5, y);
    ctx.closePath();
    ctx.fillStyle = palette.jade;
    ctx.fill();
    ctx.restore();
}

/**
 * The crest: a brass sun with eight rays, split by a jade leaf on the diagonal.
 * `size` is the outer ray radius. `unfurl` 0..1 lengthens the rays and adds the victory halo.
 */
export function drawCrest(ctx, x, y, size, { unfurl = 0 } = {}) {
    const disc = size * 0.56;
    const reach = size * (0.86 + 0.14 * unfurl);
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';

    if (unfurl > 0) {
        ctx.strokeStyle = palette.brass;
        ctx.globalAlpha = 0.5 * unfurl;
        ctx.lineWidth = Math.max(1, size * 0.03);
        for (let i = 0; i < 8; i++) {
            const a = (i + 0.5) * Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * disc * 1.18, Math.sin(a) * disc * 1.18);
            ctx.lineTo(Math.cos(a) * reach * 1.25, Math.sin(a) * reach * 1.25);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    // Eight rays: dark keyline, brass shade, then brass face on the upper-left half (light from upper left).
    const rays = () => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4 - Math.PI / 2;
            const half = Math.PI / 13;
            ctx.moveTo(Math.cos(a - half) * disc * 0.9, Math.sin(a - half) * disc * 0.9);
            ctx.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
            ctx.lineTo(Math.cos(a + half) * disc * 0.9, Math.sin(a + half) * disc * 0.9);
            ctx.closePath();
        }
    };
    rays();
    ctx.strokeStyle = palette.deepWater;
    ctx.lineWidth = Math.max(2, size * 0.1);
    ctx.stroke();
    ctx.fillStyle = palette.brassShade;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-reach * 1.2, reach * 1.2);
    ctx.lineTo(reach * 1.2, -reach * 1.2);
    ctx.lineTo(-reach * 1.2, -reach * 1.2);
    ctx.closePath();
    ctx.clip();
    rays();
    ctx.fillStyle = palette.brass;
    ctx.fill();
    ctx.restore();

    // Disc.
    ctx.beginPath();
    ctx.arc(0, 0, disc, 0, Math.PI * 2);
    ctx.fillStyle = palette.deepWater;
    ctx.fill();
    const face = ctx.createLinearGradient(-disc, -disc, disc, disc);
    face.addColorStop(0, palette.honey);
    face.addColorStop(0.45, palette.brass);
    face.addColorStop(1, palette.brassShade);
    ctx.beginPath();
    ctx.arc(0, 0, disc - Math.max(1.5, size * 0.06), 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();

    // Jade leaf across the disc, lower-left to upper-right, with a diagonal vein.
    const L = disc * 1.02;
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.quadraticCurveTo(0, -disc * 0.62, L, 0);
    ctx.quadraticCurveTo(0, disc * 0.62, -L, 0);
    ctx.closePath();
    ctx.fillStyle = palette.deepWater;
    ctx.fill();
    ctx.beginPath();
    const l = L - Math.max(1.5, size * 0.07);
    ctx.moveTo(-l, 0);
    ctx.quadraticCurveTo(0, -disc * 0.5, l, 0);
    ctx.quadraticCurveTo(0, disc * 0.5, -l, 0);
    ctx.closePath();
    const leaf = ctx.createLinearGradient(0, -disc * 0.5, 0, disc * 0.5);
    leaf.addColorStop(0, '#9BF3DA');
    leaf.addColorStop(0.5, palette.jade);
    leaf.addColorStop(1, '#2B9C84');
    ctx.fillStyle = leaf;
    ctx.fill();
    ctx.strokeStyle = palette.canopy;
    ctx.lineWidth = Math.max(1, size * 0.035);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-l * 0.92, 0);
    ctx.lineTo(l * 0.85, 0);
    for (let k = -2; k <= 2; k++) {
        if (!k) continue;
        const sx = k * l * 0.26;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + l * 0.2, -disc * 0.2);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + l * 0.2, disc * 0.2);
    }
    ctx.stroke();
    ctx.restore();
    ctx.restore();
}

/**
 * Drawn gift symbols, repeated on the falling charm, the timer rail and in settings.
 * Keys match PRESENT_TYPES. Draws centered at (x, y) inside a `size` square with a single ink color.
 */
export function drawGiftSymbol(ctx, type, x, y, size, color = palette.pearl) {
    const s = size / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, size * 0.12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (type) {
        case 'EXPAND_PADDLE': { // opposed arrows
            ctx.beginPath();
            ctx.moveTo(-s * 0.9, 0); ctx.lineTo(s * 0.9, 0);
            ctx.moveTo(-s * 0.45, -s * 0.45); ctx.lineTo(-s * 0.9, 0); ctx.lineTo(-s * 0.45, s * 0.45);
            ctx.moveTo(s * 0.45, -s * 0.45); ctx.lineTo(s * 0.9, 0); ctx.lineTo(s * 0.45, s * 0.45);
            ctx.stroke();
            break;
        }
        case 'ENERGY_BOOST': { // bolt
            ctx.beginPath();
            ctx.moveTo(s * 0.2, -s * 0.95); ctx.lineTo(-s * 0.55, s * 0.1); ctx.lineTo(-s * 0.02, s * 0.1);
            ctx.lineTo(-s * 0.2, s * 0.95); ctx.lineTo(s * 0.55, -s * 0.12); ctx.lineTo(s * 0.04, -s * 0.12);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'SHIELD': {
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.9);
            ctx.lineTo(s * 0.75, -s * 0.6);
            ctx.quadraticCurveTo(s * 0.7, s * 0.45, 0, s * 0.92);
            ctx.quadraticCurveTo(-s * 0.7, s * 0.45, -s * 0.75, -s * 0.6);
            ctx.closePath();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.5); ctx.lineTo(0, s * 0.55);
            ctx.stroke();
            break;
        }
        case 'MULTI_BALL': { // three pearls
            const r = s * 0.34;
            for (const [px, py] of [[0, -s * 0.42], [-s * 0.5, s * 0.42], [s * 0.5, s * 0.42]]) {
                ctx.beginPath();
                ctx.arc(px, py, r, 0, Math.PI * 2);
                ctx.fill();
            }
            break;
        }
        case 'POWER_SHOT': { // burst
            ctx.beginPath();
            for (let i = 0; i < 16; i++) {
                const a = i * Math.PI / 8 - Math.PI / 2;
                const r = i % 2 ? s * 0.42 : s * 0.95;
                ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'BONUS_POINTS': { // star
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = i * Math.PI / 5 - Math.PI / 2;
                const r = i % 2 ? s * 0.4 : s * 0.95;
                ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'ENERGY_FREE': { // infinity loop
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(s * 0.35, -s * 0.6, s * 0.95, -s * 0.5, s * 0.95, 0);
            ctx.bezierCurveTo(s * 0.95, s * 0.5, s * 0.35, s * 0.6, 0, 0);
            ctx.bezierCurveTo(-s * 0.35, -s * 0.6, -s * 0.95, -s * 0.5, -s * 0.95, 0);
            ctx.bezierCurveTo(-s * 0.95, s * 0.5, -s * 0.35, s * 0.6, 0, 0);
            ctx.stroke();
            break;
        }
        case 'SLOW_BALL': { // hourglass
            ctx.beginPath();
            ctx.moveTo(-s * 0.6, -s * 0.9); ctx.lineTo(s * 0.6, -s * 0.9);
            ctx.lineTo(0, 0);
            ctx.lineTo(s * 0.6, s * 0.9); ctx.lineTo(-s * 0.6, s * 0.9);
            ctx.lineTo(0, 0);
            ctx.closePath();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-s * 0.32, s * 0.9); ctx.lineTo(0, s * 0.45); ctx.lineTo(s * 0.32, s * 0.9);
            ctx.closePath();
            ctx.fill();
            break;
        }
        default: {
            ctx.beginPath();
            ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

/** Enamel behind each drawn gift symbol: the existing type hues, deepened so pearl ink reads at 4.5:1. */
export const giftEnamel = Object.freeze({
    MULTI_BALL: '#1F5FA8',
    EXPAND_PADDLE: '#2B744A',
    SLOW_BALL: '#6E3A9A',
    POWER_SHOT: '#A84D17',
    SHIELD: '#11707F',
    BONUS_POINTS: '#A6362D',
    ENERGY_BOOST: '#1B67A0',
    ENERGY_FREE: '#42701D'
});

/** Cut-corner enamel charm with a brass rim and the drawn symbol, centered at (x, y) in a `size` square. */
export function drawGiftCharm(ctx, type, x, y, size) {
    const h = size / 2;
    const cut = size * 0.22;
    ctx.save();
    cutCornerPath(ctx, x - h, y - h, size, size, cut);
    ctx.fillStyle = palette.deepWater;
    ctx.fill();
    const rim = Math.max(1.5, size * 0.07);
    cutCornerPath(ctx, x - h + rim * 0.5, y - h + rim * 0.5, size - rim, size - rim, cut - rim * 0.2);
    const brass = ctx.createLinearGradient(x - h, y - h, x + h, y + h);
    brass.addColorStop(0, palette.honey);
    brass.addColorStop(0.5, palette.brass);
    brass.addColorStop(1, palette.brassShade);
    ctx.fillStyle = brass;
    ctx.fill();
    const inner = size - rim * 3;
    cutCornerPath(ctx, x - inner / 2, y - inner / 2, inner, inner, cut - rim * 0.6);
    ctx.fillStyle = giftEnamel[type] || palette.canopy;
    ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = palette.glint;
    ctx.fillRect(x - inner / 2 + rim, y - inner / 2 + rim * 0.6, inner - rim * 2, Math.max(1, rim * 0.5));
    ctx.globalAlpha = 1;
    drawGiftSymbol(ctx, type, x, y, inner * 0.62, palette.pearl);
    ctx.restore();
}
