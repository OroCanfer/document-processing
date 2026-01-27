import fastifyPlugin from 'fastify-plugin';
import fastifyWebsocket from '@fastify/websocket';

const clients = new Set();

export default fastifyPlugin(async (fastify) => {
    await fastify.register(fastifyWebsocket);

    fastify.decorate('broadcast', function broadcast(payload) {
        const msg = JSON.stringify(payload);
        for (const ws of clients) {
            try {
                if (ws.readyState === 1) ws.send(msg);
            } catch (err) {
                fastify.log.warn({ err }, 'websocket broadcast send error');
            }
        }
    });

    fastify.get('/ws', { websocket: true }, (socket, req) => {
        clients.add(socket);

        socket.on('close', () => {
            clients.delete(socket);
        });

        socket.on('error', () => {
            clients.delete(socket);
        });

        (async () => {
            try {
                const processes = await fastify.processState.getAll();
                socket.send(JSON.stringify({ type: 'process:list', processes }));
            } catch (err) {
                fastify.log.warn({ err }, 'websocket initial process list');
            }
        })();
    });
}, { name: 'websocket', dependencies: ['bullMQ'] });
