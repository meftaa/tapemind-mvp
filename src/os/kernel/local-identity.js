// Local console identity is the effective OS account enrolled for this state
// directory. No identity fields are read from the shell environment or a role.
import { userInfo } from 'node:os';
import { join, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lstatSync, mkdirSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { hashOf } from './canon.js';
import { HumanControlRequired } from './errors.js';

const project = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '../../..'));
const denied = () => { throw new HumanControlRequired('Local console requires a named operator enrolled under this OS login. See docs/GATE3_REVIEW.md.'); };

function account() {
  const { username, uid, homedir } = userInfo();
  if (!username || !homedir) denied();
  if (process.platform !== 'win32' && (uid !== process.geteuid() || uid !== process.getuid())) denied();
  return hashOf({ platform: process.platform, username, uid, homedir });
}

export function privatePath(path, directory = false) {
  const stat = lstatSync(path);
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1) denied();
  if (process.platform !== 'win32' && (stat.uid !== process.geteuid() || (stat.mode & 0o077) !== 0)) denied();
}

function enrollmentFile(stateDir) {
  if (!stateDir) denied();
  privatePath(stateDir, true);
  const dir = realpathSync(stateDir);
  const path = relative(project, dir);
  if (!isAbsolute(path) && path.split(/[\\/]/)[0] !== '..') denied();
  return join(dir, 'operator.json');
}

function record(file, name) {
  return { format: 'tapemind-os-enrollment/1', name, identity: account(), directory: hashOf(dirname(file)) };
}

export function enroll(stateDir, name) {
  if (!stateDir) denied();
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const file = enrollmentFile(stateDir);
  writeFileSync(file, JSON.stringify(record(file, name)) + '\n', { flag: 'wx', mode: 0o600 });
}

export function requireLocalIdentity(stateDir, name) {
  try {
    const file = enrollmentFile(stateDir);
    privatePath(file);
    const enrolled = JSON.parse(readFileSync(file, 'utf8'));
    const expected = record(file, name);
    if (hashOf(enrolled) === hashOf(expected)) return expected.identity;
  } catch { /* Missing, unreadable or malformed enrollment is never authority. */ }
  denied();
}
