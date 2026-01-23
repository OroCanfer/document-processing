import fastifyPlugin from 'fastify-plugin';
import IORedis from 'ioredis';
import { Queue, Worker } from 'bullmq';

export default fastifyPlugin(async (fastify, options) => {

    // Create a connection to the Redis server
    const connection = new IORedis({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        maxRetriesPerRequest: null
    });

    // Create a queue for the processor
    const queue = new Queue('processor', { connection });

    // Create a worker for the processor queue
    const worker = new Worker('processor', async job => {
        fastify.log.info(`Processing file ${job.data.fileName}`);
        return { success: true };
    }, {
        connection
    });

    worker.on('completed', (job, jobResult) => {
        fastify.log.info(`Job ${job.id} completed with result ${JSON.stringify(jobResult, null, 2)}`);
    });

    worker.on('failed', (job, error, previousAttempt) => {
        fastify.log.error(`Job ${job.id} failed with error "${error}" and previous attempt ${JSON.stringify(previousAttempt, null, 2)}`);
    });

    worker.on('error', error => {
        fastify.log.error(`Worker error: ${error}`);
    });

    /**
     * 
     * @param {string} fileName - The name of the file to be processed
     * @param {string} processId - The ID of the process
     * @returns {Promise<Job>} - The job object
     * Adds a job to the queue with the given fileName, and the job ID is the process ID concatenated with the fileName
     */
    const addJob = async (fileName, processId) => {

        if (!fileName) {
            throw new Error('fileName is required');
        }

        const job = await queue.add('process-file', { fileName }, {
            jobId: `${processId}-${fileName}`
        });
        return job;
    }

    // Create a decorator for the bullMQ plugin
    const bullMQDecorator = {
        addJob
    };

    // Decorate the fastify instance with the bullMQ decorator
    fastify.decorate('bullMQ', bullMQDecorator);
}, {
    name: 'bullMQ',
    fastify: '>=5.7.1'
});