// The Sun Gate playfield (docs/visual-design.md): scenery, carved walls, the lintel HUD, live objects, the
// serve prompt and the clear card. Static art is precomposed once into bounded caches. Drawing never
// changes simulation state; the only mutation is the existing draw-time fade of bonus notices.
import { palette, font, cutCornerPath, drawTimber, drawPin, drawCrest, drawGiftCharm } from './theme.js';
import { drawClearCard } from './screens.js';
import { drawField } from './campaign-specials.js';
import { surface, ready, boundedCache, reducedMotion, compactLayout } from './paint-kit.js';
import { Ball } from './Ball.js';
import { CEILING } from './campaign-geometry.js';

const SIZE = 900;
const LINTEL = SIZE * CEILING; // header underside = the ball's ceiling (campaign-geometry.js)

const sprites = boundedCache(96);

// ---------------------------------------------------------------------------------------------
// Scenery and walls: one 900 × 900 sprite, rebuilt only when back.jpg finishes loading.
// ---------------------------------------------------------------------------------------------

let scenery = null;

function sceneryFor(game) {
    const art = ready(game.backImg);
    const wall = game.canvas.width * 0.011;
    const key = `${art}|${wall}`;
    if (scenery?.key === key) return scenery.canvas;
    const canvas = surface(SIZE, SIZE);
    const g = canvas.getContext('2d');
    g.fillStyle = palette.deepWater;
    g.fillRect(0, 0, SIZE, SIZE);
    if (art) {
        const { naturalWidth: w, naturalHeight: h } = game.backImg;
        g.imageSmoothingQuality = 'high';
        // Uniform crop of x and y 3–97%: cuts the baked frame, keeps the sun centred and the lower pond.
        g.drawImage(game.backImg, w * 0.03, h * 0.03, w * 0.94, h * 0.94, 0, 0, SIZE, SIZE);
        hidePaintedOrb(g);
    }
    // Deep-water wash, stronger over the brick bed and the sun.
    g.fillStyle = 'rgba(6, 29, 33, 0.6)';
    g.fillRect(0, 0, SIZE, SIZE);
    const bed = g.createLinearGradient(0, LINTEL, 0, 620);
    bed.addColorStop(0, 'rgba(6, 29, 33, 0.32)');
    bed.addColorStop(0.75, 'rgba(6, 29, 33, 0.18)');
    bed.addColorStop(1, 'rgba(6, 29, 33, 0)');
    g.fillStyle = bed;
    g.fillRect(0, LINTEL, SIZE, 620 - LINTEL);
    const sun = g.createRadialGradient(457, 448, 20, 457, 448, 190);
    sun.addColorStop(0, 'rgba(16, 59, 56, 0.34)');
    sun.addColorStop(1, 'rgba(16, 59, 56, 0)');
    g.fillStyle = sun;
    g.fillRect(250, 250, 420, 400);
    // Quiet paddle lane: the pond stays visible but calm behind the platform.
    const lane = g.createLinearGradient(0, 740, 0, SIZE);
    lane.addColorStop(0, 'rgba(6, 29, 33, 0)');
    lane.addColorStop(0.45, 'rgba(6, 29, 33, 0.45)');
    lane.addColorStop(1, 'rgba(6, 29, 33, 0.6)');
    g.fillStyle = lane;
    g.fillRect(0, 740, SIZE, SIZE - 740);
    drawWallPost(g, 0, wall, 1);
    drawWallPost(g, SIZE - wall, wall, -1);
    scenery = { key, canvas };
    return canvas;
}

/**
 * The painting has a glass orb on a lily pad at about (469, 777) in the cropped field; it reads as a second
 * ball. Cover it with a feathered clone of the pond a little to the left.
 */
function hidePaintedOrb(g) {
    const cx = 469, cy = 777, rx = 112, ry = 70, shift = -170;
    const patch = surface(rx * 2, ry * 2);
    const p = patch.getContext('2d');
    p.drawImage(g.canvas, cx - rx + shift, cy - ry, rx * 2, ry * 2, 0, 0, rx * 2, ry * 2);
    p.globalCompositeOperation = 'destination-in';
    p.translate(rx, ry);
    p.scale(1, ry / rx);
    const mask = p.createRadialGradient(0, 0, 0, 0, 0, rx);
    mask.addColorStop(0, 'rgba(0, 0, 0, 1)');
    mask.addColorStop(0.62, 'rgba(0, 0, 0, 1)');
    mask.addColorStop(1, 'rgba(0, 0, 0, 0)');
    p.fillStyle = mask;
    p.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.drawImage(patch, cx - rx, cy - ry);
}

