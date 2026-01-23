import fastifyPlugin from 'fastify-plugin';

export default fastifyPlugin(async (fastify, options) => {



    fastify.decorate('bullMQ', {
        addJob: async (jobName, jobData) => {
            return {jobName, jobData};
        }
    });
});