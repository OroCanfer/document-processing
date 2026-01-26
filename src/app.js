import Fastify from 'fastify';

export function buildApp(opts = {}) {
    const app = Fastify(opts);

    // Register plugins
    app.register(import('./plugins/bullMQ/index.js'));

    // Register routes
    app.register(import('./routes/health.js'));
    app.register(import('./routes/process.js'), { prefix: '/process' });

    return app;
}