/** Carved post on the real wall: timber, a continuous inner light seam and spaced lashings. */
function drawWallPost(g, x, w, inward) {
    g.fillStyle = palette.ironwoodEdge;
    g.fillRect(x, 0, w, SIZE);
    g.fillStyle = palette.ironwood;
    g.fillRect(inward > 0 ? x : x + 2, 0, w - 2, SIZE);
    g.strokeStyle = palette.ironwoodGrain;
    g.globalAlpha = 0.35;
    g.lineWidth = 1;
    for (let lane = 0; lane < 2; lane++) {
        const lx = x + 3 + lane * 3.5;
        for (let y = 20 + lane * 37; y < SIZE; y += 70 + lane * 11) {
            g.beginPath();
            g.moveTo(lx, y);
            g.lineTo(lx, y + 28 + (y % 17));
            g.stroke();
        }
    }
    g.globalAlpha = 0.6;
    g.fillStyle = palette.honey;
    g.fillRect(inward > 0 ? x + w - 1 : x, 0, 1, SIZE);
    g.globalAlpha = 1;
    for (let y = 150; y < SIZE - 20; y += 120) {
        g.fillStyle = palette.ironwoodEdge;
        g.fillRect(x, y - 1, w, 10);
        g.strokeStyle = '#9C7A45';
        g.lineWidth = 1.2;
        for (let k = 0; k < 3; k++) {
            g.beginPath();
            g.moveTo(x, y + k * 3);
            g.lineTo(x + w, y + k * 3 + 2);
            g.stroke();
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Lintel HUD: static carving cached per layout, values drawn live on top.
// ---------------------------------------------------------------------------------------------

const INSETS = { left: [16, 252], center: [300, 600], right: [648, 884] };

function lintelFor(compact) {
    return sprites.get(`lintel|${compact}`, () => {
        const canvas = surface(SIZE, LINTEL);
        const g = canvas.getContext('2d');
        drawTimber(g, 0, 0, SIZE, LINTEL - 3, { cut: 0 });
        // Crisp, quiet underside: a lit arris over a dark keyline, exactly at the ceiling.
        g.fillStyle = 'rgba(255, 231, 166, 0.28)';
        g.fillRect(0, LINTEL - 4, SIZE, 1);
        g.fillStyle = palette.deepWater;
        g.fillRect(0, LINTEL - 2, SIZE, 2);
        for (const [x0, x1] of Object.values(INSETS)) {
            cutCornerPath(g, x0, 9, x1 - x0, 68, 6);
            g.fillStyle = 'rgba(6, 29, 33, 0.86)';
            g.fill();
            g.fillStyle = 'rgba(0, 0, 0, 0.35)';
            g.fillRect(x0 + 6, 9, x1 - x0 - 12, 2);
            g.fillStyle = 'rgba(255, 231, 166, 0.22)';
            g.fillRect(x0 + 6, 76, x1 - x0 - 12, 1);
        }
        drawPin(g, 276, 43, 5);
        drawPin(g, 624, 43, 5);
        if (!compact) {
            // Track grooves, labelled outside the fill.
            groove(g, 28, 58, 168, 6);
            groove(g, 664, 58, 152, 6);
        }
        return canvas;
    });
}

function groove(g, x, y, w, h) {
    g.fillStyle = '#020C0E';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255, 231, 166, 0.25)';
    g.fillRect(x, y + h, w, 1);
}

function crestSprite(size) {
    return sprites.get(`crest|${size}`, () => {
        const canvas = surface(size * 2 + 4, size * 2 + 4);
        drawCrest(canvas.getContext('2d'), size + 2, size + 2, size);
        return canvas;
    });
}

function hatchSprite(w, h) {
    return sprites.get(`hatch|${w}|${h}`, () => {
        const canvas = surface(w, h);
        const g = canvas.getContext('2d');
        g.strokeStyle = palette.heat;
        g.lineWidth = 2;
        for (let x = -h; x < w; x += 6) {
            g.beginPath();
            g.moveTo(x, h);
            g.lineTo(x + h, 0);
            g.stroke();
        }
        return canvas;
    });
}

function giftSprite(type, size) {
    return sprites.get(`gift|${type}|${size}`, () => {
        const canvas = surface(size + 2, size + 2);
        drawGiftCharm(canvas.getContext('2d'), type, size / 2 + 1, size / 2 + 1, size);
        return canvas;
    });
}

function leafPath(g, x, y, w, h) {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x - w * 0.1, y - h, x + w / 2, y - h * 0.15);
    g.quadraticCurveTo(x + w * 0.1, y + h * 0.9, x - w / 2, y);
    g.closePath();
}

function leafSprite(full, w, h) {
    return sprites.get(`leaf|${full}|${w}|${h}`, () => {
        const canvas = surface(w + 4, h * 2 + 4);
        const g = canvas.getContext('2d');
        const cx = w / 2 + 2, cy = h + 2;
        leafPath(g, cx, cy, w, h);
        g.fillStyle = '#020C0E';
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = full ? palette.jade : 'rgba(187, 217, 205, 0.45)';
        g.stroke();
        if (full) {
            leafPath(g, cx, cy, w - 4, h - 3);
            g.fillStyle = palette.jade;
            g.fill();
            g.strokeStyle = palette.deepWater;
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(cx - w / 2 + 3, cy);
            g.lineTo(cx + w / 2 - 4, cy - h * 0.2);
            g.stroke();
        }
        return canvas;
    });
}

const digitWidths = new Map();
/** Fixed-width digit cells so the score never jitters. */
function drawTabular(ctx, text, centerX, y, size) {
    let cell = digitWidths.get(size);
    if (!cell) {
        cell = ctx.measureText('0').width;
        digitWidths.set(size, cell);
    }
    const gap = cell * 0.3; // narrow group gap, so 6 475 still reads as one number
    let width = 0;
    for (const ch of text) width += ch === ' ' ? gap : cell;
    let x = centerX - width / 2;
    ctx.textAlign = 'center';
    for (const ch of text) {
        if (ch === ' ') { x += gap; continue; }
        ctx.fillText(ch, x + cell / 2, y);
        x += cell;
    }
    return width;
}

const ENERGY_WORDS = { tired: 'Low · slow', normal: 'Steady', energized: 'Energized', peak: 'Peak', struggling: 'Struggling' };

function activeGifts(game) {
    const fx = game.presentSystem?.activeEffects;
    if (!fx) return [];
    const list = [];
    const timed = (type, effect, stack = 0) => {
        if (effect.duration > 0 && Number.isFinite(effect.duration)) list.push({ type, left: effect.duration, stack });
        else list.push({ type, left: null, stack });
    };
    if (fx.expandedPaddle.level > 0) timed('EXPAND_PADDLE', fx.expandedPaddle, fx.expandedPaddle.level);
    if (fx.slowBall.active) timed('SLOW_BALL', fx.slowBall);
    if (fx.shield.active) timed('SHIELD', fx.shield);
    if (fx.energyBoost.active) timed('ENERGY_BOOST', fx.energyBoost);
    if (fx.energyFree.active) timed('ENERGY_FREE', fx.energyFree);
    const power = game.balls.reduce((n, ball) => n + (ball.powerShot ? 1 : 0), 0);
    if (power) list.push({ type: 'POWER_SHOT', left: null, stack: power > 1 ? power : 0, once: true });
    return list;
}

function drawLintel(game, ctx, compact, board) {
    const lm = game.levelManager;
    ctx.drawImage(lintelFor(compact), 0, 0);
    ctx.textBaseline = 'alphabetic';
    const level = String(lm.currentLevel).padStart(2, '0');
    const progress = clearProgress(lm, board);
    const energyOn = game.energyBar?.enabled !== false;
    const energy = Math.max(0, Math.min(1, game.energySystem.getEnergyPercentage()));
    const tired = game.energySystem.energyState === 'tired';
    const lives = Math.max(0, game.lives.lives);

    if (compact) {
        // Phone scale: level, score, lives and two distinct meters with large compact values.
        ctx.fillStyle = palette.secondary;
        ctx.font = font(26, 700);
        ctx.textAlign = 'left';
        ctx.fillText('L', 30, 50);
        ctx.fillStyle = palette.pearl;
        ctx.font = font(40, 700);
        ctx.fillText(level, 48, 52);
        ctx.fillStyle = palette.brass;
        ctx.font = font(30, 700);
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(progress * 100) + '%', 240, 52);
        meter(ctx, 28, 62, 212, 8, progress, palette.brass, false);
    } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = palette.secondary;
        ctx.font = font(16, 400);
        ctx.fillText('Level', 28, 38);
        ctx.fillStyle = palette.pearl;
        ctx.font = font(28, 700);
        ctx.fillText(level, 74, 40);
        ctx.fillStyle = palette.secondary;
        ctx.font = font(16, 400);
        ctx.fillText('/ ' + lm.maxLevel, 114, 38);
        meter(ctx, 28, 58, 168, 6, progress, palette.brass, false);
        ctx.fillStyle = palette.brass;
        ctx.font = font(16, 700);
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(progress * 100) + '%', 242, 65);
    }

    // Score centred on x = 450 with the crest beside it.
    const scoreSize = compact ? 40 : 32;
    ctx.font = font(scoreSize, 700);
    ctx.fillStyle = palette.pearl;
    const score = String(game.score.score).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const width = drawTabular(ctx, score, 450, compact ? 50 : 45, scoreSize);
    const crest = compact ? 15 : 13;
    ctx.drawImage(crestSprite(crest), 450 - width / 2 - crest * 2 - 12, (compact ? 36 : 33) - crest - 2);

    // Lives as leaf inlays, then energy.
    const leafW = compact ? 34 : 22, leafH = compact ? 13 : 9;
    if (lives <= 5) {
        const slots = Math.max(3, lives);
        for (let i = 0; i < slots; i++) {
            ctx.drawImage(leafSprite(i < lives, leafW, leafH), 660 + i * (leafW + 6), (compact ? 38 : 31) - leafH - 2);
        }
    } else {
        ctx.drawImage(leafSprite(true, leafW, leafH), 660, (compact ? 38 : 31) - leafH - 2);
        ctx.fillStyle = palette.pearl;
        ctx.font = font(compact ? 30 : 20, 700);
        ctx.textAlign = 'left';
        ctx.fillText('× ' + lives, 668 + leafW, compact ? 48 : 38);
    }
    if (energyOn) {
        const color = tired ? palette.heat : palette.jade;
        if (compact) {
            ctx.fillStyle = color;
            ctx.font = font(30, 700);
            ctx.textAlign = 'right';
            ctx.fillText(Math.round(energy * 100) + '%', 872, 52);
            meter(ctx, 660, 62, 212, 8, energy, color, tired);
        } else {
            ctx.fillStyle = tired ? palette.heat : palette.secondary;
            ctx.font = font(16, tired ? 700 : 400);
            ctx.textAlign = 'right';
            ctx.fillText(ENERGY_WORDS[game.energySystem.energyState] || 'Energy', 872, 38);
            meter(ctx, 664, 58, 152, 6, energy, color, tired);
            ctx.fillStyle = color;
            ctx.font = font(16, 700);
            ctx.fillText(Math.round(energy * 100) + '%', 872, 65);
        }
    }
    drawGiftRail(game, ctx, compact);
}

