import {
  initializeCore,
  type CoreState,
  type Instruction,
  type Warrior,
  Opcode,
  AddressMode,
} from '../src/index.js';

// Shorthand to create an instruction
export function inst(
  opcode: Opcode,
  aMode: AddressMode = AddressMode.DIRECT,
  aValue: number = 0,
  bMode: AddressMode = AddressMode.DIRECT,
  bValue: number = 0
): Instruction {
  return { opcode, aMode, aValue, bMode, bValue };
}

// Shorthand address mode constants
export const IMM = AddressMode.IMMEDIATE;
export const DIR = AddressMode.DIRECT;
export const IND_B = AddressMode.B_INDIRECT;
export const IND_A = AddressMode.A_INDIRECT;

// Create a core with a single warrior for testing
export function setupCore(
  instructions: Instruction[],
  startPosition: number = 0,
  coreSize: number = 100
): CoreState {
  const warrior: Warrior = {
    id: 'test',
    name: 'Test',
    instructions,
    startOffset: 0,
  };
  return initializeCore(coreSize, [{ warrior, startPosition }], 10000);
}

// Create a core with two warriors for battle tests
export function setupBattle(
  warrior1Instructions: Instruction[],
  warrior2Instructions: Instruction[],
  pos1: number = 0,
  pos2: number = 50,
  coreSize: number = 100
): CoreState {
  const w1: Warrior = { id: 'w1', name: 'Warrior1', instructions: warrior1Instructions, startOffset: 0 };
  const w2: Warrior = { id: 'w2', name: 'Warrior2', instructions: warrior2Instructions, startOffset: 0 };
  return initializeCore(coreSize, [
    { warrior: w1, startPosition: pos1 },
    { warrior: w2, startPosition: pos2 },
  ], 10000);
}
