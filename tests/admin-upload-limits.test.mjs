import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../admin.js', import.meta.url), 'utf8');
const initialization = "    window.addEventListener('hashchange', showSection);";
assert.ok(script.includes(initialization));

function validators(duration = 10) {
    const window = {
        SITE_CONFIG: { supabaseUrl: 'https://example.test', supabaseKey: 'public-key' },
        SiteImageDuplicates: {},
        supabase: { createClient: () => ({ storage: { from: () => ({}) } }) }
    };
    const document = {
        getElementById: () => ({}),
        createElement: () => ({
            duration,
            removeAttribute() {},
            load() {},
            set src(value) { queueMicrotask(() => this.onloadedmetadata()); }
        })
    };
    vm.runInNewContext(
        script.replace(initialization, '    window.validators = { validateVideo, validateFile }; return;'),
        { window, document, URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, setTimeout, clearTimeout, queueMicrotask }
    );
    return window.validators;
}

test('banner videos accept 50 MB and reject larger files while retaining the duration limit', async () => {
    const { validateVideo } = validators();
    await validateVideo({ type: 'video/mp4', size: 50 * 1024 * 1024 });
    assert.throws(() => validateVideo({ type: 'video/mp4', size: 50 * 1024 * 1024 + 1 }), /50 MB/);
    await assert.rejects(validators(21).validateVideo({ type: 'video/webm', size: 1 }), /20 seconds/);
});

test('image uploads accept 50 MB and reject larger files', () => {
    const { validateFile } = validators();
    assert.doesNotThrow(() => validateFile({ type: 'image/jpeg', size: 50 * 1024 * 1024 }));
    assert.throws(() => validateFile({ type: 'image/jpeg', size: 50 * 1024 * 1024 + 1 }), /50 MB/);
});
