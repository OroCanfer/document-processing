import fs from 'node:fs';
import path from 'node:path';
import { stat } from 'node:fs/promises';
import { TextSummarizer } from 'fast-ai-text-summary';

const defaultSummarizer = new TextSummarizer();

export function readFileNames() {
    return fs.readdirSync(path.join(process.cwd(), 'files'));
}

export function readFileContent(fileName) {
    return fs.readFileSync(path.join(process.cwd(), 'files', fileName), 'utf8');
}

/**
 * Process file content: word/line/char counts, top 10 frequent words, AI summary.
 * @param {string} fileContent - Raw file text
 * @param {{ summarizer?: { summarize: (content: string, n: number) => string } }} [opts] - Optional. Inject summarizer for tests.
 */
export function processFileContent(fileContent, opts = {}) {

    // Count words in the file content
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

    // Count characters in the file content
    const characters = fileContent.length;

    // Get the 10 most frequent words
    const mostFrequentWords = Object.entries(words.reduce((acc, word) => {
        acc[word] = (acc[word] || 0) + 1;
        return acc;
    }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([word, count]) => word);

    const summarizer = opts.summarizer ?? defaultSummarizer;
    const summary = summarizer.summarize(fileContent, 3);

    return {
        wordsCount: words.length,
        linesCount: lines.length,
        charactersCount: characters,
        mostFrequentWords,
        summary
    };
}

export function getScriptContent(scriptName) {
    return fs.readFileSync(path.join(process.cwd(), 'scripts', scriptName), 'utf8');
}

export function processToResponse(processId, process, filesProcessed, mostFrequentWords) {
    return {
        process_id: processId,
        status: process.status,
        progress: {
            total_files: process.totalFiles,
            processed_files: process.processedFiles,
            percentage: Math.round((process.processedFiles / process.totalFiles) * 100)
        },
        started_at: process.startTime ? new Date(Number(process.startTime)).toISOString() : '',
        estimated_completion: process.estimatedCompletionTime ? new Date(Number(process.estimatedCompletionTime)).toISOString() : '',
        results: {
            total_words: process.totalWords,
            total_lines: process.totalLines,
            most_frequent_words: mostFrequentWords,
            files_processed: filesProcessed
        }
    };
}

export async function getTotalBytes(fileNames) {
    let total = 0;

    for (const fileName of fileNames) {
        const { size } = await stat(path.join(process.cwd(), 'files', fileName));
        total += size;
    }

    return total;
}

export function getBytesCount(fileContent) {
    return Buffer.byteLength(fileContent, 'utf8');
}