// Deterministic simulated clock. The sandbox never reads the wall clock for decisions, so every run is
// reproducible. SIM time is labelled and is NOT the real date (the project's date/clock discrepancy
// stays unresolved and is not touched by this module).
export const SIM_EPOCH = '2026-01-01T00:00:00.000Z';
export const CLOCK_LABEL = 'SIMULATED CLOCK (sandbox time, not the real date)';

export function createClock({ start = SIM_EPOCH, stepMs = 0 } = {}) {
  let t = Date.parse(start);
  if (!Number.isFinite(t)) throw new RangeError('bad clock start');
  return {
    label: CLOCK_LABEL,
    nowMs() { const v = t; t += stepMs; return v; },
    now() { return new Date(this.nowMs()).toISOString(); },
    peekMs() { return t; },
    advance(ms) { if (!Number.isFinite(ms) || ms < 0) throw new RangeError('clock can only move forward'); t += ms; return t; },
    set(iso) { const v = Date.parse(iso); if (!Number.isFinite(v) || v < t) throw new RangeError('clock can only move forward'); t = v; },
  };
}

export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
