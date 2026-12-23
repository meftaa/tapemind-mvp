// Read-only examples for the loopback server. These are never public listings.
import { createHash } from 'node:crypto';

const designs = new Map();
const items = [];
for (const [task, inputs, gates] of [
  ['invert', 1, [[2, 2]]],
  ['and', 2, [[2, 3], [4, 4]]],
  ['or', 2, [[2, 2], [3, 3], [4, 5]]],
  ['xor', 2, [[2, 3], [2, 4], [3, 4], [5, 6]]],
]) {
  const design = { inputs, gates };
  const levels = Array(inputs + 2).fill(0);
  for (const [a,b] of gates) levels.push(1 + Math.max(levels[a], levels[b]));
  const id = createHash('sha256').update(JSON.stringify(design)).digest('hex');
  designs.set(id, design);
  items.push({ kind: 'design', id, inputs, count: gates.length, depth: levels.at(-1), task });
}
items.push({ kind: 'mission', task: 'xor', limit: 4 }, { kind: 'mission', task: 'and', limit: 2 });

export function sampleBoard(id) {
  if (id === null) return { localOnly: true, items };
  if (designs.has(id)) return { localOnly: true, id, design: designs.get(id) };
  return null;
}
