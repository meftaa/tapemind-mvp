import {randomUUID} from 'node:crypto';

const reserved = new Set(['admin', 'tapemind', 'tapeout', 'guardian', 'support', 'official']);
const cooldown = 30 * 24 * 60 * 60 * 1000;
const empty = {username: '', nextChangeAt: null};
const read = (store, key) => store.getWithMetadata(key, {type: 'json'});
const profileKey = id => 'profile/' + id;
const claimKey = name => 'username/' + name;
const publicProfile = ({username, nextChangeAt}) => ({username, nextChangeAt});

async function replace(store, key, row, value) {
  if (row && !row.etag) throw Error('Missing revision');
  const condition = row ? {onlyIfMatch: row.etag} : {onlyIfNew: true};
  return (await store.setJSON(key, value, condition)).modified;
}

// A single conditional name write decides ownership. Blobs has no conditional
// delete. Reuse a released entry by ETag, never by deleting a possibly newer claim.
async function reserve(store, id, pending) {
  const key = claimKey(pending.username);
  const claim = {owner: id, token: pending.token};
  if (await replace(store, key, null, claim)) return true;
  for (let retry = 0; retry < 4; retry++) {
    const row = await read(store, key);
    if (row && !row.data.released) {
      const {owner, token} = row.data;
      if (!owner || !token) throw Error('Invalid claim');
      if (owner === id && token === pending.token) return true;
      // A process can stop after changing the profile but before freeing the
      // old name. Reclaim only if that exact claim is no longer referenced.
      const profile = await store.get(profileKey(owner), {type: 'json'});
      if (profile?.token === token || profile?.pending?.token === token) return false;
    }
    if (await replace(store, key, row, claim)) return true;
  }
  throw Error('Concurrent reservation');
}

async function release(store, id, value) {
  if (!value?.token) return;
  const key = claimKey(value.username);
  const row = await read(store, key);
  if (row?.data.owner === id && row.data.token === value.token) {
    await replace(store, key, row, {released: true});
  }
}

// First serialize requests for a single account. The original name stays
// reserved until the new claim has succeeded. Any reader can finish an
// interrupted attempt, using its original token and conditional profile write.
async function settled(store, id) {
  const key = profileKey(id);
  for (let retry = 0; retry < 6; retry++) {
    const row = await read(store, key);
    if (!row) return null;
    const {pending, username, token, nextChangeAt} = row.data;
    const current = token ? {username, token, nextChangeAt} : empty;
    if (pending) {
      const won = await reserve(store, id, pending);
      if (await replace(store, key, row, won ? pending : current)) {
        await release(store, id, won ? current : pending);
      }
      continue;
    }
    // Rewrite legacy records in place. Only username metadata can survive.
    if (Object.keys(row.data).some(k => !Object.hasOwn(current, k)) ||
        username !== current.username || nextChangeAt !== current.nextChangeAt) {
      await replace(store, key, row, current);
      continue;
    }
    return row;
  }
  throw Error('Concurrent profile update');
}

export async function migrateProfile(store, id) {
  const row = await settled(store, id);
  return row ? publicProfile(row.data) : null;
}

export async function saveUsername(store, id, input, now = Date.now()) {
  const invalid = {status: 400, error: 'invalid'};
  if (typeof input?.username !== 'string' || Object.keys(input).length !== 1) return invalid;
  // Check ASCII before case folding so Unicode lookalikes cannot alias a name.
  if (input.username !== '' && !/^[a-zA-Z0-9_]{3,20}$/.test(input.username)) return invalid;
  const username = input.username.toLowerCase();
  if (reserved.has(username)) return {status: 400, error: 'reserved'};
  const row = await settled(store, id);
  const current = row?.data ?? empty;
  if (username === current.username) return {profile: publicProfile(current)};
  if (!username) return invalid;
  if (current.nextChangeAt > now) {
    return {status: 429, error: 'cooldown', nextChangeAt: current.nextChangeAt};
  }
  const pending = {username, token: randomUUID(), nextChangeAt: now + cooldown};
  if (!await replace(store, profileKey(id), row, {...current, pending})) {
    return {status: 409, error: 'conflict'};
  }
  const committed = await settled(store, id);
  if (committed?.data.token !== pending.token) return {status: 409, error: 'taken'};
  return {profile: publicProfile(committed.data)};
}

// Called after revoking the account's sessions, before removing its profile.
// Clearing the profile first also makes interrupted releases reclaimable.
export async function releaseUsernameOnDeletion(store, id) {
  const key = profileKey(id);
  for (let retry = 0; retry < 4; retry++) {
    const row = await read(store, key);
    if (!row) return;
    if (await replace(store, key, row, empty)) {
      await release(store, id, row.data);
      await release(store, id, row.data.pending);
      return;
    }
  }
  throw Error('Concurrent profile update');
}
