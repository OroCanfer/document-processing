-- KEYS[1] = process hash key
-- ARGV[1] = timestamp (ISO string)

local processKey = KEYS[1]
local now = ARGV[1]

local status = redis.call("HGET", processKey, "status")

-- Already RUNNING or COMPLETED → do nothing
if status == "RUNNING" or status == "COMPLETED" then
    return status
end

-- Set to RUNNING once
redis.call("HSET", processKey,
    "status", "RUNNING",
    "startTime", now
)

return "running"