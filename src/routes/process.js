export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', async () => {

        const job = await fastify.bullMQ.addJob('process', {
            name: 'process',
            data: {
                name: 'process',
            },
        });

        return { job };
    });


}