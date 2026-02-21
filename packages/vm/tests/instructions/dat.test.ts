import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, setupCore } from '../helpers.js';

describe('DAT', () => {
  it('kills the process that executes it', () => {
    const state = setupCore([inst(Opcode.DAT, DIR, 0, DIR, 0)]);
    const result = executeCycle(state);

    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'death', warriorId: 'test' })
    );
    expect(state.livingWarriors).not.toContain('test');
  });

  it('kills process with non-zero values too', () => {
    const state = setupCore([inst(Opcode.DAT, IMM, 5, IMM, 10)]);
    executeCycle(state);
    expect(state.livingWarriors).toHaveLength(0);
  });

  it('kills only one process from a multi-process warrior', () => {
    // SPL to create 2 processes, then one hits DAT
    const state = setupCore([
      inst(Opcode.SPL, DIR, 2, DIR, 0),  // 0: fork to addr 2
      inst(Opcode.JMP, DIR, -1, DIR, 0), // 1: loop (PC+1 from SPL)
      inst(Opcode.DAT, DIR, 0, DIR, 0),  // 2: death (split target)
    ]);

    // Cycle 1: Execute SPL at 0 — enqueues PC+1=1 and fork target=2
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([1, 2]);

    // Cycle 2: Execute at PC=1 (JMP $-1 → addr 0) — enqueues 0
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([2, 0]);

    // Cycle 3: Execute at PC=2 (DAT) — process dies, queue=[0]
    executeCycle(state);
    expect(state.processes.get('test')).toEqual([0]);
    expect(state.livingWarriors).toContain('test'); // still alive with 1 process
  });
});
