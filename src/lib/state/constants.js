export const PENDING_STATUS = 'PENDING';
export const RUNNING_STATUS = 'RUNNING';
export const PAUSED_STATUS = 'PAUSED';
export const COMPLETED_STATUS = 'COMPLETED';
export const FAILED_STATUS = 'FAILED';
export const STOPPED_STATUS = 'STOPPED';

export const FALLBACK_MS_PER_BYTE = 0.000_4; // 0.4ms per byte, used to estimate the completion time when no stats are available