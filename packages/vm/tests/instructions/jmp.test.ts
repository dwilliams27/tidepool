import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, IND_B, setupCore } from '../helpers.js';

describe('JMP', () => {
  it('jumps to direct address', () => {
    const state = setupCore([
      inst(Opcode.JMP, DIR, 3, DIR, 0),   // 0: JMP $3
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 1: death
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 2: death
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: target
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([3]);
  });

  it('jumps backward with negative offset', () => {
    const state = setupCore([
      inst(Opcode.JMP, DIR, -2, DIR, 0),  // addr 5: JMP $-2 → addr 3
    ], 5, 100);
    executeCycle(state);

    // Instruction at addr 5, aValue=-2 → normalized to 98. resolve: 5+98=103→3
    expect(state.processes.get('test')).toEqual([3]);
  });

  it('jumps via B-indirect addressing', () => {
    const state = setupCore([
      inst(Opcode.JMP, IND_B, 1, DIR, 0), // 0: JMP @$1
      inst(Opcode.DAT, DIR, 0, DIR, 4),   // 1: pointer, bValue=4
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 2
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 3
      inst(Opcode.DAT, DIR, 0, DIR, 0),   // 4
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 5: target (1+4=5)
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([5]);
  });

  it('wraps around core boundary', () => {
    const state = setupCore(
      [inst(Opcode.JMP, DIR, 3, DIR, 0)],
      98, // start near end of core
      100
    );
    executeCycle(state);

    // 98 + 3 = 101 → 1
    expect(state.processes.get('test')).toEqual([1]);
  });
});
