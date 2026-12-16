// Persisted phase timer: { startedAt, pausedAt, offset }.
export function timerElapsed(t, now = Date.now()) {
  return ((t.pausedAt || now) - t.startedAt - t.offset) / 1000;
}
