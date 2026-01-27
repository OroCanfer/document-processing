# API documentation

REST API for the document analysis service. The server listens on **port 3000** by default.

**Base URL:** `http://localhost:3000`

All process endpoints are under the `/process` prefix. Request and response bodies are JSON unless otherwise noted.

---

## Endpoints overview

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/process/start` | Start a new analysis process |
| `GET` | `/process/list` | List all processes |
| `GET` | `/process/status/:processId` | Get process status only |
| `GET` | `/process/results/:processId` | Get full process state and results |
| `POST` | `/process/pause/:processId` | Pause a process |
| `POST` | `/process/resume/:processId` | Resume a paused process |
| `POST` | `/process/stop/:processId` | Stop a process |

---

## Error responses

### 404 Not Found

Returned when the process does not exist (pause, resume, stop only).

```json
{ "error": "Process <processId> not found" }
```

### 409 Conflict

Returned when the requested action is not allowed for the current process state (e.g. pause/resume/stop on a completed, failed, or stopped process).

```json
{ "error": "Process <processId> is not mutable to pause, status: COMPLETED" }
```

Other domain errors (e.g. transition not allowed) also use `409` with an `error` message.

### 500 Internal Server Error

Unhandled server errors.

```json
{
  "error": "Internal server error",
  "requestId": "<request-id>"
}
```

---

## Process status values

| Status | Description |
|--------|-------------|
| `PENDING` | Process created, not yet running |
| `RUNNING` | Analysis in progress |
| `PAUSED` | Process paused by API |
| `COMPLETED` | All files processed successfully |
| `FAILED` | Process failed (e.g. job error) |
| `STOPPED` | Process stopped by API |

---

## Endpoint details

### `GET /health`

Health check. Does not require Redis.

**Response:** `200 OK`

```json
{ "ok": true }
```

---

### `POST /process/start`

Starts a new document analysis process. Reads text files from the `files/` directory and enqueues a BullMQ flow (parent process job + per-file child jobs).

**Request:** No body.

**Response:** `200 OK`

| Field | Type | Description |
|-------|------|-------------|
| `processId` | `string` | Unique process ID (32‑character hex). Use for status, results, pause, resume, stop. |
| `flow` | `object` | _(Optional)_ BullMQ flow metadata. Implementation detail. |

**Example:**

```json
{
  "processId": "a1b2c3d4e5f6789012345678abcdef01"
}
```

---

### `GET /process/list`

Returns all processes and their full state.

**Response:** `200 OK`

Array of [process objects](#process-object-shape). May be empty.

---

### `GET /process/status/:processId`

Returns only the status of a process.

**URL parameters:**

| Name | Type | Description |
|------|------|-------------|
| `processId` | `string` | Process ID returned from `POST /process/start`. |

**Response:** `200 OK`

```json
{ "status": "RUNNING" }
```

`status` is one of: `PENDING`, `RUNNING`, `PAUSED`, `COMPLETED`, `FAILED`, `STOPPED`.

---

### `GET /process/results/:processId`

Returns the full process state and analysis results.

**URL parameters:**

| Name | Type | Description |
|------|------|-------------|
| `processId` | `string` | Process ID. |

**Response:** `200 OK`

A [process object](#process-object-shape). If the process does not exist, the response may be incomplete or inconsistent.

---

### `POST /process/pause/:processId`

Pauses a running or pending process. File jobs in progress will delay and retry until the process is resumed or stopped.

**URL parameters:**

| Name | Type | Description |
|------|------|-------------|
| `processId` | `string` | Process ID. |

**Response:** `200 OK`

```json
{
  "message": "Process <processId> paused by API pause request"
}
```

**Errors:**

- `404`: Process not found.
- `409`: Process not mutable to pause (e.g. already `COMPLETED`, `FAILED`, or `STOPPED`).

---

### `POST /process/resume/:processId`

Resumes a paused process.

**URL parameters:**

| Name | Type | Description |
|------|------|-------------|
| `processId` | `string` | Process ID. |

**Response:** `200 OK`

```json
{
  "message": "Process <processId> resumed by API resume request"
}
```

**Errors:**

- `404`: Process not found.
- `409`: Process not mutable to resume (e.g. not `PAUSED`).

---

### `POST /process/stop/:processId`

Permanently stops a process. Remaining file jobs are skipped; the process moves to `STOPPED`.

**URL parameters:**

| Name | Type | Description |
|------|------|-------------|
| `processId` | `string` | Process ID. |

**Response:** `200 OK`

```json
{
  "message": "Process <processId> stopped by API stop request"
}
```

**Errors:**

- `404`: Process not found.
- `409`: Process not mutable to stop (e.g. already `COMPLETED`, `FAILED`, or `STOPPED`).

---

## Process object shape

Returned by `GET /process/list`, `GET /process/results/:processId`, and used in WebSocket `process:created` / `process:updated` payloads.

| Field | Type | Description |
|-------|------|-------------|
| `process_id` | `string` | Process ID. |
| `status` | `string` | One of the [process status values](#process-status-values). |
| `progress` | `object` | Progress information. |
| `progress.total_files` | `number \| string` | Total number of files to process. |
| `progress.processed_files` | `number \| string` | Number of files processed so far. |
| `progress.percentage` | `number` | `0`–`100`; `Math.round((processed / total) * 100)`. |
| `started_at` | `string` | ISO 8601 timestamp when the process started, or `""` if not started. |
| `estimated_completion` | `string` | ISO 8601 estimated completion time, or `""` if unknown. |
| `results` | `object` | Aggregated results. |
| `results.total_words` | `number \| string` | Total word count across processed files. |
| `results.total_lines` | `number \| string` | Total line count across processed files. |
| `results.most_frequent_words` | `string[]` | Up to 10 most frequent words across all processed files. |
| `results.files_processed` | `string[]` | Names of files processed so far. |

**Example:**

```json
{
  "process_id": "a1b2c3d4e5f6789012345678abcdef01",
  "status": "COMPLETED",
  "progress": {
    "total_files": "10",
    "processed_files": "10",
    "percentage": 100
  },
  "started_at": "2025-01-26T12:00:00.000Z",
  "estimated_completion": "2025-01-26T12:00:05.000Z",
  "results": {
    "total_words": "1500",
    "total_lines": "120",
    "most_frequent_words": ["the", "a", "and"],
    "files_processed": ["text_1.txt", "text_2.txt", "text_3.txt"]
  }
}
```

---

## WebSocket (real-time updates)

A WebSocket server is available at **`/ws`** (`ws://localhost:3000/ws`) for real-time process updates. Connect to receive pushed events; no client messages are required.

**Message format:** JSON objects with a `type` field.

| `type` | Payload | Description |
|--------|---------|-------------|
| `process:list` | `{ "type": "process:list", "processes": <process[] /> }` | Full list of processes (e.g. on connect). |
| `process:created` | `{ "type": "process:created", "process": <process /> }` | A new process was started. |
| `process:updated` | `{ "type": "process:updated", "process": <process /> }` | A process was updated (pause, resume, stop, or progress). |

`<process />` uses the [process object shape](#process-object-shape) above.
