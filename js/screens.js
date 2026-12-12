// Non-playing scenes for the Sun Gate shell (docs/visual-design.md).
// Canvas: drawScreen(game, ctx) paints menu, settings, defeat and victory scenery; drawClearCard(...) is
// called by the playfield during level transitions. DOM: mountShell(...) owns the semantic HTML layer.
// No DOM, image or timer access happens at import time, so Node-side tools can import Game.js safely.
import { campaignHref } from './route.js';
import { palette, font, drawCrest, drawTimber, drawPin, drawGiftCharm } from './theme.js';

const SIZE = 900;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let motionQuery;
const reducedMotion = () => {
    if (motionQuery === undefined) {
        motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    }
    return !!motionQuery?.matches;
};

/** Which scene the game is showing: start | settings | defeat | victory | playing. */
export function screenOf(game) {
    if (game.gameState === 'gameOver') {
        return game.levelManager?.levelState === 'game_completed' ? 'victory' : 'defeat';
    }
    return game.gameState === 'start' || game.gameState === 'settings' ? game.gameState : 'playing';
}

// ---------------------------------------------------------------------------------------------
// Bounded caches: one backdrop per scene, one crest sprite per size/unfurl, one clear beam.
// ---------------------------------------------------------------------------------------------

const cache = new Map();

function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function ready(img) {
    return !!(img && img.complete && img.naturalWidth);
}

function cached(key, w, h, paint) {
    let entry = cache.get(key);
    if (!entry) {
        entry = surface(w, h);
        paint(entry.getContext('2d'));
        cache.set(key, entry);
    }
    return entry;
}

function crestSprite(size, unfurl = 0) {
    const pad = Math.ceil(size * 1.4);
    return cached(`crest:${size}:${unfurl}`, pad * 2, pad * 2, ctx => drawCrest(ctx, pad, pad, size, { unfurl }));
}

function drawCrestSprite(ctx, x, y, size, unfurl = 0) {
    const sprite = crestSprite(size, unfurl);
    ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
}

