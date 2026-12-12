// Authored brick materials: four visibly different variants per campaign brick type. Each family keeps one
// readable identity (jade moss, bronze rivets, gold bevel, blue facets, living bark, red TNT bundle, cyan
// glass, violet mist, gate bars, amber sun) and varies silhouette, motif and surface pattern inside the
// rectangular hitbox. Painters run once per cached sprite (brick-art.js), never per frame, and use no RNG.
import { palette } from './theme.js';

const TAU = Math.PI * 2;

function poly(g, points) {
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    g.closePath();
}

/** Silhouette paths. Cuts stay small so the visible tile still matches its rectangular hitbox. */
export function silhouette(g, kind, w, h) {
    g.beginPath();
    const c = Math.min(4, h * 0.24);
    switch (kind) {
        case 'chamfer':
            poly(g, [[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]]);
            break;
        case 'round':
            g.roundRect(0, 0, w, h, Math.min(h * 0.3, 6));
            break;
        case 'pill':
            g.roundRect(0, 0, w, h, Math.min(h * 0.5, 9));
            break;
        case 'step': { // terraced: stepped top corners
            const s = Math.min(3.5, h * 0.2), sx = Math.min(7, w * 0.13);
            poly(g, [[sx, 0], [w - sx, 0], [w - sx, s], [w, s], [w, h], [0, h], [0, s], [sx, s]]);
            break;
        }
        case 'ingot': { // trapezoid, wider foot
            const t = Math.min(5, w * 0.1);
            poly(g, [[t, 0], [w - t, 0], [w, h], [0, h]]);
            break;
        }
        case 'hex': { // pointed ends
            const p = Math.min(h * 0.4, w * 0.12);
            poly(g, [[p, 0], [w - p, 0], [w, h / 2], [w - p, h], [p, h], [0, h / 2]]);
            break;
        }
        case 'crown': { // crystal shards rising along the top edge
            const n = Math.max(3, Math.round(w / 11)), d = Math.min(4, h * 0.22);
            g.moveTo(0, h);
            g.lineTo(0, d);
            for (let i = 0; i < n; i++) {
                g.lineTo((w * (i + 0.5)) / n, 0);
                g.lineTo((w * (i + 1)) / n, d);
            }
            g.lineTo(w, h);
            g.closePath();
            break;
        }
        case 'notch': { // carved notch at the crown
            const nw = Math.min(8, w * 0.16), nd = Math.min(3, h * 0.18), x = w * 0.5;
            poly(g, [[0, 0], [x - nw / 2, 0], [x - nw / 4, nd], [x + nw / 4, nd], [x + nw / 2, 0], [w, 0], [w, h], [0, h]]);
            break;
        }
        default:
            g.rect(0, 0, w, h);
    }
}

function vertical(g, h, stops) {
    const fill = g.createLinearGradient(0, 0, 0, h);
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    return fill;
}

/** Lit crown, dark foot and a crisp dark outline along the silhouette (inside the clip). */
function bevel(g, w, h, light = 'rgba(255, 239, 190, 0.55)', dark = 'rgba(6, 29, 33, 0.6)') {
    g.fillStyle = light;
    g.fillRect(0, 0, w, 1);
    g.fillStyle = dark;
    g.fillRect(0, h - 1.6, w, 1.6);
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(6, 29, 33, 0.7)';
    g.stroke();
}

function rivet(g, x, y, r) {
    g.fillStyle = 'rgba(30, 16, 6, 0.85)';
    g.beginPath();
    g.arc(x + 0.3, y + 0.4, r, 0, TAU);
    g.fill();
    g.fillStyle = '#E9B877';
    g.beginPath();
    g.arc(x, y, r * 0.72, 0, TAU);
    g.fill();
    g.fillStyle = '#FFF0C8';
    g.beginPath();
    g.arc(x - r * 0.25, y - r * 0.3, r * 0.28, 0, TAU);
    g.fill();
}

function leafShape(g, x, y, length, width, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(length * 0.5, -width, length, 0);
    g.quadraticCurveTo(length * 0.5, width, 0, 0);
    g.restore();
}

// Optional atlas texture: a different undistorted crop per variant, laid in softly under the motif.
function texture(g, w, h, spec, row, alpha) {
    if (!spec.atlas) return;
    const cropW = Math.min(1210, (187 * w) / h);
    const x = 22 + ((1210 - cropW) * [0.5, 0.06, 0.94, 0.3][spec.variant]);
    g.save();
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'overlay';
    g.drawImage(spec.atlas, x, row, cropW, 187, 0, 0, w, h);
    g.restore();
}

