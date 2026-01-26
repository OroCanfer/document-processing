import { startProcessController, stopProcessController, getAllProcessesStateController, getProcessStateController } from '../controllers/process.js';

export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', startProcessController);

    // Stop a specific analysis process
    fastify.post('/stop/:processId', stopProcessController);

    // Get the state of all the analysis processes
    fastify.get('/list', getAllProcessesStateController);

    // Get the state of a specific analysis process
    fastify.get('/results/:processId', getProcessStateController);
}