// Example specs shipped with TapeMind. The same objects are written to examples/specs/*.json.
// Specs are declarations by the user; TapeMind checks circuits against them, it does not judge them.

export const EXAMPLE_SPECS = Object.freeze({
  nand2: {
    format: 'tapemind-spec/1', name: 'NAND2', description: 'Two-input NAND gate.', kind: 'combinational',
    definition: { type: 'builtin', id: 'NAND2' },
    inputSemantics: { a: 'input bit 0 (TAP-02 LSB-first packing)', b: 'input bit 1' },
    assumptions: ['The circuit has exactly 2 inputs and 1 output.'],
  },
  and2: {
    format: 'tapemind-spec/1', name: 'AND2', description: 'Two-input AND gate.', kind: 'combinational',
    definition: { type: 'builtin', id: 'AND2' }, assumptions: [],
  },
  xor2: {
    format: 'tapemind-spec/1', name: 'XOR2', description: 'Two-input XOR written as an expression.', kind: 'combinational',
    inputs: ['a', 'b'], outputs: ['y'],
    definition: { type: 'expr', outputs: { y: '(a and not b) or (not a and b)' } }, assumptions: [],
  },
  popcount8: {
    format: 'tapemind-spec/1', name: 'POPCOUNT8', description: 'Counts the 1 bits among 8 inputs; 4-bit result, LSB first.', kind: 'combinational',
    definition: { type: 'builtin', id: 'POPCOUNT8' },
    inputSemantics: { in0: 'input bit 0', count0: 'least significant output bit' }, assumptions: [],
  },
  'spend-cap': {
    format: 'tapemind-spec/1', name: 'Spending cap (4-bit)', description: 'Allow a payment only when amount <= cap. Both are unsigned 4-bit values, LSB first.', kind: 'combinational',
    inputs: ['amount0', 'amount1', 'amount2', 'amount3', 'cap0', 'cap1', 'cap2', 'cap3'], outputs: ['allow'],
    definition: { type: 'compare', left: { lsb: 0, width: 4 }, op: '<=', right: { lsb: 4, width: 4 } },
    inputSemantics: { amount0: 'requested amount, least significant bit (inputs 0-3)', cap0: 'cap, least significant bit (inputs 4-7)', allow: '1 = payment allowed' },
    assumptions: ['Amount and cap are in the same units.', 'Whoever feeds these inputs (an agent, an oracle, a relay) reports them truthfully; this spec says nothing about that.', 'Amounts above 15 units must be rejected before reaching this circuit.'],
  },
  'allow-deny': {
    format: 'tapemind-spec/1', name: 'Allow/deny policy', description: 'Allow when the recipient is allowlisted, the amount is within the cap and the kill switch is off. A denylisted recipient is always denied.', kind: 'combinational',
    inputs: ['allowlisted', 'denylisted', 'within_cap', 'kill_switch'], outputs: ['allow'],
    definition: { type: 'expr', outputs: { allow: 'allowlisted and not denylisted and within_cap and not kill_switch' } },
    inputSemantics: { allowlisted: 'recipient is on the allowlist', denylisted: 'recipient is on the denylist', within_cap: 'amount is within the spending cap', kill_switch: '1 = a human has paused all payments' },
    assumptions: ['The flags are computed correctly by whatever feeds this circuit. The circuit cannot check that.'],
  },
  parity12: {
    format: 'tapemind-spec/1', name: 'PARITY12', description: 'XOR of 12 inputs. Above the default exhaustive limit, used to show UNSUPPORTED and sampled checks.', kind: 'combinational',
    inputs: ['i0', 'i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7', 'i8', 'i9', 'i10', 'i11'], outputs: ['parity'],
    definition: { type: 'expr', outputs: { parity: 'i0 ^ i1 ^ i2 ^ i3 ^ i4 ^ i5 ^ i6 ^ i7 ^ i8 ^ i9 ^ i10 ^ i11' } }, assumptions: [],
  },
  not: {
    format: 'tapemind-spec/1', name: 'NOT', description: 'Inverter (used with the stateful mock to show UNSUPPORTED).', kind: 'combinational',
    definition: { type: 'builtin', id: 'NOT' }, assumptions: [],
  },
});

/** Resolve a spec reference: a builtin name (e.g. "NAND2") or an example key (e.g. "spend-cap"). */
export function exampleSpec(ref) {
  const k = String(ref);
  if (EXAMPLE_SPECS[k]) return EXAMPLE_SPECS[k];
  if (EXAMPLE_SPECS[k.toLowerCase()]) return EXAMPLE_SPECS[k.toLowerCase()];
  return { format: 'tapemind-spec/1', name: k.toUpperCase(), kind: 'combinational', definition: { type: 'builtin', id: k.toUpperCase() }, assumptions: [] };
}
