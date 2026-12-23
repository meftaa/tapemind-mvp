import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleOsApi } from '../src/os/web-api.js';

test('release counters agree across sandbox API, UI, README badge, quick start and roadmap', async () => {
  const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const { body } = await handleOsApi('/api/os/overview');
  const { testsTotal: n, testsPassing: p, baselineTests } = body.counts;
  assert.equal(baselineTests, 997);
  assert.ok(Number.isInteger(n) && n > baselineTests);
  const result = p + ' / ' + n;
  assert.equal(body.verificationRuns[0].result, result + ' passed');
  assert.ok(read('src/web/index.html').includes('id="statTests">' + result + '<'));
  const readme = read('README.md');
  assert.ok(readme.includes('tests-' + p + '%2F' + n + '%20passing'));
  assert.ok(readme.includes('# ' + n + ' tests, no network needed'));
  assert.ok(read('docs/ROADMAP.md').includes(result + ' tests passing'));
  assert.equal(body.liveActions, 'DISABLED');
  const byGate = Object.fromEntries(body.gates.map(g => [g.gate, g]));
  assert.equal(byGate['Gate 0-1'].status, 'LIVE_READ_ONLY');
  assert.equal(byGate['Gate 3'].status, 'PUBLIC_REVIEW');
  assert.match(byGate['Gate 3'].detail, /acceptance and external enforcement remain pending/);
  assert.equal(byGate['Gate 4'].status, 'SHADOW_READ_ONLY');
  assert.match(byGate['Gate 4'].detail, /No external execution/);
});
