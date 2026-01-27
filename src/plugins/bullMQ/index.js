import fastifyPlugin from 'fastify-plugin';
import IORedis from 'ioredis';
import { Queue, FlowProducer, Worker, UnrecoverableError, DelayedError } from 'bullmq';
import { onProcessCompleted, onProcessFailed, onProcessError,
    onFileCompleted, onFileFailed, onFileError } from './events.js';
import Action from './Action.js';
import ProcessState from '../../lib/state/ProcessState.js';

export default fastifyPlugin(async (fastify, options) => {

    // Create a connection to the Redis server
    const connection = new IORedis({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        maxRetriesPerRequest: null
    });

    // Create a queue for the processes
    const processesQueue = new Queue('processes', { connection });

    // Create a queue for the files processing
    new Queue('files', { connection });

    const flowProducer = new FlowProducer({ connection });

    const processState = new ProcessState(connection);
    const action = new Action(connection, processState);

    // Create a worker for the processes queue
    const processesWorker = new Worker('processes', async job => {
        // Check if the process is paused
        if (await processState.isPaused(job.data.processId)) {
            const message = `Process ${job.data.processId} is paused, delaying analysis`;
            fastify.log.info(message);
            throw new DelayedError(message);
        }

        // Get the result of the process flow
        fastify.log.info(`Finishing analysis process ${job.data.processId}`);
        let result;
        try {
            result = await action.finishAnalysis(job);
        } catch (error) {
            fastify.log.error(`Error finishing analysis process ${job.data.processId}: ${error.message}`);
            throw error;
        }
        return result;
    }, {
        connection,
        concurrency: 5
    });

    // Handle events for the processes worker
    processesWorker.on('completed', onProcessCompleted.bind(fastify));
    processesWorker.on('failed', onProcessFailed.bind(fastify));
    processesWorker.on('error', onProcessError.bind(fastify));

    // Create a worker for the files queue
    const filesWorker = new Worker('files', async job => {
        
        // Check if the process is stopped
        if (await processState.isStopped(job.data.processId)) {
            const message = `Process ${job.data.processId} is stopped permanently, file ${job.data.fileName} will not be processed`;
            fastify.log.info(message);
            throw new UnrecoverableError(message);
        }

        // Check if the process is paused
        if (await processState.isPaused(job.data.processId)) {
            const message = `Process ${job.data.processId} is paused, delaying file ${job.data.fileName} processing`;
            fastify.log.info(message);
            throw new DelayedError(message);
        }

        fastify.log.info(`Processing file ${job.data.fileName} for process ${job.data.processId}`);
        // Start timer for the file processing, not using Date.now() to avoid precision issues
        const start = process.hrtime.bigint();

        let result;
        try {
            result = await action.processFile(job);
        } catch (error) {
            fastify.log.error(`Error processing file ${job.data.fileName}: ${error.message}`);
            throw error;
        }

        // Calculate the duration of the file processing, made here to consider counter updates
        const end = process.hrtime.bigint();

        const durationMs = Number(end - start) / 1_000_000; // Convert nanoseconds to milliseconds

        // Update stats for the time estimation
        await processState.recordStats(result.bytesCount, durationMs);

        return result;
    }, {
        connection,
        concurrency: 5
    });

    // Handle events for the files worker
    filesWorker.on('completed', onFileCompleted.bind(fastify));
    filesWorker.on('failed', onFileFailed.bind(fastify));
    filesWorker.on('error', onFileError.bind(fastify));

    /**
     * 
     * @param {string} fileName - The name of the file to be processed
     * @param {string} processId - The ID of the process
     * @returns {Promise<Job>} - The job object
     * Adds a job to the queue with the given fileName, and the job ID is the process ID concatenated with the fileName
     */
    const addProcessFlow = async (fileNames, processId) => {

        if (!fileNames || fileNames.length === 0) {
            throw new Error('fileNames is required and must be an array');
        }

        // Create the BullMQ flow
        const flow = flowProducer.add({
            name: 'process-files',
            jobId: processId,
            queueName: 'processes',
            data: { processId },
            children: fileNames.map(fileName => ({
                name: 'process-file',
                queueName: 'files',
                data: { fileName, processId },
                opts: {
                    failParentOnFailure: true
                }
            }))
        });

        // Initialize the process state
        await action.processState.init(processId, fileNames);

        return flow;
    }

    const stopProcessFlow = async (processId) => {
        await processesQueue.remove(processId);
        await action.processState.stop(processId);
    }

    // Create a decorator for the bullMQ plugin
    const bullMQDecorator = {
        addProcessFlow,
        stopProcessFlow
    };

    // Decorate the fastify instance with the bullMQ decorator
    fastify.decorate('bullMQ', bullMQDecorator);
    fastify.decorate('processState', processState);
}, {
    name: 'bullMQ',
    fastify: '>=5.7.1'
});