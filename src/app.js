import path from 'node:path';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';

export function buildApp(opts = {}) {
    const fastify = Fastify(opts);

    fastify.setErrorHandler((error, request, reply) => {
        fastify.log.error(error);

        reply.code(500).send({
            error: 'Internal server error',
            requestId: request.id
        });
    });

    // Register plugins
    fastify.register(import('./plugins/bullMQ/index.js'));
    fastify.register(import('./plugins/websocket.js'));
    fastify.register(fastifyStatic, {
        root: path.join(process.cwd(), 'public'),
        index: ['index.html']
    });

    // Register routes
    fastify.register(import('./routes/health.js'));
    fastify.register(import('./routes/process.js'), { prefix: '/process' });

    return fastify;
}