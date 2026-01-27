export async function onProcessCompleted(job, jobResult) {
    this.log.info(`The analysis process ${job.data.processId} completed successfully with result ${JSON.stringify(jobResult, null, 2)}`);
    this.broadcast({ type: 'process:updated', process: jobResult });
}

export async function onProcessFailed(job, error, previousAttempt) {
    this.log.error(`The processing of the analysis process ${job.data.processId} failed with error "${error}" and previous attempt ${JSON.stringify(previousAttempt, null, 2)}`);
    await this.processState.fail(job.data.processId);
    const process = await this.processState.get(job.data.processId);
    this.broadcast({ type: 'process:updated', process });
}

export async function onProcessError(error) {
    this.log.error(`The processing of the analysis process failed with error: ${error}`);
}

export async function onFileCompleted(job, jobResult) {
    this.log.info(`The processing of file ${job.data.fileName} completed successfully with result ${JSON.stringify(jobResult, null, 2)}`);
    const process = await this.processState.get(job.data.processId);
    this.broadcast({ type: 'process:updated', process });
}

export async function onFileFailed(job, error, previousAttempt) {
    this.log.error(`The processing of file ${job.data.fileName} failed with error "${error}" and previous attempt ${JSON.stringify(previousAttempt, null, 2)}`);
}

export async function onFileError(error) {
    this.log.error(`The processing of file failed with error: ${error}`);
}