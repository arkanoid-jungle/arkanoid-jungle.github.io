// Campaign playfield geometry (index.html): one source for the simulation, the AI planner, brick layout and
// the renderer. The one-board prototype keeps its own bounds in ball-physics.js.
export const CEILING = 0.1;          // underside of the header lintel: y 90 at 900
export const BRICK_TOP = 0.14;       // first brick row at y 126: a 36-unit passage under the header (ball diameter 19.8)
export const GRID_BOTTOM = 0.6;      // lowest brick edge: the lower 40% stays clear for fast returns

const bounds = new WeakMap();

/** Ball bounds for moveBall: the real side walls and the header underside as the ceiling. */
export function campaignBounds(canvas) {
    let b = bounds.get(canvas);
    if (!b || b.width !== canvas.width || b.height !== canvas.height) {
        b = { width: canvas.width, height: canvas.height, top: canvas.height * CEILING };
        bounds.set(canvas, b);
    }
    return b;
}
