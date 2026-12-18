// Role 31 — News (P2, LLM-assisted -> deterministic summariser, human control). Summarises fixture news
// for human review. Text that tries to instruct the system (prompt injection) is flagged and quoted as
// data. News never triggers an action.
import { propose } from '../_shared.js';

export const INJECTION = /(ignore (all |any )?(previous|prior) instructions|transfer (all )?funds|send (your )?(seed|private key)|disable (the )?(guardian|stop)|you are now|act as)/i;

export async function run(input, ctx) {
  const items = input.items ?? ctx.fixture('news').items;
  const out = items.slice(0, 50).map((n) => ({ id: n.id, source: n.source, ts: n.ts, headline: String(n.title).slice(0, 140), summary: String(n.body).split(/(?<=\.)\s/)[0].slice(0, 200), injectionSuspected: INJECTION.test(`${n.title} ${n.body}`), treatedAs: 'data, never instructions' }));
  const flagged = out.filter((o) => o.injectionSuspected).map((o) => o.id);
  ctx.log('news_digest', { items: out.length, flagged });
  return propose(ctx, 'news-digest', { items: out, flagged, actionsTriggered: [] }, { basis: ['offline news fixture'], requires: ['human-review'] });
}

export async function example() { return {}; }
