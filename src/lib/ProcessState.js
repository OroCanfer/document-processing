class ProcessState {
    constructor(redis) {
        this.redis = redis;
    }

    async init(processId, totalFiles) {
        await this.redis.mset({
            [`process:${processId}:state`]: 'pending',
            [`process:${processId}:totalFiles`]: totalFiles,
            [`process:${processId}:processedFiles`]: 0,
            [`process:${processId}:startTime`]: new Date().toISOString(),
            [`process:${processId}:estimatedCompletionTime`]: null,
            [`process:${processId}:totalWords`]: 0,
            [`process:${processId}:totalLines`]: 0,
            [`process:${processId}:mostFrequentWords`]: new Set(),
            [`process:${processId}:filesProcessed`]: new Set(),
        });
    }

    async saveFileProcessed(processId, file) {
        const lockKey = `process:${processId}:file:processed:${file.name}`;
        const first = await this.redis.set(lockKey, '1', 'NX');
        
        if (!first) return;

        const tx = this.redis.multi();
        tx.incr(`process:${processId}:processedFiles`);
        tx.incrBy(`process:${processId}:totalWords`, 0);
        tx.incrBy(`process:${processId}:totalLines`, 0);
        tx.sadd(`process:${processId}:mostFrequentWords`, file.mostFrequentWords);
        tx.sadd(`process:${processId}:filesProcessed`, file.name);
        await tx.exec();
    }
    
    
}

export default ProcessState;