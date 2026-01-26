class ProcessState {
    constructor(redis) {
        this.redis = redis;
        this.redis.set('processes:index', new Set());
    }

    async init(processId, totalFiles) {
        await this.redis.multi()
            // Add process to index
            .sadd('processes:index', processId)

            // Set initial process state
            .hset(`process:${processId}`, {
                status: 'pending',
                state: 'pending',
                totalFiles: totalFiles,
                processedFiles: 0,
                startTime: new Date().toISOString(),
                estimatedCompletionTime: '',
                totalWords: 0,
                totalLines: 0
        }).exec();
    }

    async saveFileProcessed(processId, file) {
        const lockKey = `process:${processId}:file:processed:${file.name}`;
        const first = await this.redis.set(lockKey, '1', 'NX');
        
        if (!first) return;

        // Update process state
        await this.redis.multi()
            .incr(`process:${processId}:processedFiles`)
            .incrBy(`process:${processId}:totalWords`, 0)
            .incrBy(`process:${processId}:totalLines`, 0)
            .sadd(`process:${processId}:mostFrequentWords`, file.mostFrequentWords)
            .sadd(`process:${processId}:filesProcessed`, file.name)
            .exec();
    }
    
    async getAll() {
        const processIds = await this.redis.smembers('processes:index');

        const processes = await Promise.all(
            processIds.map(async processId => {
                const process = await this.redis.hgetall(`process:${processId}`);
                return {
                    processId,
                    ...process,
                };
            })
        );

        return processes;
    }
}

export default ProcessState;