// ---- Jade stone: moss on the crown; quarried, terraced, veined, leaf carving ----
function jade(g, spec) {
    const { w, h, fw, variant: v } = spec;
    const kind = ['chamfer', 'step', 'round', 'notch'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, v === 2 ? ['#5DBB86', '#36895D', '#1D5A3E'] : ['#4AA171', '#2C7650', '#184A34']);
    g.fillRect(0, 0, w, h);
    texture(g, w, h, spec, 18, 0.32);
    const cx = fw * 0.5, cy = h * 0.55;
    if (v === 0) { // quarried: chisel hatching in staggered patches
        g.strokeStyle = 'rgba(6, 34, 22, 0.8)';
        g.lineWidth = 1;
        for (const [px, py] of fw > 60 ? [[0.12, 0.42], [0.36, 0.66], [0.62, 0.4], [0.86, 0.62]] : [[0.18, 0.45], [0.56, 0.6]]) {
            for (let i = 0; i < 3; i++) {
                const x = fw * px + i * 2.2 - 2;
                g.beginPath();
                g.moveTo(x, h * py - 2.2);
                g.lineTo(x + 2.2, h * py + 2.2);
                g.stroke();
            }
        }
        g.strokeStyle = 'rgba(190, 245, 205, 0.5)';
        g.lineWidth = 1;
        g.strokeRect(2.5, 2.5, w - 5, h - 5.5);
    } else if (v === 1) { // terraced: stacked ledges
        for (const [f, inset] of [[0.4, 0.22], [0.7, 0.1]]) { // each ledge: lit tread, shadowed riser
            g.fillStyle = 'rgba(6, 34, 24, 0.5)';
            g.fillRect(w * inset, h * f - 2.4, w * (1 - 2 * inset), 2.4);
            g.fillStyle = 'rgba(200, 250, 212, 0.7)';
            g.fillRect(w * inset, h * f, w * (1 - 2 * inset), 1);
        }
    } else if (v === 2) { // veined: smooth pale mineral veins (not cracks: light, continuous, rounded)
        g.strokeStyle = 'rgba(220, 255, 228, 0.6)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-2, h * 0.75);
        g.bezierCurveTo(w * 0.3, h * 0.2, w * 0.55, h * 1.0, w + 2, h * 0.3);
        g.stroke();
        g.strokeStyle = 'rgba(220, 255, 228, 0.32)';
        g.beginPath();
        g.moveTo(w * 0.1, -1);
        g.bezierCurveTo(w * 0.25, h * 0.5, w * 0.45, h * 0.4, w * 0.6, h + 1);
        g.stroke();
    } else { // leaf carving: inset leaf relief
        const len = Math.min(fw * 0.55, h * 1.5);
        leafShape(g, cx - len / 2 + 0.6, cy + 0.6, len, h * 0.28, -0.12);
        g.fillStyle = 'rgba(190, 245, 205, 0.45)';
        g.fill();
        leafShape(g, cx - len / 2, cy, len, h * 0.28, -0.12);
        g.fillStyle = 'rgba(8, 44, 30, 0.75)';
        g.fill();
        g.strokeStyle = 'rgba(120, 200, 150, 0.7)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(cx - len * 0.42, cy + len * 0.05);
        g.lineTo(cx + len * 0.42, cy - len * 0.06);
        g.stroke();
    }
    // Shared identity: moss tufts along the crown.
    g.fillStyle = '#9BE08A';
    const tufts = Math.max(2, Math.round(w / 18));
    for (let i = 0; i < tufts; i++) {
        const x = w * ((i + 0.5 + (((i + v) % 3) - 1) * 0.18) / tufts);
        g.beginPath();
        g.ellipse(x, 1.3, 2.4 + ((i + v) % 2), 1.6, 0, 0, TAU);
        g.fill();
    }
    g.restore();
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    bevel(g, w, h, 'rgba(200, 255, 210, 0.45)');
    g.restore();
}

