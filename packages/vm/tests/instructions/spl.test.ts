import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('SPL', () => {
  it('creates a new process at the target address', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 3, DIR, 0),   // 0: SPL $3
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 1: current continues here
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 2
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 3: fork target
    ]);
    executeCycle(state);

    // Queue should have: PC+1=1 (current), then fork target=3
    expect(state.processes.get('test')).toEqual([1, 3]);
  });

  it('emits a split event', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 5, DIR, 0),
    ]);
    const result = executeCycle(state);

    const splitEvents = result.events.filter(e => e.type === 'split');
    expect(splitEvents).toHaveLength(1);
    expect(splitEvents[0]).toMatchObject({ type: 'split', warriorId: 'test', newPc: 5 });
  });

  it('SPL $0 forks to current address', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 0, DIR, 0),   // SPL $0 → fork to addr 0
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ]);
    executeCycle(state);

    // Queue: PC+1=1, then fork target=0
    expect(state.processes.get('test')).toEqual([1, 0]);
  });

  it('respects max process limit', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 0, DIR, 0),
      inst(Opcode.JMP, DIR, -1, DIR, 0),
    ], 0, 100);
    // Set maxProcesses to 3 for testing
    state.maxProcesses = 3;

    // Cycle 1: SPL → queue = [1, 0]
    executeCycle(state);
    expect(state.processes.get('test')!.length).toBe(2);

    // Cycle 2: execute addr 1 (JMP $-1 → addr 0) → queue = [0, 0]
    executeCycle(state);
    expect(state.processes.get('test')!.length).toBe(2);

    // Cycle 3: execute addr 0 (SPL $0) → queue = [0, 0+1=1, fork=0] but max=3
    executeCycle(state);
    expect(state.processes.get('test')!.length).toBe(3);

    // Cycle 4: execute addr 0 (SPL $0) → would add 2 PCs but already at max
    executeCycle(state);
    // Queue had [0, 1, 0]. Dequeue 0, execute SPL.
    // Push PC+1=1. Queue=[1, 0, 1]. Length=3=max. No fork added.
    expect(state.processes.get('test')!.length).toBeLessThanOrEqual(3);
  });

  it('both processes can execute independently', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 2, DIR, 0),   // 0: fork to addr 2
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 1: process A continues
      inst(Opcode.NOP, DIR, 0, DIR, 0),   // 2: process B starts
    ]);

    // Cycle 1: SPL → queue = [1, 2]
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([1, 2]);

    // Cycle 2: execute addr 1 (NOP) → PC becomes 2, queue = [2, 2]
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([2, 2]);
  });
});
