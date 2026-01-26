import fs from 'node:fs';
import path from 'node:path';

export function readFileNames() {
    return fs.readdirSync(path.join(process.cwd(), 'files'));
}

export function readFileContent(fileName) {
    return fs.readFileSync(path.join(process.cwd(), 'files', fileName), 'utf8');
}

export function processFileContent(fileContent) {

    // TODO: Count words in the file content
    const words = fileContent
        .trim().split(/\s+/).filter(word => word.length > 0);

    // Split the file content into lines
    const lines = fileContent.split('\n').map(line => line.trim());
    // Filter out empty lines between the paragraphs
    /**
     * This was removed because the empty lines between the paragraphs are considered part of the text.
     * since it is the normal behavior found among all the online tools I tried.
     */
    // const filteredLines = lines.filter(line => line.length > 0);

    // TODO: Count characters in the file content
    const characters = fileContent.length;

    return {
        wordsCount: words.length,
        linesCount: lines.length,
        charactersCount: characters
    };
}

export function synthesizeAnalysis(childrenValues) {
    return {
        wordsCount: Object.values(childrenValues).reduce((acc, curr) => acc + curr.wordsCount, 0),
        linesCount: Object.values(childrenValues).reduce((acc, curr) => acc + curr.linesCount, 0),
        charactersCount: Object.values(childrenValues).reduce((acc, curr) => acc + curr.charactersCount, 0)
    };
}