// ---- Riveted bronze: plate, fluting, hammered, straps ----
function bronze(g, spec) {
    const { w, h, fw, variant: v } = spec;
    const kind = ['rect', 'chamfer', 'pill', 'round'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, ['#D29A5E', '#9A6434', '#5C361A']);
    g.fillRect(0, 0, w, h);
    texture(g, w, h, spec, 226, 0.22);
    // Shared identity: a soft metallic sheen band.
    g.fillStyle = 'rgba(255, 228, 180, 0.22)';
    g.fillRect(0, h * 0.18, w, h * 0.16);
    const r = Math.max(1.4, Math.min(2.2, h * 0.11));
    if (v === 0) { // plate: raised inner plate with corner rivets
        g.strokeStyle = 'rgba(50, 26, 10, 0.7)';
        g.lineWidth = 1;
        g.strokeRect(3.5, 3, fw - 7, h - 6.5);
        g.strokeStyle = 'rgba(255, 220, 170, 0.35)';
        g.strokeRect(4.5, 4, fw - 9, h - 8.5);
        for (const x of [3.5, fw - 3.5]) for (const y of [3, h - 3.5]) rivet(g, x, y, r * 0.9);
    } else if (v === 1) { // fluting: vertical grooves
        const step = Math.max(3.4, h * 0.22);
        for (let x = 8; x < fw - 3; x += step) {
            g.fillStyle = 'rgba(255, 226, 180, 0.4)';
            g.fillRect(x, 2.5, 1, h - 5);
            g.fillStyle = 'rgba(46, 24, 8, 0.55)';
            g.fillRect(x + 1, 2.5, 1, h - 5);
        }
        rivet(g, 4, h * 0.32, r);
        rivet(g, 4, h * 0.7, r);
    } else if (v === 2) { // hammered: staggered dimples
        const s = Math.max(4.5, h * 0.3);
        for (let row = 0, y = s * 0.6; y < h - 2; y += s * 0.8, row++) {
            for (let x = 4 + (row % 2) * s * 0.5; x < fw - 2; x += s) {
                g.fillStyle = 'rgba(50, 26, 10, 0.45)';
                g.beginPath();
                g.arc(x + 0.4, y + 0.4, 1.4, 0, TAU);
                g.fill();
                g.fillStyle = 'rgba(255, 228, 180, 0.45)';
                g.beginPath();
                g.arc(x - 0.4, y - 0.4, 0.9, 0, TAU);
                g.fill();
            }
        }
        rivet(g, fw * 0.5, h * 0.5, r * 1.1);
    } else { // straps: two dark bands with a rivet each
        for (const x of [fw * 0.2, fw * 0.72]) {
            const sw = Math.max(4, w * 0.09);
            g.fillStyle = 'rgba(60, 32, 12, 0.85)';
            g.fillRect(x - sw / 2, 0, sw, h);
            g.fillStyle = 'rgba(255, 220, 170, 0.35)';
            g.fillRect(x - sw / 2, 0, 1, h);
            rivet(g, x, h * 0.5, r);
        }
    }
    bevel(g, w, h, 'rgba(255, 230, 180, 0.6)');
    g.restore();
}

// ---- Gold: ingot, stepped trim, sun rays, chevron ----
function gold(g, spec) {
    const { w, h, fw, variant: v } = spec;
    const kind = ['ingot', 'rect', 'round', 'chamfer'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, ['#FFE9A0', '#EBB342', '#A26A18']);
    g.fillRect(0, 0, w, h);
    texture(g, w, h, spec, 430, 0.25);
    const ink = 'rgba(120, 70, 12, 0.85)';
    if (v === 0) { // ingot: lighter top face and a diagonal shine
        g.fillStyle = 'rgba(255, 248, 210, 0.45)';
        g.fillRect(0, 0, w, h * 0.34);
        g.fillStyle = 'rgba(120, 70, 12, 0.45)';
        g.fillRect(0, h * 0.34, w, 1);
        g.fillStyle = 'rgba(255, 255, 240, 0.55)';
        g.beginPath();
        poly(g, [[fw * 0.3, h], [fw * 0.38, h], [fw * 0.5, h * 0.36], [fw * 0.42, h * 0.36]]);
        g.fill();
    } else if (v === 1) { // embossed stepped trim along both long edges
        g.strokeStyle = ink;
        g.lineWidth = 1;
        const s = Math.max(4, h * 0.25), d = Math.min(2.5, h * 0.14);
        for (const [y0, dir] of [[2.6, 1], [h - 3.2, -1]]) {
            g.beginPath();
            g.moveTo(2, y0);
            for (let x = 2, up = 0; x < w - 2; x += s / 2, up ^= 1) {
                g.lineTo(x, y0 + dir * d * up);
                g.lineTo(Math.min(w - 2, x + s / 2), y0 + dir * d * up);
            }
            g.stroke();
        }
    } else if (v === 2) { // sun rays: a rising half sun on the foot
        const cx = fw * 0.5, cy = h + 1;
        g.fillStyle = 'rgba(255, 250, 220, 0.55)';
        for (let i = 0; i < 7; i++) {
            const a = Math.PI + (Math.PI * (i + 0.5)) / 7;
            g.beginPath();
            g.moveTo(cx, cy);
            g.lineTo(cx + Math.cos(a - 0.09) * w, cy + Math.sin(a - 0.09) * w);
            g.lineTo(cx + Math.cos(a + 0.09) * w, cy + Math.sin(a + 0.09) * w);
            g.closePath();
            g.fill();
        }
        g.fillStyle = '#FFF1B8';
        g.strokeStyle = ink;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, h * 0.42, Math.PI, TAU);
        g.fill();
        g.stroke();
    } else { // chevron band
        g.strokeStyle = ink;
        g.lineWidth = 1.3;
        const s = Math.max(5, h * 0.36);
        g.beginPath();
        for (let x = 4; x < fw - 2; x += s) {
            g.moveTo(x, h * 0.3);
            g.lineTo(x + s * 0.45, h * 0.52);
            g.lineTo(x, h * 0.74);
        }
        g.stroke();
    }
    // Shared identity: honey inner bevel.
    g.strokeStyle = 'rgba(255, 246, 205, 0.75)';
    g.lineWidth = 1;
    silhouette(g, kind, w, h);
    g.save();
    g.translate(1, 1);
    g.scale((w - 2) / w, (h - 2) / h);
    silhouette(g, kind, w, h);
    g.restore();
    g.stroke();
    silhouette(g, kind, w, h);
    bevel(g, w, h, 'rgba(255, 252, 230, 0.8)', 'rgba(110, 60, 8, 0.6)');
    g.restore();
}

