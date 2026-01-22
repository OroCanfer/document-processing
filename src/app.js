import Fastify from 'fastify';

export function buildApp(opts = {}) {
    const app = Fastify(opts);

    app.register(import('./routes/health.js'));

    return app;
}