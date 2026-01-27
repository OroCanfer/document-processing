import {
    PENDING_STATUS,
    RUNNING_STATUS,
    PAUSED_STATUS,
    COMPLETED_STATUS,
    FAILED_STATUS,
    STOPPED_STATUS,
    FALLBACK_MS_PER_BYTE,
    ALLOWED_TRANSITIONS } from './constants.js';
import { getScriptContent, processToResponse, getTotalBytes } from '../helpers.js';
import { DomainError, NotFoundError } from '../errors.js';

class ProcessState {
    constructor(redis) {
        this.redis = redis;
        this.redis.defineCommand('setProcessRunningOnce', {
            numberOfKeys: 1,
            lua: getScriptContent('setRunningOnce.lua')
        });
        this.redis.defineCommand('assertProcessMutable', {
            numberOfKeys: 1,
            lua: getScriptContent('assertProcessMutable.lua')
        });
    }

    async init(processId, fileNames) {
        await this.redis.multi()
            // Add process to index
            .sadd('processes:index', processId)

            // Set initial process state
            .hset(`process:${processId}`, {
                status: PENDING_STATUS,
                totalFiles: fileNames.length,
                processedFiles: 0,
                startTime: '',
                estimatedCompletionTime: '',
                endTime: '',
                totalWords: 0,
                totalLines: 0
            })
            .sadd(`process:${processId}:files`, ...fileNames)
            .exec();
    }

    async saveProcessedFile(processId, file) {
        const lockKey = `process:${processId}:file:processed:${file.name}`;
        const first = await this.redis.set(lockKey, '1', 'NX', 'EX', 3600); // 1 hour TTL
        
        if (!first) return;

        // Update process state
        /**
         * Only save revelant data to the process state and not the file content
         */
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

                return processToResponse(processId, process, filesProcessed, mostFrequentWords);
            })
        );

        return processes;
    }

    async get(processId) {
        const [process, filesProcessed, mostFrequentWords] = await Promise.all([
            this.redis.hgetall(`process:${processId}`),
            this.redis.smembers(`process:${processId}:filesProcessed`),
            this.redis.smembers(`process:${processId}:mostFrequentWords`)
        ]);

        return processToResponse(processId, process, filesProcessed, mostFrequentWords);
    }

    async updateStatus(processId, nextStatus) {
        const key = `process:${processId}`;

        const currentStatus = await this.redis.hget(key, 'status');

        if (!currentStatus) {
            throw new NotFoundError(`Process ${processId} not found`);
        }

        this.assertTransitionAllowed(currentStatus, nextStatus);

        await this.redis.hset(key, 'status', nextStatus);
    }

    async start(processId) {
        await this.redis.del(`process:${processId}:paused`);
        const fileNames = await this.redis.smembers(`process:${processId}:files`);
        const bytesCount = await getTotalBytes(fileNames);
        const msPerByte = await this.getMsPerByte();

        try {
            await this.redis.setProcessRunningOnce(`process:${processId}`,
                bytesCount,
                msPerByte
            );
        } catch (error) {
            throw new DomainError(`Error starting process ${processId}: ${error.message}`);
        }
    }

    async isRunning(processId) {
        const status = await this.redis.hget(`process:${processId}`, 'status');
        return status === RUNNING_STATUS;
    }

    async isPaused(processId) {
        return await this.redis.exists(`process:${processId}:paused`);
    }

    async isStopped(processId) {
        return await this.redis.exists(`process:${processId}:stopped`);
    }

    async pause(processId) {
        
        if (!await this.isRunning(processId)) {
            return;
        }

        let result;
        let status;
        try {
            [result, status] = await this.redis.assertProcessMutable(`process:${processId}`, 'pause');
        } catch (error) {
            throw new DomainError(`Error pausing process ${processId}: ${error.message}`);
        }

        if (result === 'error') {
            throw new DomainError(`Process ${processId} is not mutable to pause, status: ${status}`);
        }

        await this.redis.set(`process:${processId}:paused`, '1');

        await this.updateStatus(processId, PAUSED_STATUS);
    }

    async resume(processId) {

        if (!await this.isRunning(processId)) {
            return;
        }
        
        let result;
        let status;
        try {
            [result, status] = await this.redis.assertProcessMutable(`process:${processId}`, 'resume');
        } catch (error) {
            throw new DomainError(`Error resuming process ${processId}: ${error.message}`);
        }

        if (result === 'error') {
            throw new DomainError(`Process ${processId} is not mutable to resume, status: ${status}`);
        }

        await this.redis.del(`process:${processId}:paused`);

        await this.updateStatus(processId, RUNNING_STATUS);
    }

    async stop(processId) {

        if (!await this.isRunning(processId)) {
            return;
        }

        let result;
        let status;
        try {
            [result, status] = await this.redis.assertProcessMutable(`process:${processId}`, 'stop');
        } catch (error) {
            throw new DomainError(`Error stopping process ${processId}: ${error.message}`);
        }

        if (result === 'error') {
            throw new DomainError(`Process ${processId} is not mutable to stop, status: ${status}`);
        }

        await this.redis.multi()
            .del(`process:${processId}:paused`)
            .set(`process:${processId}:stopped`, '1')
            .exec();

        await this.updateStatus(processId, STOPPED_STATUS);
    }

    async complete(processId) {
        await this.redis.multi()
            .del(`process:${processId}:paused`)
            .hset(`process:${processId}`, 'endTime', new Date().toISOString())
            .exec();

        await this.updateStatus(processId, COMPLETED_STATUS);
    }

    async fail(processId) {

        if (await this.isStopped(processId)) {
            return;
        }

        await this.redis.multi()
            .del(`process:${processId}:paused`)
            .hset(`process:${processId}`, 'endTime', new Date().toISOString())
            .exec();

        await this.updateStatus(processId, FAILED_STATUS);
    }

    async recordStats(bytesCount, durationMs) {
        await this.redis.multi()
            .incrby('stats:totalBytes', bytesCount)
            .incrbyfloat('stats:totalDurationMs', durationMs)
            .exec();
    }
    
    async getMsPerByte() {
        const [totalBytes, totalDurationMs] = await Promise.all([
            this.redis.get('stats:totalBytes'),
            this.redis.get('stats:totalDurationMs')
        ]);

        if (!totalBytes || !totalDurationMs || Number(totalBytes) === 0) {
            return FALLBACK_MS_PER_BYTE;
        }

        return Number(totalDurationMs) / Number(totalBytes);
    }

    async estimateCompletionTimeMs(bytesCount) {
        const msPerByte = await this.getMsPerByte();

        return Math.round(msPerByte * bytesCount); // Round to the nearest integer to avoid precision issues
    }

    assertTransitionAllowed(from, to) {
        if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
            throw new DomainError(`Transition from ${from} to ${to} is not allowed`);
        }
    }
}

export default ProcessState;