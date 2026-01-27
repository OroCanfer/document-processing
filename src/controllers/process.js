import { addProcessFlow,
    pauseProcess,
    resumeProcess,
    stopProcess,
    getProcessStatus,
    getAllProcessesState,
    getProcessState } from '../services/process.js';
import { DomainError, NotFoundError } from '../lib/errors.js';

export async function startProcessController (request, reply) {
    const result = await addProcessFlow.call(this);
    const process = await getProcessState.call(this, result.processId);
    this.broadcast({ type: 'process:created', process });
    return result;
}

export async function pauseProcessController (request, reply) {
    const processId = request.params.processId;

    try {
        await pauseProcess.call(this, processId);
    } catch (error) {
        if (error instanceof NotFoundError) {
            reply.code(404).send({ error: error.message });
            return;
        }

        if (error instanceof DomainError) {
            reply.code(409).send({ error: error.message });
            return;
        }

        throw error;
    }

    const process = await getProcessState.call(this, processId);
    this.broadcast({ type: 'process:updated', process });
    return { message: `Process ${processId} paused by API pause request` };
}

export async function resumeProcessController (request, reply) {
    const processId = request.params.processId;

    try {
        await resumeProcess.call(this, processId);
    } catch (error) {
        if (error instanceof NotFoundError) {
            reply.code(404).send({ error: error.message });
            return;
        }

        if (error instanceof DomainError) {
            reply.code(409).send({ error: error.message });
            return;
        }

        throw error;
    }

    const process = await getProcessState.call(this, processId);
    this.broadcast({ type: 'process:updated', process });
    return { message: `Process ${processId} resumed by API resume request` };
}

export async function stopProcessController (request, reply) {
    const processId = request.params.processId;

    try {
        await stopProcess.call(this, processId);
    } catch (error) {
        if (error instanceof NotFoundError) {
            reply.code(404).send({ error: error.message });
            return;
        }

        if (error instanceof DomainError) {
            reply.code(409).send({ error: error.message });
            return;
        }

        throw error;
    }

    const process = await getProcessState.call(this, processId);
    this.broadcast({ type: 'process:updated', process });
    return { message: `Process ${processId} stopped by API stop request` };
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