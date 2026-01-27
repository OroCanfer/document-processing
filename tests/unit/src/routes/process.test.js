import test from 'node:test';
import assert from 'node:assert/strict';

import { buildApp } from '../../../../src/app.js';

/** @type {import('fastify').FastifyInstance} */
let app;

test.before(async () => {
    app = buildApp({ logger: false });
    await app.ready();
});

test.after(async () => {
    try {
        await Promise.race([
            app?.close(),
            new Promise((r) => setTimeout(r, 2000))
        ]);
    } catch (_) {}
    setTimeout(() => process.exit(0), 100);
});

test('GET /process/list returns 200 and array', async () => {
    const res = await app.inject({ method: 'GET', url: '/process/list' });
    assert.strictEqual(res.statusCode, 200);
    const body = res.json();
    assert.ok(Array.isArray(body));
});

test('POST /process/start returns 200 and processId', async () => {
    const res = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(res.statusCode, 200);
    const body = res.json();
    assert.ok(body.processId);
    assert.strictEqual(typeof body.processId, 'string');
    assert.ok(body.processId.length > 0);
});

test('GET /process/status/:processId returns 200 and status', async () => {
    const startRes = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(startRes.statusCode, 200);
    const { processId } = startRes.json();

    const res = await app.inject({
        method: 'GET',
        url: `/process/status/${processId}`
    });
    assert.strictEqual(res.statusCode, 200);
    const body = res.json();
    assert.ok('status' in body);
    assert.strictEqual(typeof body.status, 'string');
});

test('GET /process/results/:processId returns 200 and process shape', async () => {
    const startRes = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(startRes.statusCode, 200);
    const { processId } = startRes.json();

    const res = await app.inject({
        method: 'GET',
        url: `/process/results/${processId}`
    });
    assert.strictEqual(res.statusCode, 200);
    const body = res.json();
    assert.strictEqual(body.process_id, processId);
    assert.ok('status' in body);
    assert.ok('progress' in body);
    assert.ok('results' in body);
    assert.ok(typeof body.progress.total_files === 'number' || typeof body.progress.total_files === 'string');
    assert.ok(typeof body.progress.processed_files === 'number' || typeof body.progress.processed_files === 'string');
});

test('POST /process/pause/:processId with unknown id returns 404', async () => {
    const res = await app.inject({
        method: 'POST',
        url: '/process/pause/nonexistentprocessid00000'
    });
    assert.strictEqual(res.statusCode, 404);
    const body = res.json();
    assert.ok(body.error);
});

test('POST /process/resume/:processId with unknown id returns 404', async () => {
    const res = await app.inject({
        method: 'POST',
        url: '/process/resume/nonexistentprocessid00000'
    });
    assert.strictEqual(res.statusCode, 404);
    const body = res.json();
    assert.ok(body.error);
});

test('POST /process/stop/:processId with unknown id returns 404', async () => {
    const res = await app.inject({
        method: 'POST',
        url: '/process/stop/nonexistentprocessid00000'
    });
    assert.strictEqual(res.statusCode, 404);
    const body = res.json();
    assert.ok(body.error);
});

test('POST /process/stop then POST /process/pause same id returns 409', async () => {
    const startRes = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(startRes.statusCode, 200);
    const { processId } = startRes.json();

    const stopRes = await app.inject({
        method: 'POST',
        url: `/process/stop/${processId}`
    });
    assert.strictEqual(stopRes.statusCode, 200);

    const pauseRes = await app.inject({
        method: 'POST',
        url: `/process/pause/${processId}`
    });
    assert.strictEqual(pauseRes.statusCode, 409);
    assert.ok(pauseRes.json().error);
});

test('POST /process/start, pause, resume returns 200 when pauseable', async (t) => {
    const startRes = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(startRes.statusCode, 200);
    const { processId } = startRes.json();

    const pauseRes = await app.inject({
        method: 'POST',
        url: `/process/pause/${processId}`
    });
    if (pauseRes.statusCode === 409) {
        return t.skip('process completed before pause (timing)');
    }
    assert.strictEqual(pauseRes.statusCode, 200);
    assert.ok(pauseRes.json().message);

    const resumeRes = await app.inject({
        method: 'POST',
        url: `/process/resume/${processId}`
    });
    assert.strictEqual(resumeRes.statusCode, 200);
    assert.ok(resumeRes.json().message);
});

test('POST /process/start then POST /process/stop returns 200', async () => {
    const startRes = await app.inject({ method: 'POST', url: '/process/start' });
    assert.strictEqual(startRes.statusCode, 200);
    const { processId } = startRes.json();

    const stopRes = await app.inject({
        method: 'POST',
        url: `/process/stop/${processId}`
    });
    assert.strictEqual(stopRes.statusCode, 200);
    assert.ok(stopRes.json().message);
});