// ---- Blue diamond: table cut, zigzag facets, brilliant, shard crown ----
function crystal(g, spec) {
    const { w, h, fw, variant: v } = spec;
    const kind = ['hex', 'rect', 'chamfer', 'crown'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, ['#B4EEFF', '#5BB8E2', '#1F6E9C']);
    g.fillRect(0, 0, w, h);
    texture(g, w, h, spec, 1045, 0.3);
    const light = 'rgba(235, 250, 255, 0.55)', dark = 'rgba(16, 70, 110, 0.35)';
    g.strokeStyle = 'rgba(240, 252, 255, 0.85)';
    g.lineWidth = 0.9;
    if (v === 0) { // table cut
        const p = Math.min(h * 0.4, w * 0.12), tx = p + 3, ty = h * 0.3;
        g.fillStyle = light;
        g.fillRect(tx, ty, fw - 2 * tx, h * 0.4);
        g.beginPath();
        poly(g, [[tx, ty], [fw - tx, ty], [fw - tx, h - ty], [tx, h - ty]]);
        for (const [a, b] of [[[tx, ty], [p, 0]], [[fw - tx, ty], [w - p, 0]], [[tx, h - ty], [p, h]], [[fw - tx, h - ty], [w - p, h]], [[tx, ty], [0, h / 2]], [[tx, h - ty], [0, h / 2]]]) {
            g.moveTo(a[0], a[1]);
            g.lineTo(b[0], b[1]);
        }
        g.stroke();
    } else if (v === 1) { // zigzag facet row
        const s = Math.max(6, h * 0.5);
        for (let x = 0, i = 0; x < w; x += s / 2, i++) {
            g.fillStyle = i % 2 ? dark : light;
            g.beginPath();
            poly(g, i % 2 ? [[x, h], [x + s / 2, 0], [x + s, h]] : [[x, 0], [x + s / 2, h], [x + s, 0]]);
            g.fill();
        }
        g.beginPath();
        g.moveTo(0, 0.5);
        for (let x = 0, i = 0; x <= w + s; x += s / 2, i++) g.lineTo(x, i % 2 ? h - 0.5 : 0.5);
        g.stroke();
    } else if (v === 2) { // brilliant: radial facets from one point
        const cx = fw * 0.45, cy = h * 0.45;
        const rim = [[0, 0], [w * 0.3, 0], [w * 0.65, 0], [w, 0], [w, h * 0.55], [w, h], [w * 0.6, h], [w * 0.25, h], [0, h], [0, h * 0.5]];
        rim.forEach((p, i) => {
            const q = rim[(i + 1) % rim.length];
            g.fillStyle = i % 2 ? dark : light;
            g.beginPath();
            poly(g, [[cx, cy], p, q]);
            g.fill();
        });
        g.beginPath();
        for (const p of rim) {
            g.moveTo(cx, cy);
            g.lineTo(p[0], p[1]);
        }
        g.stroke();
    } else { // shard crown: a facet line under each peak
        const n = Math.max(3, Math.round(w / 11));
        for (let i = 0; i < n; i++) {
            g.fillStyle = i % 2 ? dark : light;
            g.fillRect((w * i) / n, 0, w / (2 * n), h);
            g.beginPath();
            g.moveTo((w * (i + 0.5)) / n, 0);
            g.lineTo((w * (i + 0.5)) / n - 1.5, h);
            g.stroke();
        }
    }
    silhouette(g, kind, w, h);
    bevel(g, w, h, 'rgba(255, 255, 255, 0.75)', 'rgba(10, 50, 80, 0.55)');
    g.restore();
}

