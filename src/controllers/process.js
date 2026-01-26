import { addProcessFlow, getAllProcessesState } from '../services/process.js';

export async function startProcess (request, reply) {
    return await addProcessFlow.call(this);
}

export async function getAllProcessesStateController (request, reply) {
    return await getAllProcessesState.call(this);
}