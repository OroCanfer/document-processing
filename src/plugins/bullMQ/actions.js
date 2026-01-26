import { readFileContent, processFileContent, synthesizeAnalysis } from '../../lib/helpers.js';

export async function processFile(job) {
    const fileName = job.data.fileName;
    const fileContent = readFileContent(fileName);
    const processResult = processFileContent(fileContent);
    return processResult;
}

export async function processAnalysis(job) {
    const childrenValues = await job.getChildrenValues();
    return synthesizeAnalysis(childrenValues);
}