// ---- Living bark: roots, shoots, end grain, vine wrap ----
function bark(g, spec) {
    const { w, h, fw, variant: v } = spec;
    const kind = ['pill', 'rect', 'round', 'chamfer'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, ['#7C6A38', '#5A4826', '#33280F']);
    g.fillRect(0, 0, w, h);
    // Shared identity: bark ridges and a living green crown.
    g.strokeStyle = 'rgba(28, 20, 6, 0.5)';
    g.lineWidth = 0.9;
    for (let i = 0; i < 4; i++) {
        const y = h * (0.3 + i * 0.17);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y - 1.5 * ((i + v) % 2 ? 1 : -1), w * 0.6, y + 1.5, w, y);
        g.stroke();
    }
    g.fillStyle = '#6FCB4A';
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0, i = 0; x <= w; x += 3, i++) g.lineTo(x, 1.6 + ((i + v) % 3) * 0.7);
    g.lineTo(w, 0);
    g.closePath();
    g.fill();
    const green = '#9CF06A', stem = '#5FBF3A';
    if (v === 0) { // roots trailing along the foot
        g.strokeStyle = 'rgba(214, 180, 120, 0.75)';
        g.lineWidth = 1.1;
        for (const [x0, x1] of [[0.1, 0.45], [0.38, 0.8], [0.62, 0.95]]) {
            g.beginPath();
            g.moveTo(fw * x0, h * 0.58);
            g.quadraticCurveTo(fw * (x0 + x1) / 2, h * 1.05, fw * x1, h * 0.8);
            g.stroke();
        }
    } else if (v === 1) { // twin shoots
        for (const [dx, tall] of [[-0.12, 0.25], [0.1, 0.4]]) {
            const x = fw * (0.5 + dx), base = h - 2;
            g.strokeStyle = stem;
            g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(x, base);
            g.quadraticCurveTo(x - 1, h * 0.6, x + 0.5, h * tall);
            g.stroke();
            g.fillStyle = green;
            leafShape(g, x + 0.5, h * tall + 1, Math.min(6, h * 0.36), 2.2, -0.5);
            g.fill();
            leafShape(g, x + 0.5, h * tall + 1, Math.min(6, h * 0.36), 2.2, Math.PI + 0.5);
            g.fill();
        }
    } else if (v === 2) { // end grain rings at the left end, a bud on top
        const cx = Math.min(8, w * 0.17), cy = h * 0.55;
        g.fillStyle = '#B8935A';
        g.beginPath();
        g.ellipse(cx, cy, cx * 0.7, h * 0.34, 0, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(70, 46, 16, 0.85)';
        g.lineWidth = 0.8;
        for (const k of [0.66, 0.36]) {
            g.beginPath();
            g.ellipse(cx, cy, cx * 0.7 * k, h * 0.34 * k, 0, 0, TAU);
            g.stroke();
        }
        g.fillStyle = green;
        leafShape(g, fw * 0.6, h * 0.45, Math.min(7, h * 0.42), 2.4, -0.4);
        g.fill();
    } else { // vine wrap with leaves at the crests
        g.strokeStyle = stem;
        g.lineWidth = 1.3;
        g.beginPath();
        for (let x = 0; x <= w; x += 1) g.lineTo(x, h * 0.55 + Math.sin((x / w) * TAU * 1.5) * h * 0.25);
        g.stroke();
        g.fillStyle = green;
        for (let k = 0; k < 3; k++) {
            const x = (w * (k + 0.5 / 3 + (1 / 6))) / 3;
            const y = h * 0.55 + Math.sin((x / w) * TAU * 1.5) * h * 0.25;
            leafShape(g, x, y, Math.min(6, h * 0.36), 2.2, k % 2 ? 0.6 : -0.6);
            g.fill();
        }
    }
    silhouette(g, kind, w, h);
    bevel(g, w, h, 'rgba(200, 255, 170, 0.45)');
    g.restore();
}

