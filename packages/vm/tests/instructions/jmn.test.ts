import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('JMN', () => {
  it('jumps when B-value is non-zero', () => {
    const state = setupCore([
      inst(Opcode.JMN, DIR, 3, DIR, 1),   // 0: JMN $3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 5),   // 1: bValue=5 → jump
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: target
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([3]);
  });

  it('does not jump when B-value is zero', () => {
    const state = setupCore([
      inst(Opcode.JMN, DIR, 3, DIR, 1),   // 0: JMN $3, $1
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 1: bValue=0 → no jump
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]);
  });

  it('tests immediate B-value', () => {
    const state = setupCore([
      inst(Opcode.JMN, DIR, 2, IMM, 3),   // JMN $2, #3 — bValue=3, jump
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([2]);
  });
});
