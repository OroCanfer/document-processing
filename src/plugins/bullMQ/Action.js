import { readFileContent, processFileContent, getBytesCount } from '../../lib/helpers.js';

class Action {
    constructor(redis, processState) {
        this.redis = redis;
        this.processState = processState;
    }

    async processFile(job) {

        // Update process status to running
        await this.processState.start(job.data.processId);

        // Mimic a long running process
        await new Promise(resolve => setTimeout(resolve, 10000));

        // Process file
        const fileName = job.data.fileName;
        const fileContent = readFileContent(fileName);
        const processResult = processFileContent(fileContent);
        processResult.name = fileName;

        // Get the bytes count of the file
        const bytesCount = getBytesCount(fileContent);

        // Save file processed
        await this.processState.saveProcessedFile(job.data.processId, processResult);

        return { ...processResult, bytesCount };
    }

    async finishAnalysis(job) {

        // Update process status to completed
        await this.processState.complete(job.data.processId);

        // Get the process state
        const processState = await this.processState.get(job.data.processId);

        return processState;
    }
}

export default Action;