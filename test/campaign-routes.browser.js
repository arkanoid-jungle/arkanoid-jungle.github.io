// Route contract on the live page. Prepended: const ROUTE = { mode: 'public' | 'developer' | 'guide' | 'guideDev' | 'practice', level }.
// Public play: no developer controls, hotkeys or local integrations; settings, guide and practice stay.
// Developer mode (?debug=1): the Developer menu and hotkeys. Links keep the current mode.
(async () => {
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const report = { mode: ROUTE.mode, path: location.pathname + location.search + location.hash };
    const dev = ROUTE.mode === 'developer' || ROUTE.mode === 'guideDev';
    const until = async (ok, what, ms = 15000) => {
        for (const end = Date.now() + ms; !ok();) {
            assert(Date.now() < end, 'timed out waiting for ' + what);
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    };
    const logger = !!document.querySelector('script[src*="mcp-logger"]') || window.MCP_LOGGING_ENABLED !== undefined;
    assert(logger === (dev && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)), `local logger ${logger}`);

    if (ROUTE.mode === 'guide' || ROUTE.mode === 'guideDev') {
        await until(() => document.querySelectorAll('#field-guide a[href*="level="]').length >= 50, 'guide links');
        const links = [...document.querySelectorAll('#field-guide a[href*="level="]')].map(a => a.getAttribute('href'));
        const back = document.querySelector('#field-guide .back').getAttribute('href');
        assert(back === (dev ? './?debug=1' : './'), 'guide back link ' + back);
        assert(links.every(href => new RegExp(`^\\./\\?level=\\d+${dev ? '&debug=1' : ''}$`).test(href)), 'guide level links ' + links[0]);
        report.links = links.length;
        return report;
    }

    const { Game } = await import('/js/Game.js');
    const game = await new Promise(resolve => {
        const render = Game.prototype.render;
        Game.prototype.render = function () { Game.prototype.render = render; resolve(this); return render.call(this); };
    });
    game.audioManager = null;
    assert(game.developerMode === dev, 'developer mode ' + game.developerMode);
    assert(!!document.querySelector('.dev-toggle') === dev && !!document.querySelector('#dev-panel') === dev, 'developer menu presence');
    assert(!!document.querySelector('[data-action="guide"]') && !!document.querySelector('[data-action="settings"]'), 'guide and settings controls');
    if (!dev) assert(!game.debugConfig.enabled, 'public debug level jumps');

    if (ROUTE.mode === 'practice') {
        await until(() => game.gameState === 'playing' && game.levelManager.currentLevel === ROUTE.level && game.levelManager.levelInitialized, 'practice level');
        report.level = game.levelManager.currentLevel;
    }
    document.activeElement?.blur?.();
    const key = k => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
        document.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }));
    };
    const snapshot = () => JSON.stringify({
        ai: game.aiPlayer.enabled, aiDebug: game.aiPlayer.debugMode, aiConfig: game.aiPlayer.config,
        demo: game.demoMode, tests: game.autoTester.enabled, debug: !!game.debugMode,
        state: game.gameState, level: game.levelManager.currentLevel
    });
    const developerKeys = ['`', 'a', 'A', 'i', 'I', 't', 'T', 'd', 'D', 'e', 'E', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

    if (!dev) {
        // Negative hotkeys, on the start screen (debug level jumps) and in play (AI modes, demo, tests).
        const scenes = ROUTE.mode === 'practice' ? ['playing'] : ['start', 'playing'];
        for (const scene of scenes) {
            if (scene === 'playing' && game.gameState === 'start') {
                game.start();
                await until(() => game.gameState === 'playing' && game.levelManager.levelInitialized, 'play');
            }
            const before = snapshot();
            for (const k of developerKeys) key(k);
            assert(snapshot() === before, `public ${scene} developer hotkeys changed state: ${before} -> ${snapshot()}`);
        }
        report.negativeHotkeys = developerKeys.length * scenes.length;
        if (ROUTE.mode === 'public') {
            // Public keys keep working: Escape to the menu, S for settings.
            key('Escape');
            await until(() => game.gameState === 'start', 'menu');
            key('s');
            assert(game.gameState === 'settings', 'S opens settings');
            report.settings = true;
        }
    } else {
        assert(game.debugConfig.enabled === !!game.debugConfig.enabled, 'debug config');
        key('a');
        assert(game.aiPlayer.enabled, 'developer A enables the AI');
        key('a');
        assert(!game.aiPlayer.enabled, 'developer A disables the AI');
        key('`');
        assert(game.debugMode, 'developer backtick debug overlay');
        key('`');
        document.querySelector('.dev-toggle').click();
        assert(!document.querySelector('#dev-panel').hidden, 'Developer menu opens');
        report.developerHotkeys = true;
    }
    return report;
})();
