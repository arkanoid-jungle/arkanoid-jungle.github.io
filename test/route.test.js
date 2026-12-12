import { expect, test } from 'bun:test';
import { developerMode, localDevelopment, campaignHref } from '../js/route.js';

const at = (href) => new URL(href);

test('public is the default; only an explicit debug=1 opts into developer mode', () => {
    for (const href of ['https://example.org/', 'http://127.0.0.1:3000/?level=4', 'http://localhost/?debug=0', 'http://localhost/?debug', 'http://localhost/?debug=true']) {
        expect(developerMode(at(href))).toBe(false);
        expect(localDevelopment(at(href))).toBe(false);
    }
    expect(developerMode(at('https://example.org/?debug=1'))).toBe(true);
    expect(developerMode(null)).toBe(false);
});

test('local integrations need developer mode on a loopback host', () => {
    expect(localDevelopment(at('https://example.org/?debug=1'))).toBe(false);
    expect(localDevelopment(at('http://192.168.1.5:3000/?debug=1'))).toBe(false);
    for (const host of ['localhost:3000', '127.0.0.1:3000', '[::1]:3000']) {
        expect(localDevelopment(at(`http://${host}/?debug=1`))).toBe(true);
        expect(localDevelopment(at(`http://${host}/`))).toBe(false);
    }
});

test('campaign links keep the current mode and nothing else', () => {
    const pub = at('https://example.org/?level=9');
    const dev = at('http://localhost/?level=9&debug=1');
    expect(campaignHref({}, pub)).toBe('./');
    expect(campaignHref({ guide: '' }, pub)).toBe('./?guide');
    expect(campaignHref({ level: 12 }, pub)).toBe('./?level=12');
    expect(campaignHref({}, dev)).toBe('./?debug=1');
    expect(campaignHref({ guide: '' }, dev)).toBe('./?guide&debug=1');
    expect(campaignHref({ level: 12 }, dev)).toBe('./?level=12&debug=1');
});
