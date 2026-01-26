import { addProcessFlow, getAllProcessesState, getProcessState } from '../services/process.js';

export async function startProcessController (request, reply) {
    return await addProcessFlow.call(this);
}

export async function getAllProcessesStateController (request, reply) {
    return await getAllProcessesState.call(this);
}

export async function getProcessStateController (request, reply) {
    return await getProcessState.call(this, request.params.processId);
}