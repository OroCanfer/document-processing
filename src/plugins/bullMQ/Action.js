import { readFileContent, processFileContent, synthesizeAnalysis } from '../../lib/helpers.js';

class Action {
    constructor(redis, processState) {
        this.redis = redis;
        this.processState = processState;
    }

    async processFile(job) {
        const fileName = job.data.fileName;
        const fileContent = readFileContent(fileName);
        const processResult = processFileContent(fileContent);
        processResult.name = fileName;
        await this.processState.saveFileProcessed(job.data.processId, processResult);
        return processResult;
    }

    async processAnalysis(job) {
        const childrenValues = await job.getChildrenValues();
        return synthesizeAnalysis(childrenValues);
    }
}

export default Action;