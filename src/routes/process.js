import { startProcess, getAllProcessesStateController } from '../controllers/process.js';

export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', startProcess);

    // Get the state of all the analysis processes
    fastify.get('/list', getAllProcessesStateController);
}