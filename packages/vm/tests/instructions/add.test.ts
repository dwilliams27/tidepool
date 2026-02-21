import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode, mod } from '../../src/index.js';
import { inst, DIR, IMM, IND_B, setupCore } from '../helpers.js';

describe('ADD', () => {
  it('adds immediate value to destination B-field', () => {
    const state = setupCore([
      inst(Opcode.ADD, IMM, 4, DIR, 1), // ADD #4, $1
      inst(Opcode.DAT, DIR, 0, DIR, 10), // target with bValue=10
    ]);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(14);
    expect(state.memory[1].opcode).toBe(Opcode.DAT); // opcode unchanged
  });

  it('adds both fields when A-mode is non-immediate', () => {
    const state = setupCore([
      inst(Opcode.ADD, DIR, 1, DIR, 2),       // ADD $1, $2
      inst(Opcode.DAT, DIR, 3, DIR, 5),       // source: aValue=3, bValue=5
      inst(Opcode.DAT, DIR, 10, DIR, 20),     // dest: aValue=10, bValue=20
    ]);
    executeCycle(state);

    expect(state.memory[2].aValue).toBe(13); // 10 + 3
    expect(state.memory[2].bValue).toBe(25); // 20 + 5
  });

  it('wraps values modularly', () => {
    const coreSize = 100;
    const state = setupCore([
      inst(Opcode.ADD, IMM, 60, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 70),
    ], 0, coreSize);
    executeCycle(state);

    expect(state.memory[1].bValue).toBe(mod(70 + 60, coreSize)); // 130 % 100 = 30
  });

  it('works with B-indirect addressing on destination', () => {
    const state = setupCore([
      inst(Opcode.ADD, IMM, 5, IND_B, 1),  // ADD #5, @$1
      inst(Opcode.DAT, DIR, 0, DIR, 3),    // pointer: bValue=3, target = 1+3=4
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.DAT, DIR, 0, DIR, 0),
      inst(Opcode.DAT, DIR, 0, DIR, 7),    // target at addr 4, bValue=7
    ]);
    executeCycle(state);

    expect(state.memory[4].bValue).toBe(12); // 7 + 5
  });

  it('advances PC by 1', () => {
    const state = setupCore([
      inst(Opcode.ADD, IMM, 1, DIR, 1),
      inst(Opcode.DAT, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([1]);
  });
});