function meter(ctx, x, y, w, h, value, color, hatch) {
    if (hatch) {
        ctx.fillStyle = '#020C0E';
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.45;
        ctx.drawImage(hatchSprite(w, h), x, y);
        ctx.globalAlpha = 1;
    } else if (h > 6) {
        ctx.fillStyle = '#020C0E';
        ctx.fillRect(x, y, w, h);
    }
    if (value > 0) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, Math.max(1, w * value), h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(x, y, Math.max(1, w * value), 1);
    }
}

function drawGiftRail(game, ctx, compact) {
    const gifts = activeGifts(game);
    if (!gifts.length) return;
    const size = compact ? 22 : 18;
    const slot = compact ? 34 : 64;
    let x = 450 - (gifts.length * slot) / 2;
    const y = compact ? 66 : 54;
    ctx.textAlign = 'left';
    ctx.font = font(compact ? 18 : 14, 700);
    for (const gift of gifts) {
        ctx.drawImage(giftSprite(gift.type, size), x, y);
        if (!compact) {
            ctx.fillStyle = gift.once ? palette.brass : palette.pearl;
            const label = (gift.stack > 1 ? '×' + gift.stack + ' ' : '')
                + (gift.left != null ? Math.ceil(gift.left / 1000) + 's' : gift.once ? 'once' : '');
            ctx.fillText(label, x + size + 4, y + size - 4);
        } else if (gift.stack > 1) {
            ctx.fillStyle = palette.brass;
            ctx.fillText('×' + gift.stack, x + size + 1, y + size - 2);
        }
        x += slot;
    }
}

