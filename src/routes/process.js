import { startProcess } from '../controllers/process.js';

export default async function processRoutes(fastify, options) {
    
    // Start a new analysis process
    fastify.post('/start', startProcess);

}