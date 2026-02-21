import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode, mod } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('DJN', () => {
  it('decrements and jumps when result is non-zero', () => {
    const state = setupCore([
      inst(Opcode.DJN, DIR, 2, DIR, 1),   // 0: DJN $2, $1
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // 1: bValue=5 → 4 after decrement
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 2: jump target
    ]);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(4); // decremented
    expect(state.processes.get('test')).toEqual([2]); // jumped
  });

  it('decrements and does NOT jump when result is zero', () => {
    const state = setupCore([
      inst(Opcode.DJN, DIR, 3, DIR, 1),   // 0: DJN $3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 1),   // 1: bValue=1 → 0 after decrement
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 2: next (no jump)
    ]);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(0);
    expect(state.processes.get('test')).toEqual([1]); // no jump, PC+1
  });

  it('wraps on underflow (0 → coreSize-1)', () => {
    const coreSize = 100;
    const state = setupCore([
      inst(Opcode.DJN, DIR, 2, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // bValue=0 → coreSize-1 after decrement
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ], 0, coreSize);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(coreSize - 1); // wrapped
    expect(state.processes.get('test')).toEqual([2]); // non-zero → jumped
  });

  it('decrements with immediate B-mode (self-modifying)', () => {
    const coreSize = 100;
    const state = setupCore([
      inst(Opcode.DJN, DIR, 0, IMM, 3),   // DJN $0, #3 — decrements own bValue
    ], 0, coreSize);
    executeCycle(state);

    // IMMEDIATE B → resolves to PC=0, decrements memory[0].bValue from 3 to 2
    expect(state.memory[0].bValue).toBe(2);
    expect(state.processes.get('test')).toEqual([0]); // non-zero → jump to $0 (addr 0)
  });
});
