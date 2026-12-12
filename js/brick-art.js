// Sun Gate brick faces (docs/visual-design.md). Authored materials (brick-materials.js) in four variants per
// type, textured lightly from jungle-bricks.png. Each face is painted once per type, variant, size and state
// into a bounded cache; counts and damage are drawn last, above the face.
import { palette } from './theme.js';
import { surface, boundedCache, ready } from './paint-kit.js';
import { paintMaterial, MATERIAL_TYPES } from './brick-materials.js';

export const VARIANTS = 4;
let atlas;
const faces = boundedCache(320);
const sockets = boundedCache(64);

export function brickAtlas() {
    if (!atlas) {
        atlas = new Image();
        atlas.src = 'images/jungle-bricks.png';
    }
    return atlas;
}

let painted = 0;
/** Cache size and the number of faces painted so far (tests check warm frames paint nothing). */
export function faceCacheSize() {
    return faces.size;
}
export function facesPainted() {
    return painted;
}

// 32-bit integer mix of (level, row, column): stable, repeatable and independent of Math.random.
function mix(a, b, c) {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x2545f491, 0x27d4eb2f);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
    h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
    return h >>> 0;
}

/**
 * Variant per slot, row-major: each slot picks by its (level, row, column) hash among the variants that
 * differ from its left and upper neighbours, so the board mixes without runs or checkerboards.
 */
export function variantGrid(level, rows, columns) {
    const grid = new Array(rows * columns);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            const left = c ? grid[r * columns + c - 1] : -1;
            const up = r ? grid[(r - 1) * columns + c] : -1;
            const options = [];
            for (let v = 0; v < VARIANTS; v++) if (v !== left && v !== up) options.push(v);
            grid[r * columns + c] = options[mix(level, r, c) % options.length];
        }
    }
    return grid;
}

/** Gates and their switch share one sun mark per board, whatever their slot variants. */
function sunStyle(brick) {
    return (brick.currentLevel ?? 1) % VARIANTS;
}

/** Width of the right-end hit counter; motifs stay left of it on counted bricks. */
function socketWidth(w, h) {
    return Math.max(9, Math.min(Math.round(h * 0.95), Math.round(w * 0.38)));
}

function counted(brick) {
    return brick.maxDurability > 1 && !brick.glass && brick.type !== 'gate' && brick.type !== 'switch';
}

/** Sprite key: everything the face depends on, nothing that moves. */
export function faceKey(brick) {
    const { type, width, height } = brick;
    const variant = (brick.variant ?? 0) % VARIANTS;
    const art = ready(atlas) ? 1 : 0;
    const state = brick.glass ? `${brick.veiled && !brick.revealed ? 'h' : 'v'}${Math.min(2, brick.currentDurability)}`
        : brick.type === 'gate' || brick.type === 'switch' ? 's' + sunStyle(brick) : '';
    return `${type}|${variant}|${width}|${height}|${art}|${brick.gift ? 1 : 0}|${brick.chain ? 1 : 0}|${counted(brick) ? 1 : 0}|${state}`;
}

export function drawBrickFace(ctx, brick) {
    if (!MATERIAL_TYPES.includes(brick.type)) return false;
    brickAtlas();
    const sprite = faces.get(faceKey(brick), () => paintFace(brick));
    ctx.drawImage(sprite, brick.x, brick.y, brick.width, brick.height);
    return true;
}

function paintFace(brick) {
    painted++;
    const { type, width: w, height: h } = brick;
    const scale = 2;
    const canvas = surface(w * scale, h * scale);
    const g = canvas.getContext('2d');
    g.scale(canvas.width / w, canvas.height / h);
    g.imageSmoothingQuality = 'high';
    paintMaterial(g, {
        type, w, h,
        variant: (brick.variant ?? 0) % VARIANTS,
        fw: counted(brick) ? w - socketWidth(w, h) - 3 : w,
        chain: !!brick.chain,
        mist: !!brick.veiled,
        hidden: !!(brick.veiled && !brick.revealed),
        durability: brick.currentDurability,
        sun: sunStyle(brick),
        // Only a fully loaded atlas may enter the textured cache; a partial decode would stick forever.
        atlas: ready(atlas) ? atlas : null
    });
    if (brick.gift && !brick.chain) drawLeaf(g, w, h);
    return canvas;
}

function drawLeaf(g, w, h) {
    // The first gift: a large gold leaf with a diagonal vein and a brass perimeter.
    g.save();
    g.strokeStyle = palette.brass;
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 3);
    g.translate(w * 0.45, h / 2);
    g.rotate(-0.5);
    const rx = Math.min(h * 0.62, w * 0.3), ry = h * 0.3;
    g.fillStyle = palette.deepWater;
    g.beginPath();
    g.ellipse(0, 0, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = palette.brass;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#705122';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-rx * 0.9, 0);
    g.lineTo(rx * 0.85, 0);
    g.stroke();
    g.restore();
}

/** Right-end socket with the remaining hits; a single pearl pip when one hit is left. */
export function drawSocket(ctx, brick) {
    const { x, y, width: w, height: h } = brick;
    const sw = socketWidth(w, h);
    const sh = Math.max(8, h - 4);
    const n = Math.max(0, brick.currentDurability);
    const sprite = sockets.get(`${sw}|${sh}|${n}`, () => {
        const scale = 2;
        const canvas = surface(sw * scale, sh * scale);
        const g = canvas.getContext('2d');
        g.scale(scale, scale);
        g.fillStyle = palette.deepWater;
        g.fillRect(0, 0, sw, sh);
        g.fillStyle = 'rgba(255, 231, 166, 0.25)';
        g.fillRect(0, sh - 1, sw, 1);
        g.fillStyle = palette.pearl;
        if (n > 1) {
            g.font = `700 ${Math.round(sh * 0.92)}px "Trebuchet MS", Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(String(n), sw / 2, sh / 2 + sh * 0.06);
        } else {
            g.beginPath();
            g.arc(sw / 2, sh / 2, Math.max(1.5, sh * 0.16), 0, Math.PI * 2);
            g.fill();
        }
        return canvas;
    });
    ctx.drawImage(sprite, x + w - sw - 2, y + 2, sw, sh);
}

/** Real damage as a forked chip at the left end, widening as hits land. */
export function drawChip(ctx, brick) {
    const lost = 1 - brick.currentDurability / brick.maxDurability;
    if (lost <= 0) return;
    const { x, y, height: h } = brick;
    const spread = 3 + 7 * lost;
    const len = h * (0.45 + 0.5 * lost);
    const x0 = x + 4;
    ctx.fillStyle = 'rgba(6, 29, 33, 0.88)';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + spread, y);
    ctx.lineTo(x0 + spread * 0.65, y + len * 0.45);
    ctx.lineTo(x0 + spread * 1.3, y + len);
    ctx.lineTo(x0 + spread * 0.35, y + len * 0.6);
    ctx.lineTo(x0 - spread * 0.15, y + len * 0.85);
    ctx.lineTo(x0 + spread * 0.1, y + len * 0.4);
    ctx.closePath();
    ctx.fill();
}