// ---- TNT bundle: chunky red sticks, visible binding and fuse; chain charges carry the TNT banner ----
function tnt(g, spec) {
    const { w, h, fw, variant: v, chain } = spec;
    const kind = ['rect', 'round', 'chamfer', 'pill'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, chain ? ['#4A1A10', '#2A0E08'] : ['#5A3420', '#2E1A0E']);
    g.fillRect(0, 0, w, h);
    if (!chain) { // ordinary charges sit on a plank backing
        g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        g.lineWidth = 0.8;
        for (const f of [0.34, 0.67]) {
            g.beginPath();
            g.moveTo(0, h * f);
            g.lineTo(w, h * f);
            g.stroke();
        }
    }
    // The bundle fills most of the free width: more sticks on wide tiles, never fewer than three.
    const fan = v === 2 ? 0.6 : 0;
    const stick = Math.max(4.6, Math.min(9, h * [0.42, 0.36, 0.42, 0.3][v]));
    const count = Math.max(3, Math.min(12, Math.round((fw * (chain ? 0.8 : 0.62)) / stick) + (v === 3 ? 1 : 0)));
    const span = Math.min(fw - 6, (count + fan) * stick);
    const sw = span / (count + fan);
    const x0 = (fw - span) / 2, top = 3.2, bottom = h - 1.8;
    for (let i = 0; i < count; i++) {
        g.save();
        const x = x0 + i * sw + fan * sw * 0.5;
        if (v === 2) { // fanned bundle
            g.translate(x + sw / 2, bottom);
            g.rotate((i - (count - 1) / 2) * Math.min(0.12, 0.5 / count));
            g.translate(-(x + sw / 2), -bottom);
        }
        const body = g.createLinearGradient(x, 0, x + sw, 0);
        body.addColorStop(0, '#FF8A66');
        body.addColorStop(0.35, '#E8341E');
        body.addColorStop(1, '#8E140C');
        g.fillStyle = body;
        g.beginPath();
        g.roundRect(x + 0.3, top, sw - 0.6, bottom - top, Math.min(sw * 0.45, 3));
        g.fill();
        g.strokeStyle = '#3A0804';
        g.lineWidth = 0.8;
        g.stroke();
        g.fillStyle = 'rgba(255, 236, 214, 0.85)'; // highlight along each stick
        g.fillRect(x + sw * 0.22, top + 1.4, Math.max(0.8, sw * 0.16), (bottom - top) * 0.55);
        g.fillStyle = '#FFB9A0'; // end cap
        g.beginPath();
        g.ellipse(x + sw / 2, top + 0.9, sw * 0.36, 0.9, 0, 0, TAU);
        g.fill();
        g.restore();
    }
    const by = h * 0.55;
    if (chain) {
        // High-contrast banner: the chain charge is always labelled.
        // It sits low so the stick tops, caps and fuse stay visible above it.
        // Narrower than the bundle, so red sticks show on both sides as well as above.
        const bh = Math.max(8.5, Math.min(13, h * 0.56));
        g.font = `900 ${bh}px "Trebuchet MS", Arial, sans-serif`;
        const bw = Math.min(span - 2, g.measureText('TNT').width + 6), bx = x0 + (span - bw) / 2;
        const cy = h - 1.4 - bh / 2;
        g.fillStyle = '#FFF4D6';
        g.fillRect(bx, cy - bh / 2, bw, bh);
        g.strokeStyle = '#2A0402';
        g.lineWidth = 1;
        g.strokeRect(bx + 0.5, cy - bh / 2 + 0.5, bw - 1, bh - 1);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#B0140A';
        g.fillText('TNT', bx + bw / 2, cy + bh * 0.08, bw - 3);
    } else if (v === 0) { // rope binding
        g.fillStyle = '#E3BF78';
        g.fillRect(x0 - 1, by - 2, span + 2, 3.6);
        g.strokeStyle = 'rgba(90, 56, 16, 0.9)';
        g.lineWidth = 0.7;
        g.beginPath();
        for (let x = x0; x < x0 + span; x += 2) {
            g.moveTo(x, by + 1.6);
            g.lineTo(x + 1.4, by - 2);
        }
        g.stroke();
    } else if (v === 1) { // two black tape bands
        g.fillStyle = '#1A1210';
        for (const f of [0.38, 0.72]) g.fillRect(x0 - 1, h * f - 1.3, span + 2, 2.6);
        g.fillStyle = 'rgba(255, 255, 255, 0.3)';
        for (const f of [0.38, 0.72]) g.fillRect(x0 - 1, h * f - 1.3, span + 2, 0.6);
    } else if (v === 2) { // brass band
        g.fillStyle = palette.brass;
        g.fillRect(x0, by - 1.8, span, 3.6);
        g.fillStyle = palette.brassShade;
        g.fillRect(x0, by + 1, span, 0.8);
    } else { // crossed twine
        g.strokeStyle = '#E3BF78';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x0, top + 2);
        g.lineTo(x0 + span, bottom - 2);
        g.moveTo(x0 + span, top + 2);
        g.lineTo(x0, bottom - 2);
        g.stroke();
    }
    // Fuse and spark, kept inside the tile.
    const fx = x0 + span * [0.5, 0.62, 0.4, 0.55][v];
    g.strokeStyle = '#2A1A10';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(fx, top + 0.5);
    g.quadraticCurveTo(fx + 3, -1, fx + 6, 2);
    g.stroke();
    g.fillStyle = '#FFE46A';
    g.beginPath();
    g.arc(fx + 6, 2, 1.6, 0, TAU);
    g.fill();
    silhouette(g, kind, w, h);
    bevel(g, w, h, 'rgba(255, 200, 170, 0.5)', 'rgba(20, 4, 2, 0.7)');
    g.restore();
}

