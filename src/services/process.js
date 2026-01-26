import crypto from 'node:crypto';

import { readFileNames } from '../lib/helpers.js';

export async function addProcessFlow () {
    const processId = crypto.randomBytes(16).toString('hex');
    const fileNames = readFileNames();
    await this.bullMQ.addProcessFlow(fileNames, processId);
    return { processId };
}

export async function getAllProcessesState () {
    const processesState = await this.processState.getAll();
    return processesState;
}

export async function getProcessState (processId) {
    const processState = await this.processState.get(processId);
    return processState;
}