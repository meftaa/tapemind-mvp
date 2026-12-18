// Loads the 73 role units from src/os/roles/NN-key/{manifest.json,index.js}. Each manifest must equal
// the catalog-derived manifest exactly (so docs, tests and code cannot drift), must grant no live or
// human capability, and the module must export run(input, ctx) and example().
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ROLES, manifestOf, dirOf } from './catalog.js';
import { canon } from './kernel/canon.js';
import { capabilityProblems } from './kernel/permissions.js';

export const ROLES_DIR = join(dirname(fileURLToPath(import.meta.url)), 'roles');

export function readManifest(role) {
  const f = join(ROLES_DIR, dirOf(role), 'manifest.json');
  if (!existsSync(f)) throw new Error(`missing manifest for role ${role.id} (${f})`);
  return JSON.parse(readFileSync(f, 'utf8'));
}

export function manifestProblems(role, manifest) {
  const out = [];
  if (canon(manifest) !== canon(manifestOf(role))) out.push(`manifest for role ${role.id} is out of sync with src/os/catalog.js (run: node scripts/gen-os-manifests.js)`);
  out.push(...capabilityProblems(manifest.permissions?.can));
  if (manifest.deploy?.liveEnabled !== false) out.push(`role ${role.id}: liveEnabled must be false`);
  return out;
}

export function findRole(ref) {
  const s = String(ref).trim();
  return ROLES.find((r) => r.key === s || String(r.id) === s.replace(/^0+(?=\d)/, '') || manifestOf(r).unitId === s) ?? null;
}

/** Load all (or `only` some) role units. Returns a registry with get(ref), size, list(). */
export async function loadRegistry({ only = null } = {}) {
  const want = only ? only.map((x) => { const r = findRole(x); if (!r) throw new Error(`unknown role '${x}'`); return r; }) : ROLES;
  const map = new Map();
  for (const role of want) {
    const manifest = readManifest(role);
    const problems = manifestProblems(role, manifest);
    if (problems.length) throw new Error(problems.join('; '));
    const mod = await import(pathToFileURL(join(ROLES_DIR, dirOf(role), manifest.deploy.entry)).href);
    if (typeof mod.run !== 'function' || typeof mod.example !== 'function') throw new Error(`role ${role.id} must export run() and example()`);
    map.set(role.key, { manifest: Object.freeze(manifest), module: mod });
  }
  return {
    get(ref) { const r = findRole(ref); return r ? map.get(r.key) ?? null : null; },
    get size() { return map.size; },
    list() { return [...map.values()].map((e) => e.manifest); },
  };
}

export function roleDirs() { return readdirSync(ROLES_DIR).filter((d) => /^\d\d-/.test(d)).sort(); }
