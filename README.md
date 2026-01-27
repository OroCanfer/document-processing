# document-processing

## Running with Docker

```bash
docker compose up --build
```

The API listens on port 3000. Redis runs as a separate service; the app waits for Redis to be healthy before starting.

**Environment:** Docker does not use a `.env` file. Redis config (`REDIS_HOST`, `REDIS_PORT`) is set in `docker-compose.yml` for the app service. The `.env` file is ignored by the image (see `.dockerignore`) and is only for local development.

## Monitor

A web UI at `/` lets you list processes, start new ones, and pause/resume/stop running jobs. It uses WebSockets (`/ws`) for real-time updates when process state changes.