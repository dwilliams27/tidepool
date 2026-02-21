import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('JMZ', () => {
  it('jumps when B-value is zero', () => {
    const state = setupCore([
      inst(Opcode.JMZ, DIR, 3, DIR, 1),   // 0: JMZ $3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 1: bValue=0 → jump
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 2: skipped
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: target
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([3]);
  });

  it('does not jump when B-value is non-zero', () => {
    const state = setupCore([
      inst(Opcode.JMZ, DIR, 3, DIR, 1),   // 0: JMZ $3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // 1: bValue=5 → no jump
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 2: next instruction
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]);
  });

  it('tests immediate B-value (current instruction bValue)', () => {
    const state = setupCore([
      inst(Opcode.JMZ, DIR, 3, IMM, 0),   // 0: JMZ $3, #0 — bValue=0, jump
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: target
    ]);
    executeCycle(state);

    // IMMEDIATE bMode → resolves to PC (addr 0), memory[0].bValue = 0 → jump
    expect(state.processes.get('test')).toEqual([3]);
  });

  it('does not jump with non-zero immediate B-value', () => {
    const state = setupCore([
      inst(Opcode.JMZ, DIR, 3, IMM, 7),   // bValue=7 → no jump
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]);
  });
});
