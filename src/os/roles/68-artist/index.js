// Role 68 — Artist (P3, LLM-assisted -> deterministic SVG template, human control). Generates a simple
// labelled chart image. It is marked as a generated illustration and implies no official status.
import { propose } from '../_shared.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function run(input, ctx) {
  const bars = (input.bars ?? []).slice(0, 12).map((b) => ({ label: String(b.label).slice(0, 20), value: Math.max(0, Number(b.value) || 0) }));
  const max = Math.max(1, ...bars.map((b) => b.value));
  const rows = bars.map((b, i) => `<text x="4" y="${30 + i * 22}" font-size="12">${esc(b.label)}</text><rect x="120" y="${19 + i * 22}" width="${Math.round(240 * b.value / max)}" height="14"/><text x="${126 + Math.round(240 * b.value / max)}" y="${30 + i * 22}" font-size="12">${b.value}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="${44 + bars.length * 22}"><text x="4" y="14" font-size="13">${esc(input.title ?? 'Chart')}</text>${rows}<text x="4" y="${40 + bars.length * 22}" font-size="10">Generated illustration — not an official mark</text></svg>`;
  return propose(ctx, 'visual', { svg, label: 'Generated illustration — not an official mark' }, { requires: ['human-review'] });
}

export async function example() { return { title: 'NAND count', bars: [{ label: 'borrow-ripple', value: 24 }, { label: 'mux-chain', value: 30 }] }; }
