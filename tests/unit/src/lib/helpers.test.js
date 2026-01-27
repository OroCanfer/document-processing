import test from 'node:test';
import assert from 'node:assert/strict';

import {
    processFileContent,
    processToResponse,
    getBytesCount,
    readFileContent,
    readFileNames
} from '../../../../src/lib/helpers.js';

const mockSummarizer = {
    summarize(content, n) {
        return `mocked summary (${n} sentences)`;
    }
};

test('getBytesCount returns UTF-8 byte length', async (t) => {
    assert.strictEqual(getBytesCount(''), 0);
    assert.strictEqual(getBytesCount('a'), 1);
    assert.strictEqual(getBytesCount('hello world'), 11);
    const umlaut = 'café';
    assert.strictEqual(getBytesCount(umlaut), Buffer.byteLength(umlaut, 'utf8'));
});

test('processFileContent: word, line, character counts', async (t) => {
    const content = 'one two three\nfour five\n\nsix';
    const result = processFileContent(content, { summarizer: mockSummarizer });

    assert.strictEqual(result.wordsCount, 6);
    assert.strictEqual(result.linesCount, 4);
    assert.strictEqual(result.charactersCount, content.length);
    assert.strictEqual(result.summary, 'mocked summary (3 sentences)');
});

test('processFileContent: empty content', async (t) => {
    const result = processFileContent('', { summarizer: mockSummarizer });

    assert.strictEqual(result.wordsCount, 0);
    assert.strictEqual(result.linesCount, 1);
    assert.strictEqual(result.charactersCount, 0);
    assert.ok(Array.isArray(result.mostFrequentWords));
    assert.strictEqual(result.mostFrequentWords.length, 0);
});

test('processFileContent: most frequent words', async (t) => {
    const content = 'a b a c a b a d e f g h i j';
    const result = processFileContent(content, { summarizer: mockSummarizer });

    assert.strictEqual(result.mostFrequentWords[0], 'a');
    assert.strictEqual(result.mostFrequentWords[1], 'b');
    assert.strictEqual(result.mostFrequentWords.length, 10);
});

test('processFileContent: fewer than 10 unique words', async (t) => {
    const content = 'x x y y z';
    const result = processFileContent(content, { summarizer: mockSummarizer });

    assert.deepStrictEqual(result.mostFrequentWords, ['x', 'y', 'z']);
});

test('processFileContent: multiple spaces trimmed', async (t) => {
    const content = '  alpha   beta   gamma  ';
    const result = processFileContent(content, { summarizer: mockSummarizer });

    assert.strictEqual(result.wordsCount, 3);
});

test('processToResponse: full process state', async (t) => {
    const processId = 'abc123';
    const process = {
        status: 'COMPLETED',
        totalFiles: '10',
        processedFiles: '10',
        totalWords: '100',
        totalLines: '50',
        startTime: '1700000000000',
        estimatedCompletionTime: '1700000010000'
    };
    const filesProcessed = ['a.txt', 'b.txt'];
    const mostFrequentWords = ['the', 'a'];

    const out = processToResponse(processId, process, filesProcessed, mostFrequentWords);

    assert.strictEqual(out.process_id, processId);
    assert.strictEqual(out.status, 'COMPLETED');
    assert.strictEqual(out.progress.total_files, '10');
    assert.strictEqual(out.progress.processed_files, '10');
    assert.strictEqual(out.progress.percentage, 100);
    assert.strictEqual(out.results.total_words, '100');
    assert.strictEqual(out.results.total_lines, '50');
    assert.deepStrictEqual(out.results.most_frequent_words, mostFrequentWords);
    assert.deepStrictEqual(out.results.files_processed, filesProcessed);
    assert.ok(out.started_at.endsWith('Z'));
    assert.ok(out.estimated_completion.endsWith('Z'));
});

test('processToResponse: zero progress, no times', async (t) => {
    const process = {
        status: 'PENDING',
        totalFiles: '5',
        processedFiles: '0',
        totalWords: '0',
        totalLines: '0',
        startTime: '',
        estimatedCompletionTime: ''
    };

    const out = processToResponse('id', process, [], []);

    assert.strictEqual(out.progress.percentage, 0);
    assert.strictEqual(out.started_at, '');
    assert.strictEqual(out.estimated_completion, '');
});

test('readFileNames returns array of filenames', async (t) => {
    const names = readFileNames();
    assert.ok(Array.isArray(names));
    assert.ok(names.length >= 1);
    assert.ok(names.some((n) => n.endsWith('.txt')));
});

test('readFileContent returns file content as string', async (t) => {
    const names = readFileNames();
    const first = names.find((n) => n.endsWith('.txt'));
    assert.ok(first, 'at least one .txt file in files/');
    const content = readFileContent(first);
    assert.strictEqual(typeof content, 'string');
});

test('processFileContent + getBytesCount roundtrip with real file', async (t) => {
    const names = readFileNames().filter((n) => n.endsWith('.txt'));
    if (names.length === 0) return t.skip('no .txt files in files/');
    const content = readFileContent(names[0]);
    const processed = processFileContent(content, { summarizer: mockSummarizer });
    const bytes = getBytesCount(content);

    assert.ok(processed.wordsCount >= 0);
    assert.ok(processed.linesCount >= 1);
    assert.strictEqual(processed.charactersCount, content.length);
    assert.ok(bytes > 0);
});
