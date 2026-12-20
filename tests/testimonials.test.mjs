import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const publicScript = await readFile(new URL('../testimonials.js', import.meta.url), 'utf8');
const adminScript = await readFile(new URL('../admin.js', import.meta.url), 'utf8');

function element(tag = 'div') {
    return {
        tag, children: [], events: {}, attributes: {}, textContent: '', value: '', files: [], hidden: false,
        append(...items) { this.children.push(...items); },
        appendChild(item) { this.children.push(item); return item; },
        replaceChildren(...items) { this.children = items; },
        addEventListener(type, handler) { this.events[type] = handler; },
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute() {},
        cloneNode() { return element(this.tag); },
        reset() {}
    };
}

async function publicPage(reviews, ok = true) {
    const elements = { testimonials: element(), 'testimonials-status': element() };
    const requests = [];
    vm.runInNewContext(publicScript, {
        window: { SITE_CONFIG: { supabaseUrl: 'https://storage.example', supabaseKey: 'public' } },
        document: { getElementById: id => elements[id], createElement: element },
        fetch: async (url, options) => {
            requests.push({ url, options });
            return { ok, status: 503, json: async () => reviews };
        },
        console: { error() {} }, encodeURIComponent
    });
    await new Promise(resolve => setImmediate(resolve));
    return { elements, requests };
}

test('public page renders text safely, photos, and requests no more than five testimonials', async () => {
    const result = await publicPage([{ name: '<client>', rating: 5, review: '<script>', photo_path: 'testimonials/a.jpg' }]);
    const card = result.elements.testimonials.children[0];
    assert.match(result.requests[0].url, /limit=5/);
    assert.equal(card.children[0].children[0].src, 'https://storage.example/storage/v1/object/public/site-images/testimonials/a.jpg');
    assert.equal(card.children[1].textContent, '<script>');
    assert.equal(card.children[0].children[1].children[0].textContent, '<client>');
    assert.equal(result.elements['testimonials-status'].textContent, '');
});

test('ratings show five stars, distinguish unfilled stars, and have accessible labels', async () => {
    const result = await publicPage([1, 4, 5].map(rating => ({ name: 'Client', rating, review: 'Great', photo_path: null })));
    result.elements.testimonials.children.forEach((card, index) => {
        const rating = card.children[0].children[1].children[1];
        const value = [1, 4, 5][index];
        assert.equal(rating.attributes['aria-label'], `${value} out of 5 stars`);
        assert.equal(rating.attributes.role, 'img');
        assert.equal(rating.children.map(star => star.textContent).join(''), '★'.repeat(value) + '☆'.repeat(5 - value));
    });
});

test('long testimonials can be expanded and collapsed without losing text', async () => {
    const longText = 'Beautiful memories. '.repeat(30);
    const multiline = 'First\nSecond\nThird\nFourth\nFifth\nSixth';
    const result = await publicPage([longText, multiline, 'Short review'].map(review => ({
        name: 'Client', rating: 5, review, photo_path: null
    })));
    const cards = result.elements.testimonials.children;
    for (const [index, original] of [longText, multiline].entries()) {
        const text = cards[index].children[1];
        const button = cards[index].children[2];
        const preview = text.textContent;
        assert.ok(preview.endsWith('…'));
        assert.equal(button.attributes['aria-expanded'], 'false');
        assert.equal(button.attributes['aria-controls'], text.id);
        button.events.click();
        assert.equal(text.textContent, original);
        assert.equal(button.textContent, 'Show less');
        assert.equal(button.attributes['aria-expanded'], 'true');
        button.events.click();
        assert.equal(text.textContent, preview);
        assert.equal(button.attributes['aria-expanded'], 'false');
    }
    assert.equal(cards[2].children.length, 2);
});

test('public page reports empty or unavailable testimonials', async () => {
    const empty = await publicPage([]);
    assert.match(empty.elements['testimonials-status'].textContent, /No client testimonials/);
    const failed = await publicPage([], false);
    assert.match(failed.elements['testimonials-status'].textContent, /unavailable/);
});

