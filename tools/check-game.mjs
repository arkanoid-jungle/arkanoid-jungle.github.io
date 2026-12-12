// Run from the repository root with Bun and agent-browser on PATH.
//   bun tools/check-game.mjs           built-in static server (clean paths: /, /dev, /prototype and the .html files)
//   bun tools/check-game.mjs --serve   the same browser checks against `bunx serve .` with the repo's serve.json
// The browser is launched muted (--mute-audio) and the session and server are closed even on failure.
import { $ } from 'bun';

await $`bun test`;
await $`bun tools/verify-physics.mjs`;
await $`bun tools/verify-physics.mjs --question level1-hit-ball-catch-present`;

const useServe = process.argv.includes('--serve');
const session = 'jungle-' + process.pid;
const requests = [];
let server, serveProcess, origin;

// Clean paths as a static host serves them; every requested path is recorded for the local-file checks.
const pages = { '/': 'index.html', '/index.html': 'index.html', '/dev': 'dev.html', '/dev.html': 'dev.html', '/prototype': 'prototype.html', '/prototype.html': 'prototype.html' };
async function startServer() {
    if (useServe) {
        const port = 4300 + (process.pid % 600);
        serveProcess = Bun.spawn(['bunx', 'serve', '.', '-l', String(port), '--no-clipboard'], { stdout: 'ignore', stderr: 'ignore' });
        origin = `http://127.0.0.1:${port}`;
        for (let i = 0; i < 100; i++) {
            if (await fetch(origin + '/').then(r => r.ok, () => false)) return;
            await Bun.sleep(100);
        }
        throw new Error('bunx serve did not start');
    }
    server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch(request) {
            const url = new URL(request.url);
            const path = decodeURIComponent(url.pathname);
            requests.push(path);
            if (pages[path]) return new Response(Bun.file(pages[path]), { headers: { 'content-type': 'text/html; charset=utf-8' } });
            const file = path.slice(1);
            if (file.includes('..') || !/^(css|js|config|images|sound|assets|test\/fixtures)\/[\w. /-]+$/.test(file)) {
                return new Response('', { status: 404 });
            }
            return new Response(Bun.file(file));
        }
    });
    origin = server.url.origin;
}

const browser = (...args) => $`agent-browser --session ${session} ${args}`;
async function open(path) {
    await browser('open', origin + path).quiet();
    await browser('set', 'viewport', '960', '640').quiet();
}
async function evaluate(file, prelude = '') {
    const body = prelude + (await Bun.file(file).text());
    const text = await $`agent-browser --session ${session} eval --stdin < ${new Response(body)}`.text();
    process.stdout.write(text);
    return text;
}
async function currentPath() {
    const url = new URL((await browser('get', 'url').text()).trim());
    return url.pathname + url.search + url.hash;
}
function expectPath(actual, expected, what) {
    if (!expected.includes(actual)) throw new Error(`${what}: landed on ${actual}, expected ${expected.join(' or ')}`);
    console.log(`✓ ${what} → ${actual}`);
}

try {
    await startServer();
    // Launch muted, and prove it from the browser's own command line.
    await browser('--args', '--mute-audio', 'open', 'chrome://version').quiet();
    const muted = (await browser('eval', "document.querySelector('#command_line')?.textContent.includes('--mute-audio')").text()).trim();
    if (muted !== 'true') throw new Error('browser was not launched with --mute-audio');
    console.log('✓ browser launched with --mute-audio');

    // Campaign regressions on the public entry, /.
    for (const name of ['campaign-speed', 'campaign-run', 'campaign-specials', 'campaign-ai', 'campaign-render', 'campaign-ceiling', 'campaign-bricks', 'campaign-benchmark']) {
        await open('/');
        expectPath(await currentPath(), ['/'], name + ' entry');
        await evaluate('test/' + name + '.browser.js');
    }
    // The single-board game, moved intact to /prototype.
    await open('/prototype');
    await evaluate('test/one-board.browser.js');

    // Routes: public by default, developer mode only by explicit opt-in; links keep the mode.
    const route = (mode, extra = {}) => `const ROUTE = ${JSON.stringify({ mode, ...extra })};\n`;
    const cases = [
        ['/', ['/'], 'public'],
        ['/index.html', ['/index.html'], 'public'],
        ['/?level=7', ['/?level=7'], 'practice', { level: 7 }],
        ['/?guide', ['/?guide'], 'guide'],
        ['/?debug=1', ['/?debug=1'], 'developer'],
        ['/dev', ['/?debug=1'], 'developer'],
        ['/dev?level=5#board', ['/?level=5&debug=1#board'], 'developer'],
        // Legacy developer links keep their full query and hash (serve.json turns off serve's query-dropping clean-URL redirects).
        ['/dev.html?level=5#board', ['/?level=5&debug=1#board'], 'developer'],
        ['/dev.html?guide', ['/?guide&debug=1'], 'guideDev'],
        ['/dev.html?level=12&guide', ['/?level=12&guide&debug=1'], 'guideDev'],
        ['/index.html?level=3', ['/index.html?level=3'], 'practice', { level: 3 }],
        ['/?guide&debug=1', ['/?guide&debug=1'], 'guideDev']
    ];
    for (const [path, expected, mode, extra] of cases) {
        requests.length = 0;
        await open(path);
        await Bun.sleep(300);
        expectPath(await currentPath(), expected, path);
        await evaluate('test/campaign-routes.browser.js', route(mode, extra));
        if (!useServe) {
            const local = requests.filter(p => p === '/.env.js' || p.includes('mcp-logger'));
            const developer = mode === 'developer' || mode === 'guideDev';
            if (developer ? !local.includes('/.env.js') : local.length) throw new Error(`${path}: local integration requests ${JSON.stringify(local)}`);
        }
    }
    // The G hotkey opens the guide in the current mode.
    for (const [path, expected] of [['/', ['/?guide']], ['/?debug=1', ['/?guide&debug=1']]]) {
        await open(path);
        await browser('press', 'g').quiet();
        await Bun.sleep(600);
        expectPath(await currentPath(), expected, path + ' G');
    }
    // The prototype page is the unchanged single-board game.
    for (const path of ['/prototype', '/prototype.html']) {
        await open(path);
        const title = (await browser('eval', "document.querySelector('#play') && !document.querySelector('#shell') ? 'prototype' : 'other'").text()).trim();
        if (!title.includes('prototype')) throw new Error(path + ' is not the single-board game');
        console.log(`✓ ${path} → single-board game`);
    }
} finally {
    await browser('close').quiet().nothrow();
    server?.stop(true);
    serveProcess?.kill();
}
