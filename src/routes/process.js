import crypto from 'crypto';

export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', async () => {

        const processId = crypto.randomUUID();

        const fileName = 'text_1.txt';

        const job = await fastify.bullMQ.addJob(fileName, processId);

        return { processId, job };
    });


}