function dashboard(initialRows = [], insertError = null) {
    let rows = [...initialRows];
    const uploaded = [];
    const removed = [];
    const button = element('button');
    const elements = new Map();
    const get = id => {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
    };
    const form = get('review-form');
    form.querySelector = () => button;
    get('review-name').value = 'Client';
    get('review-text').value = 'A lovely experience';
    get('review-rating').value = '5';
    const link = { getAttribute: () => '#enquiries-panel', setAttribute() {}, removeAttribute() {} };
    const bucket = {
        getPublicUrl: path => ({ data: { publicUrl: `https://storage.example/${path}` } }),
        async upload(path) { uploaded.push(path); return { error: null }; },
        async remove(paths) { removed.push(...paths); return { error: null }; }
    };
    const client = {
        storage: { from: () => bucket },
        from() {
            return {
                select() { return { order() { return { order: async () => ({ data: [...rows], error: null }) }; } }; },
                async insert(row) {
                    if (insertError) return { error: new Error('Insert failed') };
                    if (rows.some(existing => existing.id === row.id)) return { error: new Error('Duplicate slot') };
                    rows.push(row);
                    return { error: null };
                },
                delete() {
                    return { eq(_key, id) { return { async select() {
                        const exists = rows.some(row => row.id === id);
                        rows = rows.filter(row => row.id !== id);
                        return { data: exists ? [{ id }] : [], error: null };
                    } }; } };
                }
            };
        }
    };
    const window = {
        SITE_CONFIG: { supabaseUrl: 'https://storage.example', supabaseKey: 'public' },
        SiteImageDuplicates: {}, supabase: { createClient: () => client }, addEventListener() {}
    };
    const document = {
        getElementById: get,
        createElement: element,
        querySelectorAll: selector => selector === '.admin-nav a' ? [link] : []
    };
    const marker = "    client.auth.getSession().then(async ({ data, error }) => {";
    assert.ok(adminScript.includes(marker));
    const instrumented = adminScript.replace(marker, `    window.testReviews = { loadReviews }; return;\n${marker}`);
    vm.runInNewContext(instrumented, {
        window, document, location: { hash: '' }, crypto: { randomUUID: () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' },
        confirm: () => true, console, URL, setTimeout, clearTimeout
    });
    return { get, button, window, uploaded, removed, rows: () => rows };
}

test('dashboard publishes a photo, enforces five slots, deletes and reuses a slot', async () => {
    const existing = [1, 2, 3, 4].map(id => ({ id, name: `Client ${id}`, rating: 5, review: 'Great', photo_path: null }));
    const ui = dashboard(existing);
    await ui.window.testReviews.loadReviews();
    ui.get('review-photo').files = [{ type: 'image/png', size: 100 }];
    await ui.get('review-form').events.submit({ preventDefault() {} });
    assert.equal(ui.rows().length, 5);
    assert.equal(ui.rows()[4].id, 5);
    assert.equal(ui.button.disabled, true);
    assert.equal(ui.uploaded.length, 1);
    const lastCard = ui.get('review-list').children[4];
    await lastCard.children.at(-1).events.click();
    assert.equal(ui.rows().length, 4);
    assert.deepEqual(ui.removed, ui.uploaded);
    assert.equal(ui.button.disabled, false);
    ui.get('review-photo').files = [];
    await ui.get('review-form').events.submit({ preventDefault() {} });
    assert.equal(ui.rows().length, 5);
    assert.equal(ui.rows()[4].id, 5);
});

test('dashboard removes an uploaded photo if publishing fails', async () => {
    const ui = dashboard([], true);
    await ui.window.testReviews.loadReviews();
    ui.get('review-photo').files = [{ type: 'image/jpeg', size: 20 }];
    await ui.get('review-form').events.submit({ preventDefault() {} });
    assert.equal(ui.rows().length, 0);
    assert.deepEqual(ui.removed, ui.uploaded);
    assert.match(ui.get('review-status').textContent, /Could not publish/);
});
