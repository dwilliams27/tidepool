import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, setupCore } from '../helpers.js';

describe('NOP', () => {
  it('does nothing and advances PC by 1', () => {
    const state = setupCore([
      inst(Opcode.NOP, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    expect(state.processes.get('test')).toEqual([1]);
  });

  it('does not modify any memory', () => {
    const state = setupCore([
      inst(Opcode.NOP, DIR, 5, DIR, 10),
    ]);

    // Snapshot memory before
    const memBefore = state.memory.map(i => ({ ...i }));
    executeCycle(state);

    // Only thing that changed is ownership during init, memory should be same
    for (let i = 1; i < state.coreSize; i++) {
      expect(state.memory[i]).toEqual(memBefore[i]);
    }
  });
});
