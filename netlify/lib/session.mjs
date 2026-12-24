// Tokens never enter JS storage or URLs. The store holds only SHA-256 lookup keys.
import { createHash, randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const production = new Set(['https://tapemind.xyz', 'https://www.tapemind.xyz', 'https://tapemind-demo.netlify.app']);
export function isLoopback(url) {
  return url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
}
export function trustedOrigin(url) {
  return production.has(url.origin) || isLoopback(url);
}

export const authStore = () => getStore({ name: 'tm-auth-v1', consistency: 'strong' });
export const accountStore = () => getStore({ name: 'tm-account-v1', consistency: 'strong' });
export const digest = value => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('hex');

function cookieName(req, name) {
  return (new URL(req.url).protocol === 'https:' ? '__Host-' : 'local-') + 'tm-' + name;
}
export function cookie(req, name, value, maxAge) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return cookieName(req, name) + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + secure;
}
export function readCookie(req, name) {
  const prefix = cookieName(req, name) + '=';
  const matches = (req.headers.get('cookie') || '').split(';').map(v => v.trim()).filter(v => v.startsWith(prefix));
  const value = matches[0]?.slice(prefix.length);
  return matches.length === 1 && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

const identityKey = id => 'identity/' + id;
const readIdentity = (store, id) => store.getWithMetadata(identityKey(id), { type: 'json' });
function writeIdentity(store, id, data, previous) {
  if (previous && !previous.etag) throw Error('missing etag');
  return store.setJSON(identityKey(id), data, previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true });
}

function publicUser(root, provider) {
  const { id, email, address, googleName = '' } = root;
  return { id, provider, ...(email && { email, googleName }), ...(address && { address }) };
}

// An identity is either a primary account (whose stable ID owns the data) or
// a claim on its alternate sign-in slot. A claim by itself never grants access.
// The primary record's conditional update is the commit point. If a write was
// interrupted, the next request can settle the same authenticated claim.
async function settle(store, claim) {
  const { owner, identity } = claim;
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await readIdentity(store, owner);
    const root = row?.data;
    if (root?.id !== owner || identity.provider === root.provider) throw Error('invalid owner');
    if (root.linkedId) return root.linkedId === identity.id ? root : null;
    const detail = identity.provider === 'wallet' ? { address: identity.address } : { email: identity.email, googleName: identity.googleName };
    const linked = { ...root, ...detail, linkedId: identity.id };
    if ((await writeIdentity(store, owner, linked, row)).modified) return linked;
  }
  throw Error('concurrent update');
}

// A failed claim can be replaced only when its owner has permanently accepted
// a different identity. Neither an existing account nor its data is reassigned.
export async function resolveIdentity(store, identity, owner, accounts) {
  const { id, provider } = identity;
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await readIdentity(store, id);
    let root = row?.data;
    if (root?.owner) root = await settle(store, root);
    if (root) {
      if (owner && owner.id !== root.id) return null;
      // Google owns these attributes. Refresh the primary record even on a linked login.
      if (provider === 'google' && (root.email !== identity.email || root.googleName !== identity.googleName)) {
        const current = await readIdentity(store, root.id);
        if (current?.data.id !== root.id) throw Error('missing owner');
        root = { ...current.data, email: identity.email, googleName: identity.googleName };
        if (!(await writeIdentity(store, root.id, root, current)).modified) continue;
      }
      return publicUser(root, owner?.provider ?? provider);
    }
    if (!owner) {
      if ((await writeIdentity(store, id, identity, row)).modified) return identity;
      continue;
    }
    // Legacy releases keyed workspace/profile data directly by the provider ID.
    // Refuse to strand either record, even when no identity index exists yet.
    const data = accounts();
    const existing = await Promise.all(['workspace/', 'profile/'].map(prefix =>
      data.get(prefix + id, { type: 'json' })));
    if (existing.some(value => value != null)) return null;
    const claim = { owner: owner.id, identity };
    if (!(await writeIdentity(store, id, claim, row)).modified) continue;
    const linked = await settle(store, claim);
    return linked && publicUser(linked, owner.provider);
  }
  throw Error('concurrent update');
}

export async function getUser(req, store, fresh = false) {
  const url = new URL(req.url);
  const key = readCookie(req, 'session');
  if (!trustedOrigin(url) || !key) return null;
  store ||= authStore();
  const session = await store.get('session/' + digest(key), { type: 'json' });
  if (session?.origin !== url.origin || !(session.expires > Date.now())) return null;
  if (fresh && !(session.issuedAt >= Date.now() - 15 * 60000)) return null;
  const { id, provider } = session.user;
  const row = await readIdentity(store, id);
  // Pre-index sessions must sign in again. Without an owned identity record
  // a concurrent link could strand a new write under the old provider ID.
  return row?.data.id === id ? publicUser(row.data, provider) : null;
}

export async function revoke(req, store) {
  const key = readCookie(req, 'session');
  if (key) await store.delete('session/' + digest(key));
}

export async function issue(req, store, user) {
  await revoke(req, store);
  const value = token();
  const maxAge = 7 * 86400;
  await store.setJSON('session/' + digest(value), {
    user: { id: user.id, provider: user.provider }, issuedAt: Date.now(), origin: new URL(req.url).origin, expires: Date.now() + maxAge * 1000
  });
  return cookie(req, 'session', value, maxAge);
}
