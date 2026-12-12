import { BRICK_TOP, GRID_BOTTOM } from './campaign-geometry.js';

// Campaign brick grid: starts below the header passage and leaves the lower 40% clear for fast returns.
export function brickLayout(canvas, config = {}, defaults = {}) {
    const rows = config.rows || 6;
    const columns = config.columns || 10;
    const brickPadding = config.padding ?? defaults.padding ?? canvas.width * 0.004;
    const brickOffsetTop = canvas.height * BRICK_TOP;
    const heightBudget = canvas.height * GRID_BOTTOM - brickOffsetTop - (rows - 1) * brickPadding;
    const brickHeight = Math.min(config.height || defaults.height || canvas.height * 0.028, heightBudget / rows);
    const brickOffsetLeft = canvas.width * 0.011 + brickPadding;
    const widthBudget = canvas.width - 2 * brickOffsetLeft - (columns - 1) * brickPadding;
    const brickWidth = Math.min(config.maxWidth || defaults.maxWidth || canvas.width * 0.083, widthBudget / columns);
    return { rows, columns, brickWidth, brickHeight, brickPadding, brickOffsetTop, brickOffsetLeft };
}
