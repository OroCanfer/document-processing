import { addProcessFlow,
    pauseProcess,
    resumeProcess,
    stopProcess,
    getProcessStatus,
    getAllProcessesState,
    getProcessState } from '../services/process.js';

export async function startProcessController (request, reply) {
    return await addProcessFlow.call(this);
}

export async function pauseProcessController (request, reply) {
    return await pauseProcess.call(this, request.params.processId);
}

export async function resumeProcessController (request, reply) {
    return await resumeProcess.call(this, request.params.processId);
}

export async function stopProcessController (request, reply) {
    return await stopProcess.call(this, request.params.processId);
}

export async function getProcessStatusController (request, reply) {
    return await getProcessStatus.call(this, request.params.processId);
}

export async function getAllProcessesStateController (request, reply) {
    return await getAllProcessesState.call(this);
}

export async function getProcessStateController (request, reply) {
    return await getProcessState.call(this, request.params.processId);
}