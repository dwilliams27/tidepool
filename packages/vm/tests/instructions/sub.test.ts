import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode, mod } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('SUB', () => {
  it('subtracts immediate value from destination B-field', () => {
    const state = setupCore([
      inst(Opcode.SUB, IMM, 3, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 10),
    ]);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(7); // 10 - 3
  });

  it('subtracts both fields when A-mode is non-immediate', () => {
    const state = setupCore([
      inst(Opcode.SUB, DIR, 1, DIR, 2),
      inst(Opcode.DAT, DIR, 2, DIR, 3),     // source
      inst(Opcode.DAT, DIR, 10, DIR, 20),   // dest
    ]);
    executeCycle(state);

    expect(state.memory[2].aValue).toBe(8);  // 10 - 2
    expect(state.memory[2].bValue).toBe(17); // 20 - 3
  });

  it('wraps negative results modularly', () => {
    const coreSize = 100;
    const state = setupCore([
      inst(Opcode.SUB, IMM, 5, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 3),
    ], 0, coreSize);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(mod(3 - 5, coreSize)); // -2 → 98
  });

  it('advances PC by 1', () => {
    const state = setupCore([
      inst(Opcode.SUB, IMM, 1, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 5),
    ]);
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([1]);
  });
});
