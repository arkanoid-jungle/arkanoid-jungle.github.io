import { campaignHref } from './route.js';
import { brickAtlas } from './brick-art.js';
import { PRESENT_TYPES } from './Present.js';
import { drawField } from './campaign-specials.js';
import { paintCrest, paintGiftMark } from './screens.js';

const names = ['First gift', 'Stone steps', 'Side paths', 'TNT grove', 'Glass house',
    'Mist garden', 'Sun gate', 'Gravity well', 'Repulsion', 'Temple vault'];

const giftName = key => key.charAt(0) + key.slice(1).toLowerCase().replaceAll('_', ' ');

export async function showGuide(game) {
    document.title = 'Field guide · Jungle Arkanoid';
    document.body.classList.add('reading-guide');
    document.querySelector('#game-container').hidden = true;
    const guide = document.createElement('main');
    guide.id = 'field-guide';
    guide.innerHTML = `
        <header class="masthead">
            <canvas class="crest" width="160" height="160" aria-hidden="true"></canvas>
            <div>
                <a class="back" href="${campaignHref()}"><span aria-hidden="true">←</span> Campaign menu</a>
                <h1>Jungle field guide</h1>
                <p>Pick a board to practice. Press <kbd>Space</kbd> to serve. Catch a gift to activate it for this run.</p>
                <p class="quiet">Practice starts fresh at the chosen level. Nothing is saved.</p>
            </div>
        </header>
        <section class="boards" aria-labelledby="opening-title">
            <h2 id="opening-title" class="visually-hidden">Opening levels</h2>
            <ol></ol>
        </section>
        <section class="deeper" aria-labelledby="deeper-title">
            <h2 id="deeper-title">Deeper into the jungle</h2>
            <p>After level 10, the temple layouts remix earlier challenges. All eight gifts can drop.</p>
            <div class="chapters"></div>
        </section>`;
    document.body.append(guide);
    paintCrest(guide.querySelector('.crest'));
    await brickAtlas().decode().catch(() => {});
    const chapters = guide.querySelector('.chapters');
    for (let level = 1; level <= game.levelManager.maxLevel; level++) {
        const link = document.createElement('a');
        link.href = campaignHref({ level });
        if (level > names.length) {
            const chapter = Math.ceil(level / 10);
            let steps = chapters.querySelector(`[data-chapter="${chapter}"] .steps`);
            if (!steps) {
                const first = (chapter - 1) * 10 + 1;
                const last = Math.min(chapter * 10, game.levelManager.maxLevel);
                const group = document.createElement('nav');
                group.dataset.chapter = chapter;
                group.setAttribute('aria-label', `Levels ${first} to ${last}`);
                group.innerHTML = `<h3>Levels ${first}–${last}</h3><div class="steps"></div>`;
                chapters.append(group);
                steps = group.querySelector('.steps');
            }
            link.textContent = level;
            link.setAttribute('aria-label', `Practice level ${level}`);
            steps.append(link);
            continue;
        }
        await game.levelManager.startAtLevel(level);
        const board = game.levelManager;
        const gift = Object.keys(PRESENT_TYPES).find(key => PRESENT_TYPES[key].level === level);
        const item = document.createElement('li');
        link.innerHTML = `<canvas class="print" width="900" height="340" aria-hidden="true"></canvas>
            <div class="entry"><small>Level ${String(level).padStart(2, '0')} · ${Math.round(board.ballSpeed * 60)} px / second</small>
            <h3>${names[level - 1]} <span class="go" aria-hidden="true">↗</span></h3><p></p>
            <strong class="gift"></strong></div>`;
        link.querySelector('p').textContent = board.tip;
        const giftLine = link.querySelector('.gift');
        if (gift) {
            const mark = document.createElement('canvas');
            mark.width = mark.height = 48;
            mark.setAttribute('aria-hidden', 'true');
            paintGiftMark(mark, gift);
            giftLine.append(mark, 'New gift · ' + giftName(gift));
        } else {
            giftLine.textContent = 'All eight gifts available';
        }
        item.append(link);
        guide.querySelector('.boards ol').append(item);
        const ctx = link.querySelector('canvas').getContext('2d');
        const tiles = board.bricks.flat();
        const field = board.specials.field;
        const height = Math.max(...tiles.map(tile => tile.y + tile.height)) - 100;
        ctx.save();
        ctx.translate(0, ((field ? 238 : 340) - height) / 2 - 100);
        for (const tile of tiles) tile.draw(ctx);
        ctx.restore();
        if (field) drawField(ctx, { ...field, x: field.x, y: 278, radius: 50 }, 500);
    }
}
