import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('SNE', () => {
  it('skips when immediate A does NOT equal B-value', () => {
    const state = setupCore([
      inst(Opcode.SNE, IMM, 5, DIR, 1),   // SNE #5, $1
      inst(Opcode.DAT, DIR, 0, DIR, 3),   // bValue=3 → not equal → skip
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });

  it('does not skip when immediate A equals B-value', () => {
    const state = setupCore([
      inst(Opcode.SNE, IMM, 5, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // bValue=5 → equal → no skip
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // no skip
  });

  it('skips when two instructions differ (direct mode)', () => {
    const state = setupCore([
      inst(Opcode.SNE, DIR, 1, DIR, 2),
      inst(Opcode.ADD, IMM, 3, DIR, 7),
      inst(Opcode.SUB, IMM, 3, DIR, 7),   // different opcode
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });

  it('does not skip when two instructions are identical', () => {
    const state = setupCore([
      inst(Opcode.SNE, DIR, 1, DIR, 2),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // same
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // no skip
  });
});
