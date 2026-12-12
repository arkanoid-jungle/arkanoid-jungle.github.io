// Public and developer modes of the one campaign page (index.html).
//
// Public is the default: no developer controls or hotkeys, no local integrations.
// `?debug=1` opts into developer mode (dev.html redirects here with it): the AI, demo, tests and debug
// hotkeys and the Developer menu. Local integrations (the optional .env.js debug config and the MCP logger)
// load only in developer mode on a loopback host. Links built here keep the current mode.
// Nothing runs at import time, so Node-side tools can import Game.js.

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function here() {
    return globalThis.location ?? null;
}

/** True only for an explicit `debug=1` in the page query. */
export function developerMode(loc = here()) {
    return !!loc && new URLSearchParams(loc.search).get('debug') === '1';
}

/** Developer mode served from this machine: the only case that may touch local services or files. */
export function localDevelopment(loc = here()) {
    return developerMode(loc) && LOOPBACK.has(loc.hostname);
}

/** Campaign page link with the given query, carrying `debug=1` only when already in developer mode. */
export function campaignHref(query = {}, loc = here()) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) params.set(key, value);
    if (developerMode(loc)) params.set('debug', '1');
    const search = params.toString().replace(/=(?=&|$)/g, '');
    return './' + (search ? '?' + search : '');
}
