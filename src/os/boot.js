// Boots one sandbox: simulated clock, evidence log, human console, registry and runtime.
// There is no live mode to boot.
import { createClock } from './kernel/clock.js';
import { createEvidenceLog } from './kernel/evidence.js';
import { createHumanConsole, createDemoConsole } from './kernel/human.js';
import { createRuntime } from './kernel/runtime.js';
import { loadRegistry } from './registry.js';

export function bootSandbox(options = {}) { return boot(options, createHumanConsole); }
export function bootDemoSandbox(options = {}) { return boot(options, createDemoConsole); }

async function boot({ only = null, stateDir = null, evidenceFile = null, clockStart, stepMs = 0, limits }, makeConsole) {
  const clock = createClock({ start: clockStart, stepMs });
  const evidence = createEvidenceLog({ clock, file: evidenceFile });
  const human = makeConsole({ clock, evidence, stateDir });
  const registry = await loadRegistry({ only });
  const runtime = createRuntime({ registry, clock, evidence, humanConsole: human, limits });
  return { clock, evidence, human, registry, runtime };
}
