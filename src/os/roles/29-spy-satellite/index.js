// Role 29 — Spy Satellite (P3, deterministic, disabled until condition). Tracks PUBLIC ecosystem events
// from fixtures with a rate limit. It does not track people.
import { report } from '../_shared.js';

export async function run(input, ctx) {
  if (input.person) return report(ctx, 'ecosystem-events', { refused: true, reason: 'Tracking individuals is out of scope.' });
  if (input.live) return report(ctx, 'ecosystem-events', { events: [], live: ctx.live('live.network', { kind: 'event stream' }) });
  const limit = Math.min(input.maxEvents ?? 5, 50);
  const ev = ctx.fixture('ecosystemEvents').events.filter((e) => e.public && (!input.kind || e.kind === input.kind));
  return report(ctx, 'ecosystem-events', { events: ev.slice(0, limit), dropped: Math.max(0, ev.length - limit), rateLimit: `${limit} events per call` });
}

export async function example() { return { kind: 'circuit-published' }; }
