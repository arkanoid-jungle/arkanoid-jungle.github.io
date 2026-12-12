// Pre-rendered glow shadows for brick effects. Canvas shadow blur is costly on every draw, and a dense
// board can ask for hundreds per frame. Each shadow is rendered once per shape, colour and blur step and
// stamped with drawImage. Callers still draw the shape itself live, so alpha, pulses and motion are unchanged.
export const GLOW_STEPS = 16;
export const GLOW_LIMIT = 512;

const sprites = new Map();
export const glowStats = { hits: 0, misses: 0, evictions: 0 };
export const glowCacheSize = () => sprites.size;
export function clearGlowCache() {
    sprites.clear();
    Object.assign(glowStats, { hits: 0, misses: 0, evictions: 0 });
}

// Snap a blur radius to one of GLOW_STEPS levels between 0 and max.
export const glowBlur = (blur, max) => Math.round(Math.max(0, Math.min(1, blur / max)) * GLOW_STEPS) / GLOW_STEPS * max;

// A document canvas blurs exactly like the game canvas. OffscreenCanvas is only a fallback for workers.
function surface(width, height) {
    if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width, height });
    return new OffscreenCanvas(width, height);
}

// Draw only the shadow a shape would cast with shadowBlur = blur, at the context's current alpha times opacity.
// shape: { kind: 'stroke' | 'fill' | 'dot', width, height (or radius for dots), lineWidth, glow }.
// (x, y) is the top-left of the rect or the centre of the dot, as for strokeRect, fillRect and arc.
// opacity is the shape colour's own alpha, which scales its shadow. Canvas ignores a negative shadowBlur,
// and the original effects relied on that, so a negative or zero blur casts nothing.
export function drawGlowShadow(ctx, shape, x, y, blur, maxBlur, opacity = 1) {
    const level = glowBlur(blur, maxBlur);
    if (!(level > 0) || !(opacity > 0)) return;
    const { kind, glow, lineWidth = 0 } = shape;
    const width = kind === 'dot' ? shape.radius * 2 : shape.width;
    const height = kind === 'dot' ? shape.radius * 2 : shape.height;
    const key = `${kind}|${width}|${height}|${lineWidth}|${glow}|${level}`;
    let sprite = sprites.get(key);
    if (sprite) {
        glowStats.hits++;
    } else {
        glowStats.misses++;
        if (sprites.size >= GLOW_LIMIT) {
            sprites.delete(sprites.keys().next().value);
            glowStats.evictions++;
        }
        const pad = Math.ceil(level * 2 + lineWidth) + 2;
        const w = Math.ceil(width + pad * 2), h = Math.ceil(height + pad * 2);
        const canvas = surface(w, h);
        const g = canvas.getContext('2d');
        // Draw the shape one sprite-width to the left so only its offset shadow lands on the sprite.
        g.shadowColor = glow;
        g.shadowBlur = level;
        g.shadowOffsetX = w;
        g.lineWidth = lineWidth;
        g.strokeStyle = g.fillStyle = '#000';
        if (kind === 'stroke') g.strokeRect(pad - w, pad, width, height);
        else if (kind === 'fill') g.fillRect(pad - w, pad, width, height);
        else {
            g.beginPath();
            g.arc(pad - w + shape.radius, pad + shape.radius, shape.radius, 0, Math.PI * 2);
            g.fill();
        }
        sprite = { canvas, pad };
        sprites.set(key, sprite);
    }
    const left = kind === 'dot' ? x - shape.radius : x;
    const top = kind === 'dot' ? y - shape.radius : y;
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * opacity;
    ctx.drawImage(sprite.canvas, left - sprite.pad, top - sprite.pad);
    ctx.globalAlpha = alpha;
}
