import { describe, it, expect } from 'vitest';
import { executeCycle, Opcode } from '../../src/index.js';
import { inst, DIR, IMM, IND_B, IND_A, setupCore } from '../helpers.js';

describe('MOV', () => {
  it('copies itself forward with MOV $0, $1 (Imp)', () => {
    const state = setupCore([inst(Opcode.MOV, DIR, 0, DIR, 1)]);
    executeCycle(state);

    // The instruction at addr 1 should now be a copy of MOV $0, $1
    expect(state.memory[1].opcode).toBe(Opcode.MOV);
    expect(state.memory[1].aValue).toBe(0);
    expect(state.memory[1].bValue).toBe(1);
    // PC should now be at 1
    expect(state.processes.get('test')).toEqual([1]);
  });

  it('copies instruction from source to destination with direct addressing', () => {
    const state = setupCore([
      inst(Opcode.MOV, DIR, 1, DIR, 3), // copy cell at +1 to cell at +3
      inst(Opcode.ADD, IMM, 5, DIR, 0), // source instruction
    ]);
    executeCycle(state);

    // Cell at addr 3 should be a copy of the ADD instruction
    expect(state.memory[3].opcode).toBe(Opcode.ADD);
    expect(state.memory[3].aMode).toBe(IMM);
    expect(state.memory[3].aValue).toBe(5);
  });

  it('copies immediate value to destination B-field', () => {
    const state = setupCore([
      inst(Opcode.MOV, IMM, 42, DIR, 2), // mov #42, $2
    ]);
    executeCycle(state);

    // Cell at addr 2 should have bValue=42, but opcode stays DAT
    expect(state.memory[2].opcode).toBe(Opcode.DAT);
    expect(state.memory[2].bValue).toBe(42);
  });

  it('handles B-indirect addressing', () => {
    const state = setupCore([
      inst(Opcode.MOV, DIR, 1, IND_B, 2),  // 0: MOV $1, @$2
      inst(Opcode.ADD, IMM, 7, DIR, 0),     // 1: source (ADD #7, $0)
      inst(Opcode.DAT, DIR, 0, DIR, 5),     // 2: pointer — bValue=5
    ], 0, 100);
    executeCycle(state);

    // B-indirect: addr 2, bValue=5, target = 2+5=7
    expect(state.memory[7].opcode).toBe(Opcode.ADD);
    expect(state.memory[7].aValue).toBe(7);
  });

  it('handles A-indirect addressing', () => {
    const state = setupCore([
      inst(Opcode.MOV, IND_A, 2, DIR, 5),   // 0: MOV *$2, $5
      inst(Opcode.DAT, DIR, 0, DIR, 0),      // 1: padding
      inst(Opcode.DAT, DIR, 3, DIR, 0),      // 2: pointer — aValue=3
      inst(Opcode.DAT, DIR, 0, DIR, 0),      // 3: padding
      inst(Opcode.DAT, DIR, 0, DIR, 0),      // 4: padding
      inst(Opcode.SUB, IMM, 1, DIR, 2),      // 5: target (will be overwritten)
    ], 0, 100);
    // A-indirect: addr 2, aValue=3, target = 2+3=5
    // Source = memory[5] (the SUB instruction)
    // But wait, destination is also addr 5. Let me fix the test.

    // Actually: A field is *$2. resolveA: ptr=0+2=2, memory[2].aValue=3, final=2+3=5
    // So source is addr 5. Destination is $5, which is 0+5=5.
    // This copies memory[5] to memory[5] — let me use a better example.

    const state2 = setupCore([
      inst(Opcode.MOV, IND_A, 1, DIR, 4),   // 0: MOV *$1, $4
      inst(Opcode.DAT, DIR, 2, DIR, 0),      // 1: pointer — aValue=2
      inst(Opcode.DAT, DIR, 0, DIR, 0),      // 2: padding
      inst(Opcode.NOP, DIR, 0, DIR, 0),      // 3: source (at 1+2=3)
    ], 0, 100);
    executeCycle(state2);

    // A-indirect on A-field: ptr=0+1=1, memory[1].aValue=2, source=1+2=3
    expect(state2.memory[4].opcode).toBe(Opcode.NOP);
  });

  it('wraps around circular memory', () => {
    const state = setupCore(
      [inst(Opcode.MOV, DIR, 0, DIR, 1)], // Imp
      99, // start at end of core
      100
    );
    executeCycle(state);

    // Should wrap: 99+1 = 0
    expect(state.memory[0].opcode).toBe(Opcode.MOV);
    expect(state.processes.get('test')).toEqual([0]);
  });

  it('updates ownership on write', () => {
    const state = setupCore([inst(Opcode.MOV, DIR, 0, DIR, 5)]);
    expect(state.ownership[5]).toBeNull();
    executeCycle(state);
    expect(state.ownership[5]).toBe('test');
  });
});