// ---- Glass and mist panes: clear, reinforced (two hits) and veiled (hidden, revealed, hardened) ----
function pane(g, spec) {
    const { w, h, variant: v, mist, hidden, durability } = spec;
    const kind = ['rect', 'round', 'chamfer', 'hex'][v];
    const edge = mist ? palette.mist : palette.water;
    const reinforced = durability >= 2;
    g.lineJoin = 'round';
    if (hidden) {
        // Veiled: faint violet fill and a dashed outline; each variant keeps its own dash rhythm.
        silhouette(g, kind, w, h);
        g.fillStyle = 'rgba(209, 172, 255, 0.08)';
        g.fill();
        g.save();
        g.translate(1, 1);
        g.scale((w - 2) / w, (h - 2) / h);
        silhouette(g, kind, w, h);
        g.restore();
        g.strokeStyle = 'rgba(209, 172, 255, 0.8)';
        g.lineWidth = 1.6;
        g.setLineDash([[5, 4], [2, 3], [8, 3, 2, 3], [3, 2, 1, 2]][v]);
        g.stroke();
        if (reinforced) { // hardened mist: a second dashed frame
            g.lineWidth = 1;
            const inset = kind === 'hex' ? Math.min(h * 0.4, w * 0.12) : 0;
            g.strokeRect(4 + inset * 0.5, 4, w - 8 - inset, h - 8);
        }
        g.setLineDash([]);
        // A faint wisp, never strong enough to read as a solid pane.
        g.strokeStyle = 'rgba(209, 172, 255, 0.35)';
        g.lineWidth = 1;
        g.beginPath();
        const y = h * [0.5, 0.42, 0.58, 0.5][v];
        g.moveTo(w * 0.22, y);
        g.bezierCurveTo(w * 0.38, y - 3, w * 0.5, y + 3, w * 0.7, y);
        g.stroke();
        return;
    }
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = mist ? 'rgba(209, 172, 255, 0.2)' : 'rgba(129, 222, 255, 0.16)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255, 255, 255, 0.12)';
    g.fillRect(0, 0, w, h * 0.35);
    g.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    g.lineWidth = 1.2;
    if (v === 0) { // twin streaks
        for (const f of [0.2, 0.3]) {
            g.beginPath();
            g.moveTo(w * f, h - 3);
            g.lineTo(w * f + h * 0.55, 3);
            g.stroke();
        }
    } else if (v === 1) { // curved reflection and glints
        g.beginPath();
        g.arc(w * 0.3, h * 1.2, h * 0.95, Math.PI * 1.2, Math.PI * 1.55);
        g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, 0.8)';
        for (const [x, y] of [[0.7, 0.3], [0.76, 0.55]]) {
            g.beginPath();
            g.arc(w * x, h * y, 0.9, 0, TAU);
            g.fill();
        }
    } else if (v === 2) { // centre mullion, one streak per light
        g.strokeStyle = edge;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(w / 2, 1);
        g.lineTo(w / 2, h - 1);
        g.stroke();
        g.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        for (const f of [0.14, 0.64]) {
            g.beginPath();
            g.moveTo(w * f, h - 3);
            g.lineTo(w * f + h * 0.45, 3);
            g.stroke();
        }
    } else { // leaded lattice
        g.strokeStyle = mist ? 'rgba(209, 172, 255, 0.5)' : 'rgba(129, 222, 255, 0.55)';
        g.lineWidth = 0.8;
        const s = Math.max(6, h * 0.6);
        g.beginPath();
        for (let x = -h; x < w + h; x += s) {
            g.moveTo(x, 0);
            g.lineTo(x + h, h);
            g.moveTo(x + h, 0);
            g.lineTo(x, h);
        }
        g.stroke();
    }
    g.restore();
    // Frame: one for a single-hit pane, a reinforced double frame while two hits remain.
    g.save();
    g.translate(0.8, 0.8);
    g.scale((w - 1.6) / w, (h - 1.6) / h);
    silhouette(g, kind, w, h);
    g.restore();
    g.strokeStyle = edge;
    g.lineWidth = 1.6;
    g.stroke();
    if (reinforced) {
        g.lineWidth = 1.2;
        const inset = kind === 'hex' ? Math.min(h * 0.4, w * 0.12) : 0;
        g.strokeRect(3.5 + inset * 0.5, 3.5, w - 7 - inset, h - 7);
        g.fillStyle = edge;
        if (v === 1 || v === 3) { // corner bolts
            for (const x of [3.5 + inset * 0.5, w - 3.5 - inset * 0.5]) for (const y of [3.5, h - 3.5]) {
                g.beginPath();
                g.arc(x, y, 1.3, 0, TAU);
                g.fill();
            }
        } else { // wire ties across the gap
            for (const x of [w * 0.33, w * 0.66]) {
                g.fillRect(x - 0.6, 1, 1.2, 3);
                g.fillRect(x - 0.6, h - 4, 1.2, 3);
            }
        }
    }
}

