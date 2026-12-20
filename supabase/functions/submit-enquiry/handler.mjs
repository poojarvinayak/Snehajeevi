const MAX_BODY_BYTES = 16384;

async function readJson(request) {
    if (!request.body) throw new Error('Missing request body');
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
            await reader.cancel();
            throw new Error('Request body too large');
        }
        chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
}

export function createHandler(env, fetchRequest = fetch) {
    return async request => {
        const allowedOrigins = (env.get('ENQUIRY_ALLOWED_ORIGINS') || '').split(',').map(value => value.trim()).filter(Boolean);
        const origin = request.headers.get('origin');
        const cors = origin && allowedOrigins.includes(origin)
            ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {};
        const respond = (message, status) => Response.json({ message }, {
            status, headers: { ...cors, 'Cache-Control': 'no-store' }
        });
        if (!origin || !allowedOrigins.includes(origin)) return respond('Origin not allowed.', 403);
        if (request.method === 'OPTIONS') return new Response(null, {
            status: 204,
            headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey' }
        });
        if (request.method !== 'POST') return respond('Method not allowed.', 405);
        if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
            return respond('Expected JSON.', 415);
        }

        const secret = env.get('TURNSTILE_SECRET_KEY');
        const supabaseUrl = env.get('SUPABASE_URL');
        const serviceKey = env.get('SUPABASE_SERVICE_ROLE_KEY');
        if (!secret || !supabaseUrl || !serviceKey) {
            console.error('Enquiry function is not configured.');
            return respond('Enquiries are temporarily unavailable.', 503);
        }

        let body;
        try {
            body = await readJson(request);
        } catch {
            return respond('Invalid request.', 400);
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return respond('Invalid request.', 400);
        const { name, phone, email, details, page, token } = body;
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
            typeof phone !== 'string' || !phone.trim() || phone.trim().length > 30 ||
            (email != null && (typeof email !== 'string' || email.trim().length > 254)) ||
            typeof details !== 'string' || !details.trim() || details.trim().length > 2000 ||
            typeof page !== 'string' || !/^[a-z0-9-]{1,80}$/.test(page) ||
            typeof token !== 'string' || !token || token.length > 2048) {
            return respond('Invalid enquiry or verification token.', 400);
        }

        try {
            const verification = await fetchRequest('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ secret, response: token })
            });
            if (!verification.ok) throw new Error('Verification service unavailable');
            const result = await verification.json();
            if (!result.success || result.action !== 'contact' || result.hostname !== new URL(origin).hostname) {
                return respond('Verification failed. Please try again.', 403);
            }
            const saved = await fetchRequest(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/site_enquiries`, {
                method: 'POST',
                headers: {
                    apikey: serviceKey,
                    Authorization: `Bearer ${serviceKey}`,
                    'Content-Type': 'application/json',
                    Prefer: 'return=minimal'
                },
                body: JSON.stringify({
                    name: name.trim(), phone: phone.trim(), email: email?.trim() || null,
                    details: details.trim(), page
                })
            });
            if (!saved.ok) throw new Error(`Enquiry storage failed (${saved.status})`);
            return respond('Enquiry received.', 201);
        } catch (error) {
            console.error('Enquiry processing failed:', error.message);
            return respond('Enquiries are temporarily unavailable.', 503);
        }
    };
}

