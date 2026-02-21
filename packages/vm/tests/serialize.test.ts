import { describe, it, expect } from 'vitest';
import {
  initializeCore,
  serializeState,
  formatInstruction,
  executeCycle,
  Opcode,
  AddressMode,
} from '../src/index.js';
import { inst, DIR, IMM, setupCore } from './helpers.js';

describe('serializeState', () => {
  it('produces correct header format', () => {
    const state = setupCore([inst(Opcode.MOV, DIR, 0, DIR, 1)], 0, 8000);
    state.maxCycles = 80000;

    const output = serializeState(state);
    const lines = output.split('\n');

    expect(lines[0]).toBe('CORE size=8000 cycle=0 max_cycles=80000');
  });

  it('shows alive and dead warriors', () => {
    const state = initializeCore(100, [
      { warrior: { id: 'alpha', name: 'Alpha', instructions: [inst(Opcode.MOV, DIR, 0, DIR, 1)], startOffset: 0 }, startPosition: 0 },
      { warrior: { id: 'beta', name: 'Beta', instructions: [inst(Opcode.DAT, DIR, 0, DIR, 0)], startOffset: 0 }, startPosition: 50 },
    ], 1000);

    // Kill beta
    executeCycle(state);

    const output = serializeState(state);
    expect(output).toContain('WARRIORS alive=[Alpha] dead=[Beta]');
  });

  it('shows process queues', () => {
    const state = setupCore([
      inst(Opcode.SPL, DIR, 3, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
      inst(Opcode.NOP, DIR, 0, DIR, 0),
    ], 10, 100);

    executeCycle(state); // SPL creates two processes
    const output = serializeState(state);

    expect(output).toContain('PROCESSES Test=[11,13]');
  });

  it('shows only non-DAT memory cells', () => {
    const state = setupCore([
      inst(Opcode.MOV, DIR, 0, DIR, 1),
    ], 5, 100);

    const output = serializeState(state);
    const memoryLines = output.split('\n').filter(l => l.startsWith('  '));

    // Should only show the one MOV instruction, not the 99 DAT cells
    expect(memoryLines).toHaveLength(1);
    expect(memoryLines[0]).toContain('MOV');
    expect(memoryLines[0]).toContain('05:'); // address 5, zero-padded to 2 digits
  });

  it('shows DAT cells with non-zero values', () => {
    const state = setupCore([
      inst(Opcode.MOV, IMM, 42, DIR, 5),  // writes 42 to cell 5
    ], 0, 100);

    executeCycle(state);
    const output = serializeState(state);

    // Cell 5 should be shown (DAT with bValue=42)
    expect(output).toContain('DAT');
    expect(output).toContain('42');
  });

  it('annotates cells with owner warrior name', () => {
    const state = setupCore([
      inst(Opcode.MOV, DIR, 0, DIR, 1),
    ], 0, 100);

    const output = serializeState(state);
    expect(output).toContain('; [Test]');
  });

  it('displays negative-equivalent values as signed', () => {
    const state = setupCore([
      inst(Opcode.JMP, DIR, -2, DIR, 0), // stored as 98 in core of size 100
    ], 0, 100);

    const output = serializeState(state);
    expect(output).toContain('$-2');
  });

  it('updates after execution', () => {
    const state = setupCore([inst(Opcode.MOV, DIR, 0, DIR, 1)], 0, 100);

    const before = serializeState(state);
    expect(before).toContain('cycle=0');

    executeCycle(state);
    const after = serializeState(state);
    expect(after).toContain('cycle=1');
  });
});

describe('formatInstruction', () => {
  it('formats DAT correctly', () => {
    const result = formatInstruction(
      { opcode: Opcode.DAT, aMode: AddressMode.IMMEDIATE, aValue: 0, bMode: AddressMode.IMMEDIATE, bValue: 0 },
      8000
    );
    expect(result).toBe('DAT #0, #0');
  });

  it('formats MOV with direct addressing', () => {
    const result = formatInstruction(
      { opcode: Opcode.MOV, aMode: AddressMode.DIRECT, aValue: 0, bMode: AddressMode.DIRECT, bValue: 1 },
      8000
    );
    expect(result).toBe('MOV $0, $1');
  });

  it('formats indirect addressing modes', () => {
    const result = formatInstruction(
      { opcode: Opcode.MOV, aMode: AddressMode.A_INDIRECT, aValue: 3, bMode: AddressMode.B_INDIRECT, bValue: 5 },
      8000
    );
    expect(result).toBe('MOV *3, @5');
  });
});
