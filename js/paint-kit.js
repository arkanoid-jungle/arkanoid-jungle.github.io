// Small shared helpers for the Sun Gate playfield painters: bounded sprite caches, reduced-motion and
// compact-layout state. Nothing here runs at import time, so Node-side tools can import Game.js.

/** Offscreen sprite surface. Browser only; called lazily from draw code. */
export function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
}

export function ready(img) {
    return !!(img && img.complete && img.naturalWidth);
}

/** Map with FIFO eviction: the cache can never grow past `limit` sprites. */
export function boundedCache(limit) {
    const map = new Map();
    return {
        get size() { return map.size; },
        clear() { map.clear(); },
        get(key, make) {
            let value = map.get(key);
            if (value === undefined) {
                value = make();
                if (map.size >= limit) map.delete(map.keys().next().value);
                map.set(key, value);
            }
            return value;
        }
    };
}

let motionQuery;
/** prefers-reduced-motion, read from a cached MediaQueryList (no layout work). */
export function reducedMotion() {
    if (motionQuery === undefined) {
        motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    }
    return !!motionQuery?.matches;
}

const observed = new WeakMap();
/**
 * True when the canvas is displayed narrower than 600 CSS px. Measured by a ResizeObserver, never by a
 * per-frame layout read.
 */
export function compactLayout(canvas) {
    let state = observed.get(canvas);
    if (!state) {
        state = { compact: false };
        observed.set(canvas, state);
        if (typeof ResizeObserver === 'function') {
            new ResizeObserver(entries => {
                const width = entries[entries.length - 1].contentRect.width;
                if (width > 0) state.compact = width < 600;
            }).observe(canvas);
        }
    }
    return state.compact;
}
