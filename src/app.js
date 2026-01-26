import Fastify from 'fastify';

export function buildApp(opts = {}) {
    const app = Fastify(opts);

    /**
     * Autoload could be used to register all the plugins in the plugins and routes folders if the
     * project grows.
     */
    // Register plugins
    app.register(import('./plugins/bullMQ/index.js'));

    // Register routes
    app.register(import('./routes/health.js'));
    app.register(import('./routes/process.js'), { prefix: '/process' });

    return app;
}