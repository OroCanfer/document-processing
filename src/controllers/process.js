import { addProcessFlow } from '../services/process.js';

export async function startProcess (request, reply) {
    return await addProcessFlow.call(this);
}