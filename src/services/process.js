import crypto from 'node:crypto';

import { readFileNames } from '../lib/helpers.js';

export async function addProcessFlow () {
    const processId = crypto.randomBytes(16).toString('hex');
    const fileNames = readFileNames();
    const flow = await this.bullMQ.addProcessFlow(fileNames, processId);
    return { processId, flow };
}

export async function pauseProcess (processId) {
    await this.processState.pause(processId);
    return { message: `Process ${processId} paused by API pause request` };
}

export async function resumeProcess (processId) {
    await this.processState.resume(processId);
    return { message: `Process ${processId} resumed by API resume request` };
}

export async function stopProcess (processId) {
    await this.bullMQ.stopProcessFlow(processId);
    return { message: `Process ${processId} stopped by API stop request` };
}

export async function getProcessStatus (processId) {
    const processStatus = await this.processState.get(processId);
    return { status: processStatus.status };
}

export async function getAllProcessesState () {
    const processesState = await this.processState.getAll();
    return processesState;
}

export async function getProcessState (processId) {
    const processState = await this.processState.get(processId);
    return processState;
}