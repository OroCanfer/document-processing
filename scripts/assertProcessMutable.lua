-- KEYS[1] = process hash key
-- ARGV[1] = attempted action (pause | resume | stop)

local status = redis.call("HGET", KEYS[1], "status")

if status == "COMPLETED" or status == "FAILED" or status == "STOPPED" then
  return { "error", status }
end

return { "ok", status }