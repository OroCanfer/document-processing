-- KEYS[1] = process hash key
-- ARGV[1] = timestamp (ISO string)

local processKey = KEYS[1]
local bytesCount = ARGV[1]
local msPerByte = ARGV[2]

local status = redis.call("HGET", processKey, "status")

-- Already RUNNING or COMPLETED → do nothing
if status == "RUNNING" or status == "COMPLETED" then
    return status
end

if not bytesCount or not msPerByte then
    return "error: bytesCount or msPerByte is required"
end

-- Redis server time
local time = redis.call("TIME")
local nowMs = (time[1] * 1000) + math.floor(time[2] / 1000)

-- Calculate estimated completion time
local estimatedCompletionTime = math.floor(nowMs + bytesCount * msPerByte)

-- Set to RUNNING once
redis.call("HSET", processKey,
    "status", "RUNNING",
    "startTime", nowMs,
    "estimatedCompletionTime", estimatedCompletionTime
)

return "running"