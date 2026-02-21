import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('SLT', () => {
  it('skips when immediate A-value < B-value at destination', () => {
    const state = setupCore([
      inst(Opcode.SLT, IMM, 3, DIR, 1),   // SLT #3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 10),   // bValue=10 → 3 < 10 → skip
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });

  it('does not skip when A-value >= B-value', () => {
    const state = setupCore([
      inst(Opcode.SLT, IMM, 10, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 3),   // 10 < 3 → false
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // no skip
  });

  it('does not skip when values are equal', () => {
    const state = setupCore([
      inst(Opcode.SLT, IMM, 5, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // 5 < 5 → false
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // no skip
  });

  it('compares B-values when A-mode is direct', () => {
    const state = setupCore([
      inst(Opcode.SLT, DIR, 1, DIR, 2),    // SLT $1, $2
      inst(Opcode.DAT, DIR, 0, DIR, 2),    // source bValue=2
      inst(Opcode.DAT, DIR, 0, DIR, 8),    // dest bValue=8 → 2 < 8 → skip
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });
});
