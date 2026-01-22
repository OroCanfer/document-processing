import { buildApp } from './app.js';

const fastify = buildApp({
    logger: {
        level: 'info',
        transport: {
            target: 'pino-pretty',
            options: {
                colorize: true,
            },
        },
    },
});

try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
    // fastify.log.info(`server listening on ${fastify.server.address().port}`);
} catch (err) {
    fastify.log.error(err);
    process.exit(1);
}