import test from 'node:test';
import assert from 'node:assert/strict'; // Use strict mode for better error messages

import { buildApp } from '../../src/app.js';

test('health check', async t => {
    const fastify = buildApp({ logger: false });

    const response = await fastify.inject({
        method: 'GET',
        url: '/health',
    });

    assert.strictEqual(response.statusCode, 200);
    assert.deepStrictEqual(response.json(), { ok: true });
});