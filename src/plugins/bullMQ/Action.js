import { readFileContent, processFileContent, synthesizeAnalysis } from '../../lib/helpers.js';
import ProcessState from '../../lib/ProcessState.js';

class Action {
    constructor(redis) {
        this.redis = redis;
        this.processState = new ProcessState(redis);
    }

    async processFile(job) {
        const fileName = job.data.fileName;
        const fileContent = readFileContent(fileName);
        const processResult = processFileContent(fileContent);
        return processResult;
    }

    async processAnalysis(job) {
        const childrenValues = await job.getChildrenValues();
        return synthesizeAnalysis(childrenValues);
    }
}

export default Action;