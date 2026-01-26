import { PENDING_STATUS, COMPLETED_STATUS, FAILED_STATUS } from './constants.js';
import { getScriptContent } from '../helpers.js';

class ProcessState {
    constructor(redis) {
        this.redis = redis;
        this.redis.defineCommand('setProcessRunningOnce', {
            numberOfKeys: 1,
            lua: getScriptContent('setRunningOnce.lua')
        });
    }

    async init(processId, totalFiles) {
        await this.redis.multi()
            // Add process to index
            .sadd('processes:index', processId)

            // Set initial process state
            .hset(`process:${processId}`, {
                status: PENDING_STATUS,
                totalFiles: totalFiles,
                processedFiles: 0,
                startTime: '',
                estimatedCompletionTime: '',
                endTime: '',
                totalWords: 0,
                totalLines: 0
        }).exec();
    }

    async saveProcessedFile(processId, file) {
        const lockKey = `process:${processId}:file:processed:${file.name}`;
        const first = await this.redis.set(lockKey, '1', 'NX', 'EX', 3600); // 1 hour TTL
        
        if (!first) return;

        // Update process state
        await this.redis.multi()
            .hincrby(`process:${processId}`, 'processedFiles', 1)
            .hincrby(`process:${processId}`, 'totalWords', file.wordsCount)
            .hincrby(`process:${processId}`, 'totalLines', file.linesCount)
            .sadd(`process:${processId}:mostFrequentWords`, ...file.mostFrequentWords)
            .sadd(`process:${processId}:filesProcessed`, file.name)
            .exec();
    }
    
    async getAll() {
        // Get all process ids
        const processIds = await this.redis.smembers('processes:index');

        // Get all processes data
        const processes = await Promise.all(
            processIds.map(async processId => {
                const [process, filesProcessed, mostFrequentWords] = await Promise.all([
                    this.redis.hgetall(`process:${processId}`),
                    this.redis.smembers(`process:${processId}:filesProcessed`),
                    this.redis.smembers(`process:${processId}:mostFrequentWords`)
                ]);

                return {
                    process_id: processId,
                    status: process.status,
                    progress: {
                        total_files: process.totalFiles,
                        processed_files: process.processedFiles,
                        percentage: Math.round((process.processedFiles / process.totalFiles) * 100)
                    },
                    started_at: process.startTime ? new Date(process.startTime).toISOString() : '',
                    estimated_completion: process.estimatedCompletionTime ? new Date(process.estimatedCompletionTime).toISOString() : '',
                    results: {
                        total_words: process.totalWords,
                        total_lines: process.totalLines,
                        most_frequent_words: mostFrequentWords,
                        files_processed: filesProcessed
                    }
                };
            })
        );

        return processes;
    }

    async start(processId) {
        await this.redis.setProcessRunningOnce(`process:${processId}`, new Date().toISOString());
    }

    async complete(processId) {
        await this.redis.multi()
            .hset(`process:${processId}`, 'status', COMPLETED_STATUS)
            .hset(`process:${processId}`, 'endTime', new Date().toISOString())
            .exec();
    }

    async fail(processId) {
        await this.redis.multi()
            .hset(`process:${processId}`, 'status', FAILED_STATUS)
            .hset(`process:${processId}`, 'endTime', new Date().toISOString())
            .exec();
    }
}

export default ProcessState;