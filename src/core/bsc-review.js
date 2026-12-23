import { runWatchChecks } from './watcher.js';
import { canonicalJson } from './hex.js';
const same = (a, b) => canonicalJson(a) === canonicalJson(b);
import { createSession } from './session.js';
import { getNetwork, LIVE_EXAMPLES } from './networks.js';
import { normalizeSpec } from './spec.js';
import { verifyCircuit } from './verify.js';
import { buildReport } from './report.js';
import { toQuantity, hexToBytes, sha256Hex } from './hex.js';

const network = getNetwork('bsc');
const endpoints = Object.freeze([
  network.defaultRpc,
  'https://bsc-rpc.publicnode.com',
]);
const { processor, circuitId } = LIVE_EXAMPLES.find(
  (c) => c.network === 'bsc' && c.circuitId === 3151,
);
const specRef = 'examples/specs/popcount8.json';
const { spec, warnings } = normalizeSpec({
  format: 'tapemind-spec/1',
  name: 'POPCOUNT8',
  description: 'Counts the 1 bits among 8 inputs; 4-bit result, LSB first.',
  kind: 'combinational',
  definition: {
    type: 'builtin',
    id: 'POPCOUNT8',
  },
  inputSemantics: {
    in0: 'input bit 0',
    count0: 'least significant output bit',
  },
  assumptions: [],
});

function checkBlock(block, number) {
  if (
    block.number !== number ||
    !/^0x[0-9a-f]{64}$/.test(block.hash) ||
    !Number.isSafeInteger(block.timestamp)
  )
    throw Error('Invalid block header');
  const age = Math.floor(Date.now() / 1000) - block.timestamp;
  if (age < -5 || age > network.staleAfterSeconds)
    throw Error('Block outside freshness window');
  return block;
}
async function anchor(sessions) {
  const heads = await Promise.all(
    sessions.map(async ({ adapter }) => {
      if ((await adapter.chainId()) !== 56)
        throw Error('Expected BSC chain 56');
      const n = await adapter.blockNumber();
      if (!Number.isSafeInteger(n) || n <= 10) throw Error('Invalid height');
      return n;
    }),
  );
  const number = Math.min(...heads) - 10;
  const blocks = await Promise.all(
    sessions.map(async ({ adapter }) =>
      checkBlock(await adapter.block(number), number),
    ),
  );
  if (!same(...blocks)) throw Error('Endpoints disagree about block');
  return { heads, block: blocks[0] };
}

export async function reviewBsc({ signal } = {}) {
  const out = {
    format: 'tapemind-bsc-review/1',
    status: 'INCONCLUSIVE',
    startedAt: new Date().toISOString(),
    endpoints,
    block: null,
    reports: [],
    runtime: [],
    watch: null,
    errors: [],
  };
  try {
    const sessions = endpoints.map((rpcUrl) =>
      createSession({ network: 'bsc', rpcUrl, signal, timeoutMs: 15000 }),
    );
    const { heads, block } = await anchor(sessions);
    Object.assign(out, { heads, block });
    const reads = await Promise.allSettled(
      sessions.map(async ({ adapter, rpc }, i) => {
        const pinned = {
          ...adapter,
          blockNumber: async () => block.number,
          block: async (n) => {
            if (n !== block.number) throw Error('Unexpected height');
            return block;
          },
        };
        const result = await verifyCircuit({
          adapter: pinned,
          network: { ...network, rpcSource: endpoints[i] },
          processor,
          circuitId,
          spec,
          specWarnings: warnings,
        });
        const report = await buildReport(result, { specRef });
        out.reports[i] = report;
        if (report.result.status !== 'VERIFIED_AGAINST_SPEC')
          throw Error(report.result.reason);
        const addresses = {
          processor,
          factory: network.factory,
          factoryImplementation: report.implementation.factoryImplementation,
          beacon: network.circuitBeacon,
          circuitImplementation: report.implementation.circuitImplementation,
        };
        const tag = toQuantity(block.number);
        const codes = await rpc.batch(
          Object.values(addresses).map((a) => ['eth_getCode', [a, tag]]),
        );
        const runtime = {};
        for (const [j, key] of Object.keys(addresses).entries()) {
          if (!codes[j].ok || !/^0x([0-9a-f]{2})+$/i.test(codes[j].result))
            throw Error('Missing runtime for ' + key);
          const bytes = hexToBytes(codes[j].result);
          runtime[key] = {
            address: addresses[key],
            bytes: bytes.length,
            sha256: await sha256Hex(bytes),
          };
        }
        out.runtime[i] = runtime;
        if (
          !same(
            checkBlock(await adapter.block(block.number), block.number),
            block,
          )
        )
          throw Error('Changed block after verification');
      }),
    );
    reads.forEach((r, i) => {
      if (r.status === 'rejected')
        out.errors.push(endpoints[i] + ': ' + r.reason.message);
    });
    if (!out.errors.length) {
      const observed = out.reports.map((r) => [
        r.subject,
        r.spec.sha256,
        r.netlist,
        r.circuit,
        r.implementation,
        r.method,
        r.mismatchCount,
      ]);
      out.status =
        same(...observed) && same(...out.runtime) ? 'MATCH' : 'DISAGREEMENT';
      if (out.status === 'MATCH') {
        const report = out.reports[0];
        const baseline = {
          ...report.implementation,
          circuitInfo: report.circuit,
          netlistSha256: report.netlist.sha256,
        };
        const adapter = sessions[0].adapter;
        let follow;
        out.watch = await runWatchChecks({
          adapter: {
            ...adapter,
            block: async (n) => {
              follow = checkBlock(await adapter.block(n), n);
              return follow;
            },
          },
          network,
          target: { processor, circuitId },
          baseline,
          previous: { blockNumber: block.number },
        });
        if (!follow || follow.number <= block.number)
          throw Error('No forward watcher block');
        const after = await Promise.all(
          sessions.map(async (s) =>
            checkBlock(await s.adapter.block(follow.number), follow.number),
          ),
        );
        if (!after.every((b) => same(follow, b)))
          throw Error('Watcher block changed or endpoints disagree');
        out.watchBlock = follow;
        checkBlock(block, block.number);
      }
    }
  } catch (e) {
    out.status = 'INCONCLUSIVE';
    out.errors.push(e.message);
  }
  out.finishedAt = new Date().toISOString();
  return out;
}
