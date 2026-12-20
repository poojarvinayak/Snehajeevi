import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../site-images.js', import.meta.url), 'utf8');

async function renderBanner(page, initialBackground, rows) {
    const hero = { style: { backgroundImage: initialBackground } };
    const events = [];
    const document = {
        baseURI: `https://example.test/${page}.html`,
        querySelectorAll(selector) {
            return selector === '[style*="background-image"]' && hero.style.backgroundImage ? [hero] : [];
        },
        querySelector(selector) {
            return selector === '.page-hero' ? hero : null;
        },
        documentElement: { classList: { add() {} } },
        dispatchEvent(event) { events.push(event.type); }
    };
    const window = {
        SITE_CONFIG: { supabaseUrl: 'https://storage.example.test', supabaseKey: 'public-key' },
        SiteImageDuplicates: { hiddenBy: () => false }
    };
    const context = {
        window, document, URL, location: { pathname: `/${page}.html` },
        CustomEvent: class { constructor(type) { this.type = type; } },
        fetch: async () => ({ ok: true, json: async () => rows })
    };
    vm.runInNewContext(script, context);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(events, ['site-images-updated']);
    return hero.style.backgroundImage;
}

test('service banner image overrides the existing image replacement for its page', async () => {
    const result = await renderBanner('wedding', 'url("pics/wedding.jpg")', [
        { id: 'pics/wedding.jpg', storage_path: 'old.jpg', gallery: null },
        { id: 'banner-image:wedding', storage_path: 'new.jpg', gallery: null }
    ]);
    assert.equal(result, 'url("https://storage.example.test/storage/v1/object/public/site-images/new.jpg")');
});

test('removing a banner hides its background, and restoring preserves existing settings', async () => {
    const original = 'url("pics/wedding.jpg")';
    const existing = { id: 'pics/wedding.jpg', storage_path: 'replacement.jpg', gallery: null };
    assert.equal(await renderBanner('wedding', original, [existing, { id: 'banner-image:wedding', hidden: true }]), 'none');
    assert.equal(await renderBanner('wedding', original, [existing]), 'url("https://storage.example.test/storage/v1/object/public/site-images/replacement.jpg")');
    assert.equal(await renderBanner('wedding', original, []), original);
});

test('a banner can be added to a page without an original and does not affect another page', async () => {
    const rows = [{ id: 'banner-image:engagement', storage_path: 'banner.jpg', gallery: null }];
    assert.equal(await renderBanner('engagement', '', rows), 'url("https://storage.example.test/storage/v1/object/public/site-images/banner.jpg")');
    assert.equal(await renderBanner('wedding', 'url("pics/wedding.jpg")', rows), 'url("pics/wedding.jpg")');
});
