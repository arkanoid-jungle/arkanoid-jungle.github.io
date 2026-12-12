// Opt-in full-clear benchmark: bun tools/clear-benchmark.mjs [--steps N] [--case level:seed ...] [--out file.json]
// Runs test/campaign-clear.browser.js on a temporary local server, one agent-browser eval per case.
import { $ } from 'bun';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const picked = args.flatMap((arg, i) => args[i - 1] === '--case' ? [arg.split(':').map(Number)] : []);
const cases = picked.length ? picked : [1, 25, 50].flatMap(level => [1, 7, 42, 314, 2026].map(seed => [level, seed]));
const steps = Number(option('--steps') ?? 36000);
const out = option('--out');

const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
        // The campaign is the public entry, /.
        const path = decodeURIComponent(new URL(request.url).pathname.slice(1)) || 'index.html';
        if (path.includes('..') || !/^(index\.html|(css|js|config|images|sound|assets)\/[\w. /-]+)$/.test(path)) {
            return new Response('', { status: 404 });
        }
        return new Response(Bun.file(path));
    }
});
const session = 'jungle-clear-' + process.pid;
try {
    const body = await Bun.file('test/campaign-clear.browser.js').text();
    const results = [];
    for (const one of cases) {
        // Muted from launch; --args only applies when the session starts.
        await $`agent-browser --session ${session} --args --mute-audio open ${new URL('/', server.url).href}`.quiet();
        const script = `globalThis.CLEAR_STEPS = ${steps}; globalThis.CLEAR_CASES = ${JSON.stringify([one])};\n` + body;
        const text = await $`agent-browser --session ${session} eval --stdin < ${new Response(script)}`.text();
        const [r] = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).results;
        results.push(r);
        console.log(`L${r.level} seed ${r.initialSeed}: ${r.outcome} after ${r.steps} steps, lives ${r.lives}, ` +
            `bricks left ${r.left}/${r.total}, min energy ${r.minEnergy}, ${r.msPerUpdate} ms/update, ` +
            `AI ${r.aiMs.mean} ms mean, ${r.aiMs.endgameMean} ms endgame, ${r.aiMs.max} ms max`);
    }
    const summary = {};
    for (const r of results) {
        const s = summary[r.level] ??= { clear: 0, death: 0, timeout: 0, losses: 0 };
        s[r.outcome]++;
        s.losses += r.losses.length;
    }
    console.log(JSON.stringify(summary));
    if (out) await Bun.write(out, JSON.stringify({ limit: steps, summary, results }, null, 2));
} finally {
    server.stop(true);
    await $`agent-browser --session ${session} close`.quiet().nothrow();
}
