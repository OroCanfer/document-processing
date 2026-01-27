import Fastify from 'fastify';

export function buildApp(opts = {}) {
    const fastify = Fastify(opts);

    fastify.setErrorHandler((error, request, reply) => {
        fastify.log.error(error);

        reply.code(500).send({
            error: 'Internal server error',
            requestId: request.id
        });
    });

    /**
     * Autoload could be used to register all the plugins in the plugins and routes folders if the
     * project grows.
     */
    // Register plugins
    fastify.register(import('./plugins/bullMQ/index.js'));

    // Register routes
    fastify.register(import('./routes/health.js'));
    fastify.register(import('./routes/process.js'), { prefix: '/process' });

    return fastify;
}