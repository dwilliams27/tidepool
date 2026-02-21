import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseWarrior,
  parseInstruction,
  Opcode,
  AddressMode,
} from '../src/index.js';

describe('parseInstruction', () => {
  it('parses basic instruction with explicit modes', () => {
    const result = parseInstruction('MOV $0, $1');
    expect(result.opcode).toBe(Opcode.MOV);
    expect(result.aMode).toBe(AddressMode.DIRECT);
    expect(result.aValue).toBe(0);
    expect(result.bMode).toBe(AddressMode.DIRECT);
    expect(result.bValue).toBe(1);
  });

  it('parses immediate mode', () => {
    const result = parseInstruction('ADD #4, $3');
    expect(result.opcode).toBe(Opcode.ADD);
    expect(result.aMode).toBe(AddressMode.IMMEDIATE);
    expect(result.aValue).toBe(4);
    expect(result.bMode).toBe(AddressMode.DIRECT);
    expect(result.bValue).toBe(3);
  });

  it('parses indirect modes', () => {
    const result = parseInstruction('MOV @3, *5');
    expect(result.aMode).toBe(AddressMode.B_INDIRECT);
    expect(result.aValue).toBe(3);
    expect(result.bMode).toBe(AddressMode.A_INDIRECT);
    expect(result.bValue).toBe(5);
  });

  it('parses negative values', () => {
    const result = parseInstruction('JMP $-2, $0');
    expect(result.opcode).toBe(Opcode.JMP);
    expect(result.aValue).toBe(-2);
  });

  it('defaults to DIRECT when no mode prefix', () => {
    const result = parseInstruction('MOV 0, 1');
    expect(result.aMode).toBe(AddressMode.DIRECT);
    expect(result.bMode).toBe(AddressMode.DIRECT);
  });

  it('ignores inline comments', () => {
    const result = parseInstruction('MOV $0, $1 ; this is a comment');
    expect(result.opcode).toBe(Opcode.MOV);
    expect(result.aValue).toBe(0);
    expect(result.bValue).toBe(1);
  });

  it('is case-insensitive for opcodes', () => {
    const result = parseInstruction('mov $0, $1');
    expect(result.opcode).toBe(Opcode.MOV);
  });

  it('parses all opcodes', () => {
    const opcodes = ['DAT', 'MOV', 'ADD', 'SUB', 'JMP', 'JMZ', 'JMN', 'DJN', 'CMP', 'SEQ', 'SNE', 'SLT', 'SPL', 'NOP'];
    for (const op of opcodes) {
      const result = parseInstruction(`${op} $0, $0`);
      expect(result.opcode).toBeDefined();
    }
  });

  it('throws on unknown opcode', () => {
    expect(() => parseInstruction('XYZ $0, $0')).toThrow('Unknown opcode');
  });
});

describe('parseWarrior', () => {
  it('parses a simple warrior', () => {
    const warrior = parseWarrior(`
;name TestWarrior
MOV $0, $1
    `);

    expect(warrior.name).toBe('TestWarrior');
    expect(warrior.instructions).toHaveLength(1);
    expect(warrior.instructions[0].opcode).toBe(Opcode.MOV);
  });

  it('parses metadata directives', () => {
    const warrior = parseWarrior(`
;name MyWarrior
;author John Doe
;strategy Simple bomber
MOV $0, $1
    `);

    expect(warrior.name).toBe('MyWarrior');
    expect(warrior.metadata?.author).toBe('John Doe');
    expect(warrior.metadata?.strategy).toBe('Simple bomber');
  });

  it('parses ORG directive for entry point', () => {
    const warrior = parseWarrior(`
;name WithOrg
DAT #0, #0
MOV $0, $1
ORG 1
    `);

    expect(warrior.startOffset).toBe(1);
  });

  it('parses Imp warrior file', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../../warriors/imp.red'), 'utf-8');
    const warrior = parseWarrior(source);

    expect(warrior.name).toBe('Imp');
    expect(warrior.instructions).toHaveLength(1);
    expect(warrior.instructions[0].opcode).toBe(Opcode.MOV);
    expect(warrior.instructions[0].aMode).toBe(AddressMode.DIRECT);
    expect(warrior.instructions[0].aValue).toBe(0);
    expect(warrior.instructions[0].bMode).toBe(AddressMode.DIRECT);
    expect(warrior.instructions[0].bValue).toBe(1);
  });

  it('parses Dwarf warrior file', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../../warriors/dwarf.red'), 'utf-8');
    const warrior = parseWarrior(source);

    expect(warrior.name).toBe('Dwarf');
    expect(warrior.instructions).toHaveLength(4);
    expect(warrior.instructions[0].opcode).toBe(Opcode.ADD);
    expect(warrior.instructions[1].opcode).toBe(Opcode.MOV);
    expect(warrior.instructions[2].opcode).toBe(Opcode.JMP);
    expect(warrior.instructions[3].opcode).toBe(Opcode.DAT);
  });

  it('parses Mice warrior file', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../../warriors/mice.red'), 'utf-8');
    const warrior = parseWarrior(source);

    expect(warrior.name).toBe('Mice');
    expect(warrior.instructions.length).toBeGreaterThanOrEqual(7);
    expect(warrior.startOffset).toBe(1); // ORG 1
  });

  it('generates id from name', () => {
    const warrior = parseWarrior(`;name My Great Warrior\nNOP $0, $0`);
    expect(warrior.id).toBe('my-great-warrior');
  });

  it('handles empty lines and whitespace', () => {
    const warrior = parseWarrior(`
;name Spacey

MOV $0, $1

ADD #4, $3

    `);
    expect(warrior.instructions).toHaveLength(2);
  });
});
