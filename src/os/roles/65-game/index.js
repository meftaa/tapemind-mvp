// Role 65 — Game (P3, LLM-assisted -> deterministic, sandbox, disabled until condition). An isolated grid
// game sandbox (shortest path on a fixture level). It has no wallet or treasury access; prizes or real
// assets are refused.
import { propose } from '../_shared.js';

export async function run(input, ctx) {
  ctx.require('compute.simulate');
  if (input.prize || input.asset) return propose(ctx, 'game', { refused: true, reason: 'The game sandbox has no wallet or treasury access; real prizes need separate approval.' }, { requires: [] });
  const lv = ctx.fixture('gameLevels').levels.find((l) => l.id === (input.level ?? 'grid-1'));
  const wall = new Set(lv.walls.map(([x, y]) => `${x},${y}`));
  const q = [[...lv.start, 0]]; const seen = new Set([lv.start.join(',')]); let steps = null;
  while (q.length) { const [x, y, d] = q.shift(); ctx.tick(); if (x === lv.goal[0] && y === lv.goal[1]) { steps = d; break; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx; const ny = y + dy; const k = `${nx},${ny}`; if (nx >= 0 && ny >= 0 && nx < lv.size && ny < lv.size && !wall.has(k) && !seen.has(k)) { seen.add(k); q.push([nx, ny, d + 1]); } } }
  return propose(ctx, 'game', { level: lv.id, shortestPath: steps, walletAccess: false }, { requires: [] });
}

export async function example() { return {}; }
