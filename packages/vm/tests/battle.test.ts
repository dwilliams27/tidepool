import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  initializeCore,
  runBattle,
  executeCycle,
  parseWarrior,
  Opcode,
} from '../src/index.js';
import { inst, DIR, IMM, setupBattle } from './helpers.js';

function loadWarrior(name: string) {
  const path = resolve(import.meta.dirname, '../../../warriors', `${name}.red`);
  return parseWarrior(readFileSync(path, 'utf-8'));
}

describe('Battle', () => {
  it('ends when only one warrior survives', () => {
    // Warrior 1: Imp (moves forward)
    // Warrior 2: single DAT (immediately dies)
    const state = setupBattle(
      [inst(Opcode.MOV, DIR, 0, DIR, 1)], // Imp
      [inst(Opcode.DAT, DIR, 0, DIR, 0)], // instant death
    );

    const result = runBattle(state);

    expect(result.winner).toBe('w1');
    expect(result.survivors).toEqual(['w1']);
    expect(result.totalCycles).toBe(1); // w2 dies on cycle 1
  });

  it('ends in a draw when max cycles reached', () => {
    // Two Imps — they can run forever without killing each other
    const state = setupBattle(
      [inst(Opcode.MOV, DIR, 0, DIR, 1)],
      [inst(Opcode.MOV, DIR, 0, DIR, 1)],
      0, 50, 100
    );
    state.maxCycles = 50;

    const result = runBattle(state);

    expect(result.winner).toBeNull();
    expect(result.survivors).toEqual(['w1', 'w2']);
    expect(result.totalCycles).toBe(50);
  });

  it('Dwarf eventually kills a stationary warrior', () => {
    // Dwarf drops DAT bombs every 4 cells
    // Target is a NOP loop that sits still
    const dwarf = loadWarrior('dwarf');
    const target = { id: 'target', name: 'Target', instructions: [inst(Opcode.JMP, DIR, 0, DIR, 0)], startOffset: 0 };

    const state = initializeCore(100, [
      { warrior: dwarf, startPosition: 0 },
      { warrior: target, startPosition: 47 },
    ], 10000);

    const result = runBattle(state);

    expect(result.winner).toBe(dwarf.id);
    expect(result.survivors).toEqual([dwarf.id]);
  });

  it('Imp vs Imp is a draw', () => {
    const imp = loadWarrior('imp');
    const imp2 = { ...loadWarrior('imp'), id: 'imp2', name: 'Imp2' };

    const state = initializeCore(8000, [
      { warrior: imp, startPosition: 0 },
      { warrior: imp2, startPosition: 4000 },
    ], 80000);

    const result = runBattle(state);

    expect(result.winner).toBeNull();
    expect(result.survivors).toContain(imp.id);
    expect(result.survivors).toContain('imp2');
  });

  it('tracks cycle count correctly', () => {
    const state = setupBattle(
      [inst(Opcode.MOV, DIR, 0, DIR, 1)],
      [inst(Opcode.DAT, DIR, 0, DIR, 0)],
    );
    state.maxCycles = 1000;

    expect(state.cycle).toBe(0);
    executeCycle(state);
    expect(state.cycle).toBe(1);
    executeCycle(state);
    expect(state.cycle).toBe(2);
  });

  it('handles warrior death mid-battle correctly', () => {
    const state = setupBattle(
      [inst(Opcode.MOV, DIR, 0, DIR, 1)], // Imp at 0
      [inst(Opcode.DAT, DIR, 0, DIR, 0)], // dead on arrival at 50
    );

    expect(state.livingWarriors).toEqual(['w1', 'w2']);
    executeCycle(state);
    expect(state.livingWarriors).toEqual(['w1']); // w2 died
  });

  it('runs Dwarf warrior and verifies bombing pattern', () => {
    const dwarf = loadWarrior('dwarf');
    const state = initializeCore(100, [
      { warrior: dwarf, startPosition: 0 },
    ], 100);

    // Run several cycles — Dwarf should bomb at intervals of 4
    // Dwarf: ADD #4, $3 / MOV $2, @$2 / JMP $-2, $0 / DAT #0, #0
    // Cycle 1: ADD #4, $3 → DAT at addr 3 gets bValue += 4 → bValue=4
    executeCycle(state);
    expect(state.memory[3].bValue).toBe(4);

    // Cycle 2: MOV $2, @$2 → copies DAT from addr 3 to addr 3+4=7
    executeCycle(state);
    expect(state.memory[7].opcode).toBe(Opcode.DAT);

    // Cycle 3: JMP $-2 → back to addr 0
    executeCycle(state);
    expect(state.processes.get(dwarf.id)).toEqual([0]);

    // Cycle 4: ADD #4, $3 → DAT bValue goes from 4 to 8
    executeCycle(state);
    expect(state.memory[3].bValue).toBe(8);

    // Cycle 5: MOV $2, @$2 → copies DAT to addr 3+8=11
    executeCycle(state);
    expect(state.memory[11].opcode).toBe(Opcode.DAT);
  });

  it('loads and runs Mice warrior without crashing', () => {
    const mice = loadWarrior('mice');
    const state = initializeCore(8000, [
      { warrior: mice, startPosition: 1000 },
    ], 1000);

    // Just make sure it runs for many cycles without error
    for (let i = 0; i < 100; i++) {
      executeCycle(state);
    }
    expect(state.livingWarriors).toContain(mice.id);
    // Mice should have spawned multiple processes
    expect(state.processes.get(mice.id)!.length).toBeGreaterThan(1);
  });
});