// ---- Gate bars and matching sun switches ----
function sun(g, x, y, r, style, color) {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = Math.max(1, r * 0.3);
    g.beginPath();
    g.arc(x, y, r * 0.48, 0, TAU);
    if (style === 1) g.fill();
    else g.stroke();
    const rays = [8, 12, 8, 4][style];
    g.beginPath();
    for (let i = 0; i < rays; i++) {
        const a = (i * TAU) / rays + (style === 3 ? Math.PI / 4 : 0);
        const r0 = r * 0.72, r1 = r * (style === 1 ? 0.98 : 1.1);
        if (style === 2) { // stepped, squared rays
            g.rect(x + Math.cos(a) * r0 - 0.8, y + Math.sin(a) * r0 - 0.8, 1.6, 1.6);
        } else {
            g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
            g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        }
    }
    if (style === 2) g.fill();
    else g.stroke();
}

function gate(g, spec) {
    const { w, h, variant: v } = spec;
    const kind = ['rect', 'chamfer', 'crown', 'round'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, ['#1E3A3C', '#10272A']);
    g.fillRect(0, 0, w, h);
    const bars = [[0.12, 0.27, 0.73, 0.88], [0.1, 0.22, 0.34, 0.66, 0.78, 0.9], [0.15, 0.3, 0.7, 0.85], [0.12, 0.27, 0.73, 0.88]][v];
    if (v === 1 || v === 3) { // cross rails
        g.fillStyle = '#6F8682';
        for (const f of v === 1 ? [0.5] : [0.3, 0.7]) g.fillRect(1, h * f - 1, w - 2, 2);
    }
    for (const f of bars) {
        const x = w * f;
        g.fillStyle = palette.deepWater;
        g.fillRect(x - 2.5, 0, 5, h);
        const bar = g.createLinearGradient(x - 1.5, 0, x + 1.5, 0);
        bar.addColorStop(0, '#D8E6E2');
        bar.addColorStop(1, '#6F8682');
        g.fillStyle = bar;
        g.fillRect(x - 1.5, v === 2 ? 3 : 0, 3, h);
        if (v === 2) { // spear tips
            g.beginPath();
            poly(g, [[x - 2, 3.4], [x, 0.6], [x + 2, 3.4]]);
            g.fill();
        }
    }
    // The matching sun medallion: the same mark as the switch that opens it.
    const r = h * 0.38;
    g.fillStyle = '#10272A';
    g.beginPath();
    g.arc(w / 2, h / 2, r * 1.15, 0, TAU);
    g.fill();
    sun(g, w / 2, h / 2, r, spec.sun, palette.brass);
    silhouette(g, kind, w, h);
    g.lineWidth = 2;
    g.strokeStyle = palette.brassShade;
    g.stroke();
    g.restore();
}

function sunSwitch(g, spec) {
    const { w, h, variant: v } = spec;
    const kind = ['rect', 'round', 'chamfer', 'hex'][v];
    silhouette(g, kind, w, h);
    g.save();
    g.clip();
    g.fillStyle = vertical(g, h, [palette.honey, '#F2B448', palette.brassShade]);
    g.fillRect(0, 0, w, h);
    if (v === 3) { // lozenge frame
        g.strokeStyle = 'rgba(90, 46, 16, 0.55)';
        g.lineWidth = 1;
        g.beginPath();
        poly(g, [[w / 2, 1.5], [w / 2 + h * 0.9, h / 2], [w / 2, h - 1.5], [w / 2 - h * 0.9, h / 2]]);
        g.stroke();
    } else if (v === 1) { // radiant glow ring
        g.fillStyle = 'rgba(255, 252, 230, 0.5)';
        g.beginPath();
        g.arc(w / 2, h / 2, h * 0.5, 0, TAU);
        g.fill();
    } else if (v === 2) { // side tabs
        g.fillStyle = 'rgba(90, 46, 16, 0.4)';
        g.fillRect(3, h * 0.35, w * 0.16, h * 0.3);
        g.fillRect(w - 3 - w * 0.16, h * 0.35, w * 0.16, h * 0.3);
    }
    sun(g, w / 2, h / 2, h * 0.38, spec.sun, '#5A2E10');
    silhouette(g, kind, w, h);
    g.lineWidth = 2.4;
    g.strokeStyle = '#5A2E10';
    g.stroke();
    g.restore();
}

const painters = {
    standard: jade, metal: bronze, gold, diamond: crystal, regenerating: bark, explosive: tnt,
    glass: pane, hardened: pane, mist: pane, hardenedMist: pane, gate, switch: sunSwitch
};

export const MATERIAL_TYPES = Object.freeze(Object.keys(painters));

/**
 * Paint one brick face into `g` (already scaled to brick units).
 * spec: { type, variant 0-3, w, h, fw (motif width left of the hit counter), chain, mist, hidden, durability, atlas }
 */
export function paintMaterial(g, spec) {
    const paint = painters[spec.type];
    if (!paint) return false;
    g.save();
    paint(g, spec);
    g.restore();
    return true;
}
