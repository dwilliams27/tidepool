import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('CMP / SEQ', () => {
  it('skips next instruction when immediate A equals B-value', () => {
    const state = setupCore([
      inst(Opcode.CMP, IMM, 5, DIR, 1),   // 0: CMP #5, $1
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // 1: bValue=5 → equal → skip
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 2: skipped
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: lands here
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // PC+2 (skip)
  });

  it('does not skip when immediate A differs from B-value', () => {
    const state = setupCore([
      inst(Opcode.CMP, IMM, 5, DIR, 1),   // CMP #5, $1
      inst(Opcode.DAT, DIR, 0, DIR, 9),   // bValue=9 → not equal
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // PC+1 (no skip)
  });

  it('skips when two instructions are identical (direct mode)', () => {
    const state = setupCore([
      inst(Opcode.CMP, DIR, 1, DIR, 2),              // 0: CMP $1, $2
      inst(Opcode.ADD, IMM, 3, DIR, 7),               // 1: instruction A
      inst(Opcode.ADD, IMM, 3, DIR, 7),               // 2: instruction B (same)
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });

  it('does not skip when two instructions differ', () => {
    const state = setupCore([
      inst(Opcode.CMP, DIR, 1, DIR, 2),
      inst(Opcode.ADD, IMM, 3, DIR, 7),
      inst(Opcode.SUB, IMM, 3, DIR, 7),   // different opcode
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]); // no skip
  });

  it('SEQ behaves identically to CMP', () => {
    const state = setupCore([
      inst(Opcode.SEQ, IMM, 0, DIR, 1),   // SEQ #0, $1
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // bValue=0 → equal → skip
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]); // skip
  });
});
