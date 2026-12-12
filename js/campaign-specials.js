// Special runs are selected by level, with positions derived from the configured grid.
const lessons = {
    blast: 'Only bundles marked TNT can chain.',
    glass: 'The ball passes through glass on its last hit. Double panes take two hits.',
    mist: 'Watch the dashed outlines. Hidden glass lights up as the ball approaches.',
    lock: 'Hit the amber sun to remove the matching bars.',
    pull: 'Blue rings pull the ball toward the center. Aim just outside the ring.',
    push: 'Violet rings push the ball away. Aim across the current.',
    vault: 'Strike the sun, then aim through the glass at the TNT.'
};

export function lessonAt(level) {
    if (level < 4) return null;
    if (level <= 10) return ['blast', 'glass', 'mist', 'lock', 'pull', 'push', 'vault'][level - 4];
    // Leave room between remixes for the larger fortress boards.
    return ['vault', 'blast', 'glass', 'lock', 'pull', 'mist', 'push', null, 'glass', null][level % 10];
}

export function boardSpecials(level, columns, rows, canvas, bottom) {
    const lesson = lessonAt(level);
    const cells = new Map();
    const mid = Math.floor(columns / 2);
    const last = rows - 1;
    const put = (x, y, type) => cells.set(y * columns + x, type);
    const side = Math.floor(level / 10) % 2 ? columns - 2 : 1;
    let field = null;

    if (lesson === 'blast' || lesson === 'vault') {
        const y = lesson === 'vault' ? last - 3 : last - 1;
        for (let x = mid - 1; x <= mid + 1; x++) put(x, y, 'explosive');
        if (lesson === 'blast') put(mid, last, 'explosive');
    }
    if (lesson === 'glass' || lesson === 'mist' || lesson === 'vault') {
        for (const x of [mid - 2, mid, mid + 2]) {
            const mist = level > 10 && x !== mid ? 'hardenedMist' : 'mist';
            put(x, last, lesson === 'mist' ? mist : 'glass');
            put(x, last - 1, x === mid ? 'glass' : 'hardened');
        }
    }
    if (lesson === 'lock' || lesson === 'vault') {
        // The switch always faces the open return lane. It cannot be sealed behind its gate.
        put(side, last, 'switch');
        const y = lesson === 'vault' ? last - 2 : last;
        for (let x = mid - 1; x <= mid + 1; x++) put(x, y, 'gate');
    }
    if (lesson === 'pull' || lesson === 'push') {
        const radius = Math.min(canvas.width * 0.105, (canvas.height * 0.84 - bottom) / 2);
        field = {
            x: canvas.width * (side === 1 ? 0.47 : 0.53),
            y: (bottom + canvas.height * 0.84) / 2,
            radius, polarity: lesson === 'pull' ? 1 : -1
        };
    }
    return { lesson, tip: lessons[lesson], cells, field };
}

// A horizontal force bends the heading without changing speed or reversing vertical travel.
export function bendTrajectory(ball, field) {
    if (!field || !ball.dy) return;
    const x = (field.x - ball.x) / field.radius;
    const y = (field.y - ball.y) / field.radius;
    const weight = 1 - x * x - y * y;
    if (weight <= 0) return;
    const speed = Math.hypot(ball.dx, ball.dy);
    const angle = Math.atan2(ball.dx, Math.abs(ball.dy));
    const turn = field.polarity * x * weight * speed / field.radius * 0.8;
    const next = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, angle + turn));
    ball.dx = Math.sin(next) * speed;
    ball.dy = Math.sign(ball.dy) * Math.cos(next) * speed;
}

// Pull (blue) shows chevrons pointing inward around the real radius, push (violet) outward. A slow ring
// drifts in the field's direction; time 0 gives the static, reduced-motion state.
export function drawField(ctx, field, time) {
    if (!field) return;
    const { x, y, radius, polarity } = field;
    const color = polarity > 0 ? '#81DEFF' : '#D1ACFF';
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.globalAlpha = 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();
    if (time) {
        const phase = (time / 2100) % 1;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.32;
        ctx.beginPath();
        ctx.arc(0, 0, radius * (polarity > 0 ? 1 - phase : phase), 0, 2 * Math.PI);
        ctx.stroke();
    }
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    const size = Math.max(5, Math.min(9, radius * 0.12));
    for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4 + Math.PI / 8;
        ctx.save();
        ctx.rotate(angle);
        ctx.translate(radius * 0.8, 0);
        const d = polarity > 0 ? -1 : 1; // tip toward the centre for pull, away for push
        ctx.beginPath();
        ctx.moveTo(-d * size * 0.5, -size);
        ctx.lineTo(d * size * 0.5, 0);
        ctx.lineTo(-d * size * 0.5, size);
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}
