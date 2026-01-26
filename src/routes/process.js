import { startProcessController,
    stopProcessController,
    getProcessStatusController,
    getAllProcessesStateController,
    getProcessStateController } from '../controllers/process.js';

export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', startProcessController);

    // Stop a specific process
    fastify.post('/stop/:processId', stopProcessController);

    // Query the status of a process
    fastify.get('/status/:processId', getProcessStatusController);

    // List all processes and their states
    fastify.get('/list', getAllProcessesStateController);

    // Get analysis results
    fastify.get('/results/:processId', getProcessStateController);
}