/** Soft dark pool that seats type on painted scenery. Matte, no glass. */
function shade(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx / ry, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, `rgba(6, 29, 33, ${alpha})`);
    g.addColorStop(0.6, `rgba(6, 29, 33, ${alpha * 0.7})`);
    g.addColorStop(1, 'rgba(6, 29, 33, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function band(ctx, y0, y1, from, to) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(6, 29, 33, ${from})`);
    g.addColorStop(1, `rgba(6, 29, 33, ${to})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, SIZE, y1 - y0);
}

/** Carved timber frame for screens without the painted border. */
function paintFrame(ctx) {
    const t = 14;
    drawTimber(ctx, 0, 0, SIZE, t + 3, { cut: 0 });
    drawTimber(ctx, 0, SIZE - t - 3, SIZE, t + 3, { cut: 0 });
    drawTimber(ctx, 0, 0, t, SIZE, { cut: 0 });
    drawTimber(ctx, SIZE - t, 0, t, SIZE, { cut: 0 });
    ctx.fillStyle = 'rgba(255, 231, 166, 0.35)';
    ctx.fillRect(t, t + 1, SIZE - t * 2, 1);
    ctx.fillRect(t, t, 1, SIZE - t * 2);
    ctx.fillStyle = 'rgba(6, 29, 33, 0.8)';
    ctx.fillRect(SIZE - t - 1, t, 1, SIZE - t * 2);
    for (const x of [t / 2, 450, SIZE - t / 2]) {
        for (const y of [t / 2 + 1, SIZE - t / 2 - 1]) drawPin(ctx, x, y, 6);
    }
    for (const x of [t / 2, SIZE - t / 2]) drawPin(ctx, x, 450, 6);
}

/** Procedural fallback while images load: deep water, canopy wash and two leaf silhouettes. */
function paintFallback(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, SIZE);
    g.addColorStop(0, palette.canopy);
    g.addColorStop(1, palette.deepWater);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = 'rgba(97, 229, 193, 0.07)';
    for (const [x, flip] of [[90, 1], [810, -1]]) {
        ctx.save();
        ctx.translate(x, 140);
        ctx.scale(flip * 1.6, 1.6);
        ctx.rotate(0.5);
        ctx.beginPath();
        ctx.moveTo(0, 120);
        ctx.bezierCurveTo(-70, 90, -80, -20, 0, -90);
        ctx.bezierCurveTo(80, -20, 70, 90, 0, 120);
        ctx.fill();
        ctx.restore();
    }
}

/** The valley without its baked rails, pad and orb: the same crop the playfield uses. */
function paintValley(ctx, img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    ctx.drawImage(img, w * 0.03, h * 0.03, w * 0.94, h * 0.74, 0, 0, SIZE, SIZE);
}

/** Dimensional wordmark: dark 4-unit outline, 5-unit wood extrusion, pale honey face, thin top gleam. */
function paintWordmark(ctx) {
    const lines = [
        { text: 'Jungle', y: 168, width: 330 },
        { text: 'Arkanoid', y: 262, width: 558 }
    ];
    for (const line of lines) {
        ctx.font = font(100, 700, 'display');
        line.size = Math.min(110, 100 * line.width / ctx.measureText(line.text).width);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';

    // Canopy shadow behind the letters only.
    ctx.save();
    ctx.shadowColor = 'rgba(6, 29, 33, 0.92)';
    ctx.shadowBlur = 34;
    for (const { text, y, size } of lines) {
        ctx.font = font(size, 700, 'display');
        ctx.fillStyle = 'rgba(6, 29, 33, 0.7)';
        ctx.strokeStyle = 'rgba(6, 29, 33, 0.7)';
        ctx.lineWidth = 22;
        ctx.strokeText(text, 450, y);
        ctx.fillText(text, 450, y);
    }
    ctx.restore();

    for (const { text, y, size } of lines) {
        ctx.font = font(size, 700, 'display');
        // Outline around face and extrusion.
        ctx.strokeStyle = palette.deepWater;
        ctx.lineWidth = 8;
        for (let d = 5; d >= 0; d--) ctx.strokeText(text, 450 + d * 0.6, y + d);
        // Wood extrusion, darkest at depth.
        for (let d = 5; d >= 1; d--) {
            ctx.fillStyle = d > 3 ? palette.ironwoodEdge : palette.ironwood;
            ctx.fillText(text, 450 + d * 0.6, y + d);
        }
        // Pale honey face, warm toward the base.
        const face = ctx.createLinearGradient(0, y - size * 0.72, 0, y);
        face.addColorStop(0, '#FFF3CF');
        face.addColorStop(0.55, palette.honey);
        face.addColorStop(1, palette.brass);
        ctx.fillStyle = face;
        ctx.fillText(text, 450, y);
        // Thin top gleam.
        const gleam = ctx.createLinearGradient(0, y - size * 0.72, 0, y - size * 0.5);
        gleam.addColorStop(0, 'rgba(255, 255, 255, 0)');
        gleam.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
        gleam.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
        gleam.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gleam;
        ctx.fillText(text, 450, y);
    }
}

const scenes = {
    start(ctx, game) {
        if (ready(game.frontImg)) ctx.drawImage(game.frontImg, 0, 0, SIZE, SIZE);
        else paintFallback(ctx);
        // Seat the action stack (and the developer footer, when shown) on matte shade; leave waterfalls, sunset and frogs.
        shade(ctx, 450, 498, 300, 128, 0.66);
        if (game.developerMode) shade(ctx, 450, 846, 330, 52, 0.72);
        paintWordmark(ctx);
    },
    settings(ctx, game) {
        if (ready(game.backImg)) paintValley(ctx, game.backImg);
        else paintFallback(ctx);
        ctx.fillStyle = 'rgba(6, 29, 33, 0.66)';
        ctx.fillRect(0, 0, SIZE, SIZE);
        band(ctx, 600, SIZE, 0, 1);
        band(ctx, 0, 150, 0.4, 0);
        paintFrame(ctx);
    },
    defeat(ctx, game) {
        if (ready(game.gameOverImg)) ctx.drawImage(game.gameOverImg, 0, 0, SIZE, SIZE);
        else paintFallback(ctx);
        // Canopy band for the tally, base band for the return plank. Baked title and faces stay clear.
        band(ctx, 0, 230, 0.82, 0);
        band(ctx, 730, SIZE, 0, 0.82);
    },
    victory(ctx, game) {
        if (ready(game.frontImg)) ctx.drawImage(game.frontImg, 0, 0, SIZE, SIZE);
        else paintFallback(ctx);
        band(ctx, 0, 420, 0.55, 0);
        shade(ctx, 450, 300, 330, 120, 0.72);
        shade(ctx, 450, 815, 260, 56, 0.6);
        drawCrestSprite(ctx, 450, 132, 64, 1);
    }
};

function imageFor(scene, game) {
    return scene === 'settings' ? game.backImg : scene === 'defeat' ? game.gameOverImg : game.frontImg;
}

function backdrop(scene, game) {
    const loaded = ready(imageFor(scene, game));
    return cached(`scene:${scene}:${loaded}`, SIZE, SIZE, ctx => scenes[scene](ctx, game));
}

// ---------------------------------------------------------------------------------------------
// Public canvas API
// ---------------------------------------------------------------------------------------------

let lastScene = null;
let enteredAt = 0;

/** Paint the full 900 × 900 frame for any non-playing state. Balanced save/restore, cached art. */
export function drawScreen(game, ctx) {
    const scene = screenOf(game);
    if (scene === 'playing') return;
    if (scene !== lastScene) {
        lastScene = scene;
        enteredAt = now();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(backdrop(scene, game), 0, 0);

    if (scene === 'start') {
        // One 220 ms crest settle on entry; vines follow the crest.
        const t = reducedMotion() ? 1 : Math.min(1, (now() - enteredAt) / 220);
        const ease = 1 - (1 - t) ** 3;
        const y = 66 - (1 - ease) * 22;
        drawVines(ctx, y);
        drawCrestSprite(ctx, 450, y, 30);
    } else if (scene === 'settings') {
        drawCrestSprite(ctx, 450, 56, 22);
    }
    ctx.restore();
}

function drawVines(ctx, crestY) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
        const x0 = 450 + side * 58;
        const x1 = 450 + side * 20;
        const y1 = crestY - 16;
        for (const [width, color] of [[6, palette.deepWater], [3, '#3E9A6E']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(x0, 6);
            ctx.bezierCurveTo(x0 + side * 6, y1 * 0.45, x1 + side * 14, y1 * 0.7, x1, y1);
            ctx.stroke();
        }
        // Two small leaves per vine.
        for (const k of [0.38, 0.7]) {
            const lx = x0 + (x1 - x0) * k + side * 6;
            const ly = 6 + (y1 - 6) * k;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(side * 0.9);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(5, -6, 13, 0);
            ctx.quadraticCurveTo(5, 6, 0, 0);
            ctx.fillStyle = palette.deepWater;
            ctx.fill();
            ctx.scale(0.8, 0.7);
            ctx.translate(1.5, 0);
            ctx.fillStyle = palette.jade;
            ctx.fill();
            ctx.restore();
        }
    }
    ctx.restore();
}

/**
 * Level-clear crossbeam with the crest. The playfield dims the field and calls this while the level
 * is transitioning. `progress` is 0..1 through the existing transition delay; nothing waits on it.
 */
export function drawClearCard(ctx, level, maxLevel, progress = 1) {
    const beam = cached('clear-beam', 540, 190, c => {
        drawTimber(c, 20, 54, 500, 116, { cut: 8 });
        drawPin(c, 44, 112, 5);
        drawPin(c, 496, 112, 5);
        drawCrest(c, 270, 44, 34);
    });
    const fade = reducedMotion() ? 1 : Math.min(1, Math.max(0, progress) * 5);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(beam, 450 - 270, 336);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.honey;
    ctx.font = font(48, 700, 'display');
    ctx.fillText(`Level ${level} clear`, 450, 446);
    ctx.fillStyle = palette.secondary;
    ctx.font = font(20, 700);
    ctx.fillText(level < maxLevel ? `Next · Level ${level + 1}` : 'Final board cleared', 450, 482);
    ctx.restore();
}

/** Paint one settings/guide gift mark onto a small canvas element. */
export function paintGiftMark(canvas, type) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGiftCharm(ctx, type, canvas.width / 2, canvas.height / 2, canvas.width * 0.86);
}

/** Paint the crest onto a standalone canvas (guide masthead). */
export function paintCrest(canvas, unfurl = 0) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCrest(ctx, canvas.width / 2, canvas.height / 2, canvas.width * 0.36, { unfurl });
}

// ---------------------------------------------------------------------------------------------
// Semantic HTML layer
// ---------------------------------------------------------------------------------------------

const GIFT_NAMES = {
    EXPAND_PADDLE: 'Expand paddle', ENERGY_BOOST: 'Energy boost', SHIELD: 'Shield', MULTI_BALL: 'Multi ball',
    POWER_SHOT: 'Power shot', BONUS_POINTS: 'Bonus points', ENERGY_FREE: 'Energy free', SLOW_BALL: 'Slow ball'
};

const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children);
    return node;
};
const kbd = text => el('kbd', { text });

/**
 * Build the HTML layer once and keep it in sync with the game. Every activation routes once through
 * an existing action: game.start(), game.restart(), the settings manager, or the game's own key handler.
 */
export function mountShell({ game, settings, root, live, presentTypes, practiceStart = null, developer = false }) {
    const container = root.closest('#game-container') || root.parentElement;
    const press = key => {
        const event = { key, repeat: false, preventDefault() {} };
        game.handleKeyDown(event);
        game.handleKeyUp(event);
    };
    const openSettings = () => (typeof game.openSettings === 'function' ? game.openSettings() : press('s'));

    // Menu ---------------------------------------------------------------------------------------
    const rim = () => el('i', { class: 'rim', 'aria-hidden': 'true' });
    const startButton = el('button', { type: 'button', class: 'plank', 'data-action': 'start' },
        rim(), el('span', { text: 'Start campaign' }), kbd('Space'));
    const aiButton = el('button', { type: 'button', class: 'chip', 'data-action': 'ai', 'aria-pressed': 'false' },
        kbd('A'), el('span', { text: 'AI' }));
    // Developer tools stay one discreet disclosure; their hotkeys work whether it is open or not.
    const devPanel = el('div', { class: 'dev-panel', id: 'dev-panel', hidden: true },
        el('div', { class: 'footer-row' },
            aiButton,
            el('button', { type: 'button', class: 'chip', 'data-action': 'demo' }, kbd('D'), el('span', { text: 'Demo' })),
            el('button', { type: 'button', class: 'chip', 'data-action': 'tests' }, kbd('T'), el('span', { text: 'Tests' }))));
    const devToggle = el('button', {
        type: 'button', class: 'chip dev-toggle', 'data-action': 'developer',
        'aria-expanded': 'false', 'aria-controls': 'dev-panel'
    }, el('span', { text: 'Developer' }), el('span', { class: 'dev-caret', 'aria-hidden': 'true', text: '▴' }));
    const debugLevels = game.debugConfig?.enabled ? game.debugConfig.availableLevels || [] : [];
    if (debugLevels.length) {
        devPanel.append(el('div', { class: 'footer-row debug-row', role: 'group', 'aria-label': 'Debug level jumps' },
            el('span', { class: 'debug-label', text: 'Level' }),
            ...debugLevels.map(level => el('button', {
                type: 'button', class: 'chip chip-level', 'data-action': 'level', 'data-level': level,
                'aria-label': `Start debug level ${level}`, text: String(level)
            }))));
    }
    // Public play has no developer footer at all; developer mode (?debug=1) shows the disclosure.
    const footer = developer ? el('div', { class: 'menu-footer' }, devPanel, devToggle) : null;
    const menu = el('section', { class: 'screen screen-start', 'data-scene': 'start', 'aria-labelledby': 'menu-title' },
        el('h2', { class: 'visually-hidden', id: 'menu-title', text: 'Campaign menu' }),
        el('div', { class: 'menu-actions' },
            startButton,
            el('p', { class: 'menu-hint', text: 'Move with the mouse or arrow keys. Aim with the paddle edges.' }),
            el('div', { class: 'crosspiece' },
                el('button', { type: 'button', class: 'engraved', 'data-action': 'guide' }, kbd('G'), el('span', { text: 'Field guide' })),
                el('button', { type: 'button', class: 'engraved', 'data-action': 'settings' }, kbd('S'), el('span', { text: 'Settings' })))),
        ...(footer ? [footer] : []));

    // Settings -----------------------------------------------------------------------------------
    const settingsTitle = el('h2', { id: 'settings-title', text: 'Settings' });
    const settingsRows = el('div', { class: 'rows', role: 'group', 'aria-labelledby': 'settings-title' });
    const giftList = el('ol', { class: 'gift-list', hidden: true, tabindex: '0', 'aria-label': 'Gifts. Use the arrow keys to scroll.' });
    const chooseHelp = el('span', { class: 'help-verb', text: ' Choose' });
    const settingsPanel = el('section', { class: 'screen screen-settings', 'data-scene': 'settings', 'aria-labelledby': 'settings-title' },
        el('div', { class: 'inset' },
            settingsTitle,
            giftList,
            settingsRows,
            el('p', { class: 'key-help' },
                el('span', {}, kbd('↑'), kbd('↓'), chooseHelp),
                el('span', {}, kbd('Space'), ' / ', kbd('Enter'), ' Select'),
                el('span', {}, kbd('Esc'), ' Menu'))));

    // End states ---------------------------------------------------------------------------------
    const endTitle = el('h2', { id: 'end-title' });
    const endLevel = el('span', { class: 'tally-level' });
    const endScore = el('strong', { class: 'tally-score' });
    const endNote = el('p', { class: 'end-note', hidden: true });
    const endButton = el('button', { type: 'button', class: 'plank', 'data-action': 'restart' },
        rim(), el('span', { text: 'Back to menu' }), kbd('Space'));
    const endPanel = el('section', { class: 'screen screen-end', 'aria-labelledby': 'end-title' },
        el('div', { class: 'tally' }, endTitle, el('p', { class: 'tally-line' }, endLevel, endScore), endNote),
        endButton);

    root.replaceChildren(menu, settingsPanel, endPanel);
    root.hidden = false;

    // Actions ------------------------------------------------------------------------------------
    const actions = {
        start: () => game.gameState === 'start' && game.start(),
        guide: () => location.assign(campaignHref({ guide: '' })),
        settings: () => game.gameState === 'start' && openSettings(),
        ai: () => developer && press('a'),
        demo: () => developer && press('d'),
        tests: () => developer && press('t'),
        developer: () => {
            if (!developer) return;
            const open = devPanel.hidden;
            devPanel.hidden = !open;
            devToggle.setAttribute('aria-expanded', String(open));
        },
        level: button => {
            if (!developer || game.gameState !== 'start') return;
            practice = true;
            game.startDebugLevel(Number(button.dataset.level));
        },
        restart: () => game.gameState === 'gameOver' && game.restart()
    };
    root.addEventListener('click', event => {
        const button = event.target.closest('button');
        // Clicks inside the layer never reach the document serve listener or the canvas.
        event.stopPropagation();
        if (!button || !root.contains(button)) return;
        if (button.dataset.row != null) {
            settings.selectedOption = Number(button.dataset.row);
            settings.selectOption(game);
        } else {
            actions[button.dataset.action]?.(button);
        }
        sync(true);
    });
    settingsRows.addEventListener('focusin', event => {
        const row = event.target.closest('[data-row]');
        if (row) settings.selectedOption = Number(row.dataset.row);
    });

    // Sync ---------------------------------------------------------------------------------------
    let scene = null;
    let settingsSig = '';
    let selected = -1;
    let aiOn = null;
    let runStart = null;
    // Provenance, not level number: guide links, ?level=N, debug jumps and demo are practice, even at level 1.
    let practice = practiceStart != null;
    let lastLevel = null;
    let lastLevelState = null;

    function renderSettings() {
        const page = settings.menuState;
        const options = settings.getCurrentMenuOptions();
        settingsTitle.textContent = { main: 'Settings', energy: 'Energy', sound: 'Sound', bonuses: 'Gift guide' }[page] || 'Settings';
        settingsPanel.dataset.page = page;
        giftList.hidden = page !== 'bonuses';
        if (page === 'bonuses' && !giftList.childElementCount) {
            const gifts = Object.entries(presentTypes()).sort((a, b) => (a[1].level || 1) - (b[1].level || 1));
            for (const [type, gift] of gifts) {
                const mark = el('canvas', { width: 64, height: 64, 'aria-hidden': 'true' });
                paintGiftMark(mark, type);
                const time = gift.duration ? `${Math.round(gift.duration / 1000)} s` : 'One use';
                giftList.append(el('li', {},
                    mark,
                    el('div', {},
                        el('h3', { text: GIFT_NAMES[type] || type.toLowerCase().replaceAll('_', ' ') }),
                        el('p', { text: gift.description || '' }),
                        el('p', { class: 'gift-meta' },
                            el('span', { text: time }),
                            el('span', { text: `From level ${gift.level || 1}` })))));
            }
        }
        settingsRows.replaceChildren(...options.map((option, index) => rowFor(page, option, index)));
        chooseHelp.textContent = page === 'bonuses' ? ' Scroll' : ' Choose';
        if (page === 'bonuses') {
            // Every entry starts at the first gift with the heading in view; Back stays reachable below.
            giftList.scrollTop = 0;
            settingsTitle.scrollIntoView({ block: 'start' });
            markScrollEdges();
        }
    }

    function markScrollEdges() {
        const scrollable = giftList.scrollHeight > giftList.clientHeight + 1;
        giftList.classList.toggle('more-above', scrollable && giftList.scrollTop > 1);
        giftList.classList.toggle('more-below', scrollable && giftList.scrollTop + giftList.clientHeight < giftList.scrollHeight - 1);
    }
    giftList.addEventListener('scroll', markScrollEdges, { passive: true });

    /** The element that actually scrolls the gift list in this layout: the list, the side panel or the page. */
    function giftScroller() {
        for (let node = giftList; node && node !== document.body; node = node.parentElement) {
            const overflow = getComputedStyle(node).overflowY;
            if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node;
        }
        return document.scrollingElement || document.documentElement;
    }

    function scrollGifts(direction) {
        const scroller = giftScroller();
        const step = (giftList.firstElementChild?.offsetHeight || 80) + 8;
        scroller.scrollBy({ top: direction * step, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }

    function rowState(option) {
        const [label, state] = option.split(': ');
        const toggle = state === 'ON' || state === 'OFF';
        return { label, state, toggle, shown: toggle ? (state === 'ON' ? 'On' : 'Off') : state };
    }

    /** Toggle and volume rows change text in place so focus never jumps. */
    function refreshRowText() {
        settings.getCurrentMenuOptions().forEach((option, index) => {
            const row = settingsRows.children[index];
            const { state, toggle, shown } = rowState(option);
            if (!row || !state) return;
            row.querySelector('.row-state').textContent = shown;
            if (toggle) row.setAttribute('aria-pressed', String(state === 'ON'));
        });
    }

    function rowFor(page, option, index) {
        const [label, state] = option.split(': ');
        const isBack = option === 'Back';
        const toggle = state === 'ON' || state === 'OFF';
        const text = isBack ? (page === 'main' ? 'Back to menu' : 'Back to settings') : label;
        const row = el('button', {
            type: 'button',
            class: 'row' + (isBack ? ' row-back' : ''),
            'data-row': index,
            'aria-pressed': toggle ? String(state === 'ON') : false
        }, el('span', { class: 'row-label', text }));
        if (state) row.append(el('span', { class: 'row-state', text: rowState(option).shown }));
        else if (!isBack) row.append(el('span', { class: 'row-state row-open', 'aria-hidden': 'true', text: '›' }));
        return row;
    }

    function focusSelectedRow() {
        const row = settingsRows.children[settings.selectedOption];
        if (!row) return;
        const active = document.activeElement;
        if (!active || active === document.body || (root.contains(active) && active !== giftList)) {
            row.focus({ preventScroll: true });
            // On the gift guide the list keeps its top in view; elsewhere keep the chosen row visible.
            if (settings.menuState !== 'bonuses') row.scrollIntoView({ block: 'nearest' });
        }
    }

    function announce(text) {
        if (live) live.textContent = text;
    }

    function enter(next) {
        container.dataset.scene = next;
        menu.hidden = next !== 'start';
        settingsPanel.hidden = next !== 'settings';
        endPanel.hidden = next !== 'defeat' && next !== 'victory';
        root.hidden = next === 'playing';
        if (next === 'playing') {
            if (root.contains(document.activeElement)) document.activeElement.blur();
            if (scene === 'start' || scene === null) runStart = game.levelManager.currentLevel;
            if (game.demoMode) practice = true;
            lastLevel = game.levelManager.currentLevel;
            lastLevelState = game.levelManager.levelState;
            announce(`Level ${lastLevel}. Press Space or Enter to serve.`);
        } else if (next === 'start') {
            if (scene !== null) {
                runStart = null;
                practice = false;
                announce('Campaign menu.');
            }
            if (scene !== null && (!document.activeElement || document.activeElement === document.body ||
                root.contains(document.activeElement))) startButton.focus({ preventScroll: true });
        } else if (next === 'settings') {
            settingsSig = '';
            selected = -1;
            announce('Settings.');
        } else {
            const level = game.levelManager.currentLevel;
            const score = game.score.score.toLocaleString('en-US');
            if (game.demoMode) practice = true;
            endPanel.dataset.scene = next;
            if (next === 'defeat') {
                endTitle.textContent = 'Game over';
                endTitle.className = 'visually-hidden';
                endLevel.textContent = `Level ${String(level).padStart(2, '0')}`;
                endNote.hidden = true;
                announce(`Game over on level ${level}. Final score ${score}.`);
            } else {
                endTitle.textContent = practice ? 'Practice complete' : 'Campaign complete';
                endTitle.className = '';
                endLevel.textContent = !practice ? `All ${game.levelManager.maxLevel} levels` : runStart && runStart !== level ? `Levels ${runStart}–${level}` : `Level ${level}`;
                endNote.hidden = !practice;
                endNote.textContent = 'Practice runs are not saved. Start the campaign from level 1 to clear every board.';
                announce(`${endTitle.textContent}. Final score ${score}.`);
            }
            endScore.textContent = `Score ${score}`;
            endButton.focus({ preventScroll: true });
        }
        scene = next;
    }

    function sync(force = false) {
        const next = screenOf(game);
        if (next !== scene) enter(next);
        if (next === 'playing') {
            // Level clear and the next dock stay in 'playing'; announce each once.
            const lm = game.levelManager;
            if (lm.levelState !== lastLevelState) {
                lastLevelState = lm.levelState;
                if (lm.levelState === 'transitioning') {
                    announce(lm.currentLevel < lm.maxLevel
                        ? `Level ${lm.currentLevel} clear. Next, level ${lm.currentLevel + 1}.`
                        : `Level ${lm.currentLevel} clear. That was the final board.`);
                }
            }
            if (lm.currentLevel !== lastLevel) {
                lastLevel = lm.currentLevel;
                announce(`Level ${lastLevel}. Press Space or Enter to serve.`);
            }
        } else if (next === 'start') {
            const on = !!game.aiPlayer?.enabled;
            if (on !== aiOn) {
                aiOn = on;
                aiButton.setAttribute('aria-pressed', String(on));
            }
        } else if (next === 'settings') {
            const sig = settings.menuState + '|' + settings.getCurrentMenuOptions().join('|');
            if (sig !== settingsSig || force) {
                const pageChanged = settingsSig.split('|')[0] !== settings.menuState;
                settingsSig = sig;
                if (pageChanged || force || settingsRows.childElementCount !== settings.getCurrentMenuOptions().length) {
                    renderSettings();
                } else {
                    refreshRowText();
                }
                if (pageChanged && settings.menuState !== 'main') announce(settingsTitle.textContent + '.');
                selected = -1;
            }
            if (settings.selectedOption !== selected) {
                selected = settings.selectedOption;
                [...settingsRows.children].forEach((row, index) => {
                    row.classList.toggle('is-selected', index === selected);
                    if (index === selected) row.setAttribute('aria-current', 'true');
                    else row.removeAttribute('aria-current');
                });
                focusSelectedRow();
            }
        }
    }

    const loop = () => {
        sync();
        requestAnimationFrame(loop);
    };
    sync();
    requestAnimationFrame(loop);

    return {
        sync,
        /** Mark the next run as practice (guide link, ?level=N or a debug jump), whatever its level. */
        markPractice() {
            practice = true;
        },
        /** Arrow keys scroll the gift guide instead of moving a one-row selection. */
        handleSettingsKey(event) {
            if (game.gameState !== 'settings' || settings.menuState !== 'bonuses') return false;
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return false;
            event.preventDefault();
            scrollGifts(event.key === 'ArrowDown' ? 1 : -1);
            return true;
        },
        /** Enter/Space on a focused layer button belong to that button, not the game's shortcuts. */
        ownsKey(event) {
            const target = event.target;
            return (event.key === 'Enter' || event.key === ' ') &&
                target instanceof HTMLElement && target.tagName === 'BUTTON' && root.contains(target) && !root.hidden;
        }
    };
}
