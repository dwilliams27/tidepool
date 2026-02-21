import {
  type Instruction,
  type Warrior,
  type CoreState,
  Opcode,
  AddressMode,
} from './types.js';

// Proper modular arithmetic that handles negative numbers
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function makeDAT(a: number = 0, b: number = 0): Instruction {
  return {
    opcode: Opcode.DAT,
    aMode: AddressMode.DIRECT,
    aValue: a,
    bMode: AddressMode.DIRECT,
    bValue: b,
  };
}

export function copyInstruction(inst: Instruction): Instruction {
  return {
    opcode: inst.opcode,
    aMode: inst.aMode,
    aValue: inst.aValue,
    bMode: inst.bMode,
    bValue: inst.bValue,
  };
}

// Normalize an instruction's values to [0, coreSize)
function normalizeInstruction(inst: Instruction, coreSize: number): Instruction {
  return {
    opcode: inst.opcode,
    aMode: inst.aMode,
    aValue: mod(inst.aValue, coreSize),
    bMode: inst.bMode,
    bValue: mod(inst.bValue, coreSize),
  };
}

// Resolve an addressing mode to a memory address
export function resolveAddress(
  pc: number,
  mode: AddressMode,
  value: number,
  memory: Instruction[],
  coreSize: number
): number {
  switch (mode) {
    case AddressMode.IMMEDIATE:
      return pc;
    case AddressMode.DIRECT:
      return mod(pc + value, coreSize);
    case AddressMode.B_INDIRECT: {
      const ptr = mod(pc + value, coreSize);
      return mod(ptr + memory[ptr].bValue, coreSize);
    }
    case AddressMode.A_INDIRECT: {
      const ptr = mod(pc + value, coreSize);
      return mod(ptr + memory[ptr].aValue, coreSize);
    }
  }
}

const DEFAULT_CORE_SIZE = 8000;
const DEFAULT_MAX_CYCLES = 80000;
const DEFAULT_MAX_PROCESSES = 64;

export function initializeCore(
  coreSize: number = DEFAULT_CORE_SIZE,
  warriors: Array<{ warrior: Warrior; startPosition: number }>,
  maxCycles: number = DEFAULT_MAX_CYCLES,
  maxProcesses: number = DEFAULT_MAX_PROCESSES
): CoreState {
  // Initialize memory with DAT 0, 0
  const memory: Instruction[] = new Array(coreSize);
  for (let i = 0; i < coreSize; i++) {
    memory[i] = makeDAT();
  }

  const ownership: (string | null)[] = new Array(coreSize).fill(null);
  const processes = new Map<string, number[]>();
  const warriorMap = new Map<string, Warrior>();
  const livingWarriors: string[] = [];

  for (const { warrior, startPosition } of warriors) {
    // Place warrior instructions in memory (normalized to coreSize)
    for (let i = 0; i < warrior.instructions.length; i++) {
      const addr = mod(startPosition + i, coreSize);
      memory[addr] = normalizeInstruction(warrior.instructions[i], coreSize);
      ownership[addr] = warrior.id;
    }

    // Initialize process queue with entry point
    const entryPc = mod(startPosition + warrior.startOffset, coreSize);
    processes.set(warrior.id, [entryPc]);
    warriorMap.set(warrior.id, warrior);
    livingWarriors.push(warrior.id);
  }

  return {
    memory,
    coreSize,
    processes,
    cycle: 0,
    maxCycles,
    maxProcesses,
    livingWarriors,
    ownership,
    warriors: warriorMap,
  };
}
