import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../supabase/functions/submit-enquiry/handler.mjs';

const origin = 'https://example.test';
const env = new Map([
    ['ENQUIRY_ALLOWED_ORIGINS', origin],
    ['TURNSTILE_SECRET_KEY', 'test-secret'],
    ['SUPABASE_URL', 'https://database.example.test'],
    ['SUPABASE_SERVICE_ROLE_KEY', 'test-service-key']
]);
const enquiry = { name: ' Test ', phone: '12345678', email: '', details: ' Hello ', page: 'wedding', token: 'test-token' };
const request = (body = enquiry, requestOrigin = origin) => new Request('https://function.example.test', {
    method: 'POST',
    headers: { origin: requestOrigin, 'content-type': 'application/json' },
    body: JSON.stringify(body)
});

test('stores only allowed fields after server-side verification', async () => {
    const calls = [];
    const handler = createHandler(env, async (url, options) => {
        calls.push({ url, options });
        return calls.length === 1
            ? Response.json({ success: true, action: 'contact', hostname: 'example.test' })
            : new Response(null, { status: 201 });
    });
    const response = await handler(request({ ...enquiry, is_read: true }));
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.equal(calls.length, 2);
    assert.deepEqual(JSON.parse(calls[1].options.body), {
        name: 'Test', phone: '12345678', email: null, details: 'Hello', page: 'wedding'
    });
});

test('rejects invalid tokens, action, hostname and origins without saving', async () => {
    for (const result of [
        { success: false },
        { success: true, action: 'other', hostname: 'example.test' },
        { success: true, action: 'contact', hostname: 'other.test' }
    ]) {
        let calls = 0;
        const handler = createHandler(env, async () => { calls++; return Response.json(result); });
        assert.equal((await handler(request())).status, 403);
        assert.equal(calls, 1);
        assert.equal((await handler(request(enquiry, 'https://other.test'))).status, 403);
        assert.equal(calls, 1);
    }
});

test('rejects invalid fields and oversized requests before contacting services', async () => {
    let calls = 0;
    const handler = createHandler(env, async () => { calls++; throw new Error('Unexpected request'); });
    for (const body of [
        { ...enquiry, token: '' },
        { ...enquiry, page: '../admin' },
        { ...enquiry, details: 'x'.repeat(2001) },
        { ...enquiry, name: ' '.repeat(2) },
        { ...enquiry, extra: 'x'.repeat(17000) }
    ]) {
        assert.equal((await handler(request(body))).status, 400);
    }
    assert.equal(calls, 0);
});

test('fails closed when verification or storage is unavailable', async () => {
    const verificationFailure = createHandler(env, async () => new Response(null, { status: 503 }));
    assert.equal((await verificationFailure(request())).status, 503);
    let calls = 0;
    const storageFailure = createHandler(env, async () => {
        calls++;
        return calls === 1
            ? Response.json({ success: true, action: 'contact', hostname: 'example.test' })
            : new Response(null, { status: 503 });
    });
    assert.equal((await storageFailure(request())).status, 503);
});

test('allows only configured-origin preflight', async () => {
    const handler = createHandler(env);
    const options = new Request('https://function.example.test', { method: 'OPTIONS', headers: { origin } });
    const response = await handler(options);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-headers'), /apikey/);
});
