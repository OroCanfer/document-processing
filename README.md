# document-processing

Document analysis service: process text files in `files/`, collect word/line counts, most frequent words, and AI-generated summaries. Orchestrates work via **BullMQ** (Redis/Valkey) and exposes a REST API plus a real-time web monitor.

---

## Approach and design decisions

- **Queue-based processing**: Analysis is split into a **process** flow and per-**file** jobs. BullMQ `FlowProducer` creates a parent job (`processes` queue) and child jobs (`files` queue). Workers run with concurrency 5. Parent fails if any child fails (`failParentOnFailure: true`).

- **State in Redis**: Process lifecycle (PENDING → RUNNING → PAUSED | COMPLETED | FAILED | STOPPED) and aggregated results live in Redis hashes/sets. Lua scripts (`setRunningOnce.lua`, `assertProcessMutable.lua`) enforce **atomic** “run once” and valid state transitions (e.g. no pause/resume/stop on COMPLETED/FAILED/STOPPED).

- **Pause / stop semantics**: Pause uses a `process:{id}:paused` key; workers throw `DelayedError` so BullMQ retries later. Stop sets `process:{id}:stopped`; file jobs throw `UnrecoverableError` and are skipped. Parent completion is not overwritten by FAILED when already stopped.

- **Completion-time estimation**: Bytes-per-file and `stats:totalBytes` / `stats:totalDurationMs` drive a `ms/byte` metric. `setRunningOnce` uses it to set `estimatedCompletionTime` when a process first goes RUNNING. A fallback `ms/byte` is used when no stats exist.

- **Real-time updates**: A WebSocket server at `/ws` keeps connected clients in a `Set` and `broadcast`s `process:list`, `process:created`, and `process:updated` payloads. The monitor UI and controllers/event handlers trigger these updates.

- **API surface**: REST endpoints for start, pause, resume, stop, status, list, and results. Domain errors (`NotFoundError`, `ConflictError`, `DomainError`) and lifecycle checks are centralized; Fastify returns 404/409/500 accordingly.

- **Stack**: **Fastify**, **BullMQ**, **ioredis**, **Valkey** (Redis-compatible). **Yarn 4 PnP**; Docker uses Node 25 Alpine and `yarn install --immutable` + `yarn start`.

---

## Installation and usage

### Prerequisites

- **Node.js** 18+ and **Yarn** 4 (e.g. `corepack enable` + `yarn set version 4`)
- **Redis** or **Valkey** (e.g. local on `localhost:6379` or via Docker)

### Local setup

1. Clone the repo and install dependencies:

   ```bash
   git clone <repo-url>
   cd document-processing
   yarn install
   ```

2. Configure Redis (optional; defaults: `localhost:6379`):

   ```bash
   cp .env.example .env
   # Edit .env: REDIS_HOST, REDIS_PORT
   ```

3. Run the app:

   ```bash
   yarn start
   # or, for dev with watch + inspector:
   yarn dev
   ```

4. Ensure text files exist in `files/` (e.g. `text_1.txt` … `text_10.txt`). The service reads that directory for analysis.

- **API**: `http://localhost:3000` — see **[API_DOCS.md](./API_DOCS.md)** for full endpoint specification.
  - `GET /health` — health check
  - `POST /process/start` — start analysis
  - `GET /process/list` — list all processes
  - `GET /process/status/:processId` — status only
  - `GET /process/results/:processId` — full process state and results
  - `POST /process/pause/:processId` — pause
  - `POST /process/resume/:processId` — resume
  - `POST /process/stop/:processId` — stop

- **Monitor**: Open `http://localhost:3000` in a browser. The UI lists processes, shows progress, and lets you start/pause/resume/stop. Real-time updates use WebSockets at `/ws`.

### Docker

```bash
docker compose up --build
```

- **Valkey** runs as a separate service; the app waits for it to be healthy.
- The API listens on port **3000**.
- Redis config is set in `docker-compose.yml` (`REDIS_HOST`, `REDIS_PORT`). The `.env` file is not used in Docker (it’s in `.dockerignore`); it’s for local development only.

---

## Key findings and technical considerations

- **Atomic “run once”**: Moving a process from PENDING → RUNNING (and setting `startTime`, `estimatedCompletionTime`) is done in a single Lua script. This avoids races when multiple workers or retries touch the same process.

- **Transition rules**: Valid state changes are explicit (see `ALLOWED_TRANSITIONS` in `src/lib/state/constants.js`). Pause/resume/stop are rejected for COMPLETED, FAILED, STOPPED via `assertProcessMutable` before updating Redis.

- **Idempotent file results**: `saveProcessedFile` uses a `process:{id}:file:processed:{name}` NX key so each file’s stats are applied only once, even if job retries occur.

- **Per-file stats**: Processing time and byte count are recorded per file and aggregated into `stats:totalBytes` / `stats:totalDurationMs` to improve completion estimates over time.

- **AI summaries**: `fast-ai-text-summary` generates short summaries per file. This adds latency; consider it when scaling or tuning concurrency.

- **WebSocket scaling**: The current implementation uses an in-memory `Set` of clients. For multiple instances, you’d need a shared pub/sub (e.g. Redis) to broadcast across nodes.

---

## Running tests

- **All tests** (Node.js test runner, TAP reporter, `.env` loaded):

  ```bash
  yarn test
  ```

- **App health check only**:

  ```bash
  yarn test:app
  ```

- **File-processing helpers** (no Redis):

  ```bash
  yarn test:helpers
  ```

- **Process route handlers** (requires Redis):

  ```bash
  yarn test:process
  ```

Tests use `buildApp({ logger: false })` and `fastify.inject()`. Redis is required for `test:process` and any integration-style tests that hit process/queue code. `test:app` only checks `GET /health`; `test:helpers` exercises helpers (e.g. `processFileContent`, `processToResponse`, `getBytesCount`) and does not use Redis.

---

## Project layout (summary)

- `src/app.js` — Fastify app, plugins, routes
- `src/server.js` — HTTP server bootstrap
- `src/plugins/bullMQ/` — Queues, workers, flow producer, process state
- `src/plugins/websocket.js` — WebSocket server and broadcast
- `src/routes/` — Health and process REST routes
- `src/controllers/` — Process action handlers
- `src/services/` — Process service layer
- `src/lib/state/` — `ProcessState`, constants
- `src/lib/helpers.js` — File I/O, analysis helpers, response shape
- `scripts/*.lua` — Redis Lua scripts for atomic state updates
- `files/` — Text files to analyse
- `public/index.html` — Monitor UI
