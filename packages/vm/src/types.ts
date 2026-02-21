// --- Core War VM Type Definitions ---

export enum Opcode {
  DAT = 0,
  MOV = 1,
  ADD = 2,
  SUB = 3,
  JMP = 4,
  JMZ = 5,
  JMN = 6,
  DJN = 7,
  CMP = 8,
  SEQ = 9,  // alias for CMP
  SNE = 10,
  SLT = 11,
  SPL = 12,
  NOP = 13,
}

export enum AddressMode {
  IMMEDIATE = 0,  // #
  DIRECT = 1,     // $
  B_INDIRECT = 2, // @
  A_INDIRECT = 3, // *
}

export interface Instruction {
  opcode: Opcode;
  aMode: AddressMode;
  aValue: number;
  bMode: AddressMode;
  bValue: number;
}

export interface Warrior {
  id: string;
  name: string;
  instructions: Instruction[];
  startOffset: number; // which instruction is the entry point (default 0)
  lineageId?: string;
  generation?: number;
  metadata?: Record<string, unknown>;
}

export type CycleEvent =
  | { type: 'execute'; warriorId: string; pc: number; instruction: Instruction }
  | { type: 'write'; warriorId: string; address: number; value: Instruction }
  | { type: 'split'; warriorId: string; newPc: number }
  | { type: 'death'; warriorId: string; pc: number };

export interface CycleResult {
  cycle: number;
  events: CycleEvent[];
  state: CoreState;
}

export interface BattleResult {
  winner: string | null; // null = draw (max cycles reached)
  survivors: string[];
  totalCycles: number;
  events: CycleEvent[];
  finalState: CoreState;
}

export interface CoreState {
  memory: Instruction[];
  coreSize: number;
  processes: Map<string, number[]>; // warriorId -> process queue (program counters)
  cycle: number;
  maxCycles: number;
  maxProcesses: number;
  livingWarriors: string[];
  ownership: (string | null)[]; // tracks which warrior last wrote to each cell
  warriors: Map<string, Warrior>; // warrior metadata by ID
}

// Opcode name lookup for serialization
export const OPCODE_NAMES: Record<Opcode, string> = {
  [Opcode.DAT]: 'DAT',
  [Opcode.MOV]: 'MOV',
  [Opcode.ADD]: 'ADD',
  [Opcode.SUB]: 'SUB',
  [Opcode.JMP]: 'JMP',
  [Opcode.JMZ]: 'JMZ',
  [Opcode.JMN]: 'JMN',
  [Opcode.DJN]: 'DJN',
  [Opcode.CMP]: 'CMP',
  [Opcode.SEQ]: 'SEQ',
  [Opcode.SNE]: 'SNE',
  [Opcode.SLT]: 'SLT',
  [Opcode.SPL]: 'SPL',
  [Opcode.NOP]: 'NOP',
};

// Addressing mode symbols for serialization
export const MODE_SYMBOLS: Record<AddressMode, string> = {
  [AddressMode.IMMEDIATE]: '#',
  [AddressMode.DIRECT]: '$',
  [AddressMode.B_INDIRECT]: '@',
  [AddressMode.A_INDIRECT]: '*',
};