// ---------------------------------------------------------------------------------------------
// Live objects: pearl, platform, charms, shield.
// ---------------------------------------------------------------------------------------------

function pearlSprite(radius, hue) {
    const img = Ball.ballImage;
    const art = ready(img);
    return sprites.get(`pearl|${radius}|${hue}|${art}`, () => {
        const scale = 2; // supersample: the pearl is the focal object
        const s = Math.ceil(radius * 2 + 4) * scale;
        const canvas = surface(s, s);
        const g = canvas.getContext('2d');
        const c = s / 2, r = radius * scale;
        g.save();
        g.beginPath();
        g.arc(c, c, r, 0, Math.PI * 2);
        g.clip();
        if (art) {
            if (hue) g.filter = `hue-rotate(${hue}deg)`;
            g.drawImage(img, c - r, c - r, r * 2, r * 2);
            g.filter = 'none';
        } else {
            const fill = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r);
            fill.addColorStop(0, palette.pearl);
            fill.addColorStop(1, '#5FA8B8');
            g.fillStyle = fill;
            g.fillRect(0, 0, s, s);
        }
        g.restore();
        g.lineWidth = 1.5 * scale;
        g.strokeStyle = palette.pearl;
        g.beginPath();
        g.arc(c, c, r - 2.2 * scale, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = palette.deepWater;
        g.beginPath();
        g.arc(c, c, r - 0.75 * scale, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = palette.glint;
        g.beginPath();
        g.ellipse(c - r * 0.36, c - r * 0.4, r * 0.24, r * 0.16, -0.6, 0, Math.PI * 2);
        g.fill();
        return canvas;
    });
}

function drawPearl(ctx, ball, slowed) {
    const sprite = pearlSprite(ball.radius, ball.hueOffset || 0);
    const d = sprite.width / 2;
    if (ball.powerShot) {
        // Short amber accent trailing the travel direction; no orbiting dots.
        const back = Math.atan2(-ball.dy, -ball.dx);
        ctx.strokeStyle = '#FFB347';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius + 3, back - 0.8, back + 0.8);
        ctx.stroke();
    }
    ctx.drawImage(sprite, ball.x - d / 2, ball.y - d / 2, d, d);
    if (slowed) {
        ctx.strokeStyle = palette.mist;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius + 2.5, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function platformSprite(paddle) {
    const w = Math.round(paddle.width), h = Math.round(paddle.height);
    const art = ready(paddle.img);
    return sprites.get(`platform|${w}|${h}|${art}`, () => {
        const canvas = surface(w, h + 2);
        const g = canvas.getContext('2d');
        const cap = Math.max(6, Math.min(11, Math.round(w * 0.08)));
        // Dark timber base.
        g.fillStyle = palette.ironwoodEdge;
        g.fillRect(0, h * 0.45, w, h * 0.55 + 2);
        g.fillStyle = palette.ironwood;
        g.fillRect(0, h * 0.45, w, h * 0.55 - 1);
        // platform.png inlay between the caps.
        if (art) {
            g.imageSmoothingQuality = 'high';
            g.drawImage(paddle.img, cap, 3, w - cap * 2, h - 6);
            g.fillStyle = 'rgba(6, 29, 33, 0.25)';
            g.fillRect(cap, 3, w - cap * 2, h - 6);
        } else {
            g.fillStyle = palette.canopy;
            g.fillRect(cap, 3, w - cap * 2, h - 6);
        }
        // Strong straight jade striking edge.
        g.fillStyle = palette.deepWater;
        g.fillRect(0, 0, w, 4);
        g.fillStyle = palette.jade;
        g.fillRect(1, 0.5, w - 2, 3);
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        g.fillRect(cap, 0.5, w - cap * 2, 1);
        // Brass end caps on the true ends.
        for (const x of [0, w - cap]) {
            const brass = g.createLinearGradient(x, 0, x + cap, h);
            brass.addColorStop(0, palette.honey);
            brass.addColorStop(0.5, palette.brass);
            brass.addColorStop(1, palette.brassShade);
            g.fillStyle = palette.deepWater;
            g.fillRect(x, 0, cap, h);
            g.fillStyle = brass;
            g.fillRect(x + 1, 1, cap - 2, h - 2);
        }
        // Central diamond.
        const cx = w / 2, cy = h * 0.58, r = Math.min(5, h * 0.3);
        g.beginPath();
        g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy);
        g.closePath();
        g.fillStyle = palette.brass;
        g.fill();
        g.strokeStyle = palette.deepWater;
        g.lineWidth = 1;
        g.stroke();
        return canvas;
    });
}

function drawPlatform(game, ctx) {
    const paddle = game.paddle;
    // Energy feedback underneath: charge line, heat under the base when tired.
    if (paddle.energyEffectIntensity > 0) {
        ctx.globalAlpha = Math.min(1, paddle.energyEffectIntensity) * 0.45;
        ctx.fillStyle = palette.heat;
        ctx.fillRect(paddle.x - 2, paddle.y + paddle.height * 0.4, paddle.width + 4, paddle.height * 0.6 + 4);
        ctx.globalAlpha = 1;
    }
    if (game.energyAnimation?.enabled !== false) {
        const energy = Math.max(0, Math.min(1, game.energySystem.getEnergyPercentage()));
        const width = paddle.width * energy;
        ctx.fillStyle = energy > 0.3 ? palette.jade : palette.heat;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(paddle.x + (paddle.width - width) / 2, paddle.y + paddle.height + 3, width, 2);
        ctx.globalAlpha = 1;
    }
    const sprite = platformSprite(paddle);
    ctx.drawImage(sprite, paddle.x, paddle.y, paddle.width, sprite.height * paddle.width / sprite.width);
}

function drawCharms(game, ctx) {
    for (const present of game.presentSystem.activePresents) {
        if (present.destroyed) continue;
        const size = Math.round(present.width);
        const sprite = giftSprite(present.type, size);
        ctx.drawImage(sprite, present.x - 1, present.y - 1);
    }
}

function shieldSprite(w) {
    return sprites.get(`shield|${w}`, () => {
        const canvas = surface(w, 12);
        const g = canvas.getContext('2d');
        g.strokeStyle = palette.water;
        g.lineWidth = 1.4;
        for (const phase of [0, Math.PI]) {
            g.beginPath();
            for (let x = 0; x <= w; x += 4) {
                const y = 6 + Math.sin(x / 9 + phase) * 3;
                if (x) g.lineTo(x, y); else g.moveTo(x, y);
            }
            g.stroke();
        }
        g.globalAlpha = 0.5;
        g.fillStyle = palette.water;
        g.fillRect(0, 5.5, w, 1);
        return canvas;
    });
}

function drawNotices(game, ctx, still, board) {
    const system = game.presentSystem;
    if (!system.notifications?.length) return;
    // While docked the serve prompt owns the lane; notices keep fading but are not painted.
    const docked = !game.ballLaunched;
    // Notices never rise into the board: they hold in the open lane below the lowest live brick.
    const floor = docked ? 0 : board.floor + 34;
    // Same lifetime as before: the fade advances once per drawn frame.
    let row = 0;
    system.notifications = system.notifications.filter(n => {
        if (!still) n.y += n.velocity;
        n.opacity -= 0.02;
        n.scale += 0.01;
        if (n.opacity <= 0) return false;
        if (docked) return true;
        ctx.globalAlpha = n.opacity;
        ctx.font = font(20, 700);
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = palette.deepWater;
        const y = Math.max(n.y, floor) + row++ * 28; // stacked, never overprinting each other
        ctx.strokeText(n.text, n.x, y);
        ctx.fillStyle = palette.pearl;
        ctx.fillText(n.text, n.x, y);
        return true;
    });
    ctx.globalAlpha = 1;
}

function drawEffects(game, ctx) {
    const ve = game.visualEffects;
    // Flat chips and rings: no shake, no live blur.
    let drawn = 0;
    for (const p of ve.particles) {
        if (++drawn > 80) break;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        const s = Math.max(1.5, p.size);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.lineCap = 'round';
    for (const a of ve.animations) {
        ctx.globalAlpha = Math.max(0, Math.min(1, a.life));
        ctx.strokeStyle = a.color;
        if (a.type === 'shockwave') {
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
            ctx.stroke();
        } else if (a.type === 'lightning') {
            ctx.lineWidth = Math.min(2, a.width || 1);
            ctx.beginPath();
            ctx.moveTo(a.startX, a.startY);
            ctx.lineTo(a.endX, a.endY);
            ctx.stroke();
        }
    }
    for (const popup of ve.scorePopups) {
        ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
        ctx.font = font(16, 700);
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = palette.deepWater;
        ctx.strokeText(popup.text, popup.x, popup.y);
        ctx.fillStyle = palette.brass;
        ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
}

function drawBlasts(game, ctx) {
    const blasts = game.levelManager.specialBrickEffects;
    if (!blasts?.length) return;
    ctx.strokeStyle = palette.heat;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    for (const effect of blasts) {
        if (effect.type !== 'explosion') continue;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------------------
// Serve prompt: in the open lane between the last brick and the docked pearl.
// ---------------------------------------------------------------------------------------------

const promptLines = new Map();
let coarse;
/** Touch-first devices get "Tap to serve"; a tap is a click, which already serves. Keys still work. */
function touchFirst() {
    if (coarse === undefined) coarse = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;
    return !!coarse?.matches;
}

function wrap(ctx, text, max) {
    const key = text + '|' + max + '|' + ctx.font;
    let lines = promptLines.get(key);
    if (!lines) {
        lines = [];
        let line = '';
        for (const word of text.split(/\s+/)) {
            const next = line ? line + ' ' + word : word;
            if (line && ctx.measureText(next).width > max) {
                lines.push(line);
                line = word;
            } else line = next;
        }
        if (line) lines.push(line);
        if (promptLines.size > 64) promptLines.clear();
        promptLines.set(key, lines);
    }
    return lines;
}

/**
 * One pass over the board per frame. `floor`: lowest edge of the live board, where the open lane starts.
 * `live`: live non-gate bricks, the same count the clear rule uses, so regenerated bricks lower the track.
 */
function scanBoard(lm) {
    let floor = LINTEL, live = 0;
    for (const column of lm.bricks) {
        for (const brick of column) {
            if (brick.destroyed) continue;
            if (brick.y + brick.height > floor) floor = brick.y + brick.height;
            if (brick.type !== 'gate') live++;
        }
    }
    return { floor, live };
}

const WALL_EDGE = SIZE * 0.011 + 12; // keep panels off the carved posts

/** Lay out one prompt panel within `maxWidth`: title (wrapping if needed), the cue, then the tip. */
function promptPanel(ctx, maxWidth, { head, body, title, cue, tip }) {
    const inner = maxWidth - 32;
    const rows = [];
    const headFont = font(head, 700), bodyFont = font(body, 400);
    if (title) {
        ctx.font = headFont;
        const titleLines = wrap(ctx, title, inner);
        const titleW = ctx.measureText(titleLines[titleLines.length - 1]).width;
        ctx.font = bodyFont;
        const cueW = ctx.measureText(cue).width;
        titleLines.forEach((text, i) => {
            ctx.font = headFont;
            const part = { text, font: headFont, color: palette.brass, w: ctx.measureText(text).width };
            const last = i === titleLines.length - 1;
            if (last && titleW + 10 + cueW <= inner) {
                rows.push({ h: head * 1.3, parts: [part, { text: cue, font: bodyFont, color: palette.secondary, w: cueW, gap: 10 }] });
            } else rows.push({ h: head * 1.3, parts: [part] });
        });
        if (titleW + 10 + cueW > inner) rows.push({ h: body * 1.45, parts: [{ text: cue, font: bodyFont, color: palette.secondary, w: cueW }] });
    }
    if (tip) {
        ctx.font = bodyFont;
        for (const text of wrap(ctx, tip, inner)) {
            rows.push({ h: body * 1.45, parts: [{ text, font: bodyFont, color: palette.pearl, w: ctx.measureText(text).width }] });
        }
    }
    let width = 0;
    for (const row of rows) width = Math.max(width, row.parts.reduce((w, p) => w + p.w + (p.gap || 0), 0));
    return { width: Math.min(maxWidth, width + 32), height: rows.reduce((h, r) => h + r.h, 0) + 16, rows };
}

let promptMemo = { key: '', layout: null };

/**
 * Serve prompt geometry, kept in the open lane (12 units from the lowest live brick and the docked pearl)
 * and off any field ring, so the whole ring stays visible. In order: the centred panel; the centred panel in
 * the gap above or below the ring; title above and tip below; one narrower panel beside the ring; title and
 * tip on either side of the ring. Exported for the render test.
 */
export function servePromptLayout(game, ctx, compact, board = scanBoard(game.levelManager)) {
    const lm = game.levelManager;
    const ball = game.balls[0];
    const top = ball ? ball.y - ball.radius : game.paddle.y;
    const touch = touchFirst();
    const field = lm.specials?.field;
    const key = [lm.currentLevel, board.floor, top, compact, touch, lm.tip, field?.x, field?.y, field?.radius].join('|');
    if (promptMemo.key === key) return promptMemo.layout;

    const text = {
        head: compact ? 32 : 22, body: compact ? 26 : 18,
        title: touch ? 'Tap to serve' : 'Space / Enter to serve',
        cue: touch ? '· or Space / Enter' : '· or click',
        tip: lm.tip || ''
    };
    const lane = [board.floor + 12, top - 12];
    const laneH = lane[1] - lane[0];
    const place = (panel, x, y) => ({ ...panel, x, y });
    const centreY = h => Math.max(lane[0], Math.min(lane[1] - h, (board.floor + top) / 2 - h / 2));
    const full = promptPanel(ctx, SIZE * 0.75, text);
    let panels = [place(full, 450, centreY(full.height))];

    if (field) {
        const ring = { x0: field.x - field.radius - 8, x1: field.x + field.radius + 8,
            y0: field.y - field.radius - 8, y1: field.y + field.radius + 8 };
        const hits = p => p.y < ring.y1 && p.y + p.height > ring.y0 && p.x - p.width / 2 < ring.x1 && p.x + p.width / 2 > ring.x0;
        if (panels.some(hits)) {
            const above = [lane[0], Math.min(ring.y0, lane[1])];
            const below = [Math.max(ring.y1, lane[0]), lane[1]];
            const room = ([a, b]) => b - a;
            const inGap = (panel, [a, b]) => place(panel, 450, a + (b - a - panel.height) / 2);
            const titleOnly = promptPanel(ctx, SIZE * 0.75, { ...text, tip: '' });
            const tipOnly = promptPanel(ctx, SIZE * 0.75, { ...text, title: '' });
            const sides = [
                { x0: WALL_EDGE, x1: ring.x0 },
                { x0: ring.x1, x1: SIZE - WALL_EDGE }
            ].sort((p, q) => (q.x1 - q.x0) - (p.x1 - p.x0));
            const beside = (side, part) => {
                const panel = promptPanel(ctx, side.x1 - side.x0, part);
                if (panel.height > laneH) return null;
                const y = Math.max(lane[0], Math.min(lane[1] - panel.height, field.y - panel.height / 2));
                return place(panel, (side.x0 + side.x1) / 2, y);
            };
            const options = [];
            const bestGap = room(below) >= room(above) ? below : above;
            if (room(bestGap) >= full.height) options.push([inGap(full, bestGap)]);
            if (room(above) >= titleOnly.height && room(below) >= tipOnly.height && text.tip) {
                options.push([inGap(titleOnly, above), inGap(tipOnly, below)]);
            }
            for (const side of sides) {
                const one = beside(side, text);
                if (one) options.push([one]);
            }
            if (text.tip) {
                const t = beside(sides[1], { ...text, tip: '' }), tip = beside(sides[0], { ...text, title: '' });
                if (t && tip) options.push([t, tip]);
            }
            const fits = options.find(set => set.every(p => !hits(p) && p.y >= lane[0] - 0.5 && p.y + p.height <= lane[1] + 0.5));
            if (fits) panels = fits;
        }
    }
    const layout = { lane, panels };
    promptMemo = { key, layout };
    return layout;
}

function drawServePrompt(game, ctx, compact, board) {
    for (const panel of servePromptLayout(game, ctx, compact, board).panels) drawPromptPanel(ctx, panel);
}

function drawPromptPanel(ctx, { x, y, width, height, rows }) {
    cutCornerPath(ctx, x - width / 2, y, width, height, 6);
    ctx.fillStyle = 'rgba(6, 29, 33, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 112, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    let rowTop = y + 8;
    for (const row of rows) {
        const total = row.parts.reduce((w, p) => w + p.w + (p.gap || 0), 0);
        let px = x - total / 2;
        const baseline = rowTop + row.h * 0.74;
        for (const part of row.parts) {
            px += part.gap || 0;
            ctx.font = part.font;
            ctx.fillStyle = part.color;
            ctx.fillText(part.text, px, baseline);
            px += part.w;
        }
        rowTop += row.h;
    }
}

/** Clear track: share of the opening targets no longer live. Regenerated bricks count again; gates never do. */
export function clearProgress(lm, board = scanBoard(lm)) {
    return lm.totalBricks ? Math.max(0, Math.min(1, 1 - board.live / lm.totalBricks)) : 0;
}

// ---------------------------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------------------------

/** Paint one playing frame. Order: scenery, field, bricks, effects, charms, platform, HUD, pearls. */
export function drawPlayfield(game, ctx) {
    const lm = game.levelManager;
    const still = reducedMotion();
    const compact = compactLayout(game.canvas);
    const clearing = lm.levelState === 'transitioning';
    const slowed = !!game.presentSystem.activeEffects?.slowBall?.active;
    const board = scanBoard(lm);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(sceneryFor(game), 0, 0);

    if (lm.levelInitialized && lm.bricks.length) {
        drawField(ctx, lm.specials?.field, still ? 0 : game.simulationTime);
        for (const column of lm.bricks) for (const brick of column) brick.draw(ctx);
        drawBlasts(game, ctx);
    }
    if (!clearing && !still) drawEffects(game, ctx);
    drawCharms(game, ctx);
    if (game.presentSystem.activeEffects?.shield?.active) {
        ctx.drawImage(shieldSprite(SIZE - 20), 10, game.canvas.height - 16);
    }
    drawPlatform(game, ctx);
    drawLintel(game, ctx, compact, board);
    if (!clearing) drawNotices(game, ctx, still, board);
    // Pearls above everything so every rebound stays visible, including over the lintel.
    // Accents (power arc, slow ring) stay below the header with the ball itself.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, LINTEL, SIZE, SIZE - LINTEL);
    ctx.clip();
    for (const ball of game.balls) drawPearl(ctx, ball, slowed);
    ctx.restore();

    if (!game.ballLaunched && game.balls.length && lm.levelState === 'playing') {
        drawServePrompt(game, ctx, compact, board);
    }
    if (clearing) {
        ctx.fillStyle = 'rgba(6, 29, 33, 0.66)';
        ctx.fillRect(0, LINTEL, SIZE, SIZE - LINTEL);
        drawClearCard(ctx, lm.currentLevel, lm.maxLevel, lm.nextLevelDelay ? lm.transitionTimer / lm.nextLevelDelay : 1);
    }
    game.aiPlayer?.drawDebug(ctx);
    game.drawDebugInfo?.();
    ctx.restore();
}

/** Cache sizes, for tests. */
export function playfieldCacheSize() {
    return sprites.size;
}
