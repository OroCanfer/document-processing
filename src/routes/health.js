export default async function healthRoutes(fastify, options) {
    fastify.get('/health', async () => ({ ok: true }));
}