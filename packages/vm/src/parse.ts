import {
  type Instruction,
  type Warrior,
  Opcode,
  AddressMode,
} from './types.js';

const OPCODE_MAP: Record<string, Opcode> = {
  DAT: Opcode.DAT,
  MOV: Opcode.MOV,
  ADD: Opcode.ADD,
  SUB: Opcode.SUB,
  JMP: Opcode.JMP,
  JMZ: Opcode.JMZ,
  JMN: Opcode.JMN,
  DJN: Opcode.DJN,
  CMP: Opcode.CMP,
  SEQ: Opcode.SEQ,
  SNE: Opcode.SNE,
  SLT: Opcode.SLT,
  SPL: Opcode.SPL,
  NOP: Opcode.NOP,
};

const MODE_MAP: Record<string, AddressMode> = {
  '#': AddressMode.IMMEDIATE,
  '$': AddressMode.DIRECT,
  '@': AddressMode.B_INDIRECT,
  '*': AddressMode.A_INDIRECT,
};

// Parse a single field (mode + value) like "#4", "$-2", "@3"
// If no mode prefix, defaults to DIRECT ($)
function parseField(field: string): { mode: AddressMode; value: number } {
  field = field.trim();
  const modeChar = field[0];
  if (modeChar in MODE_MAP) {
    return {
      mode: MODE_MAP[modeChar],
      value: parseInt(field.slice(1), 10),
    };
  }
  // No mode prefix — default to DIRECT
  return {
    mode: AddressMode.DIRECT,
    value: parseInt(field, 10),
  };
}

// Parse a single instruction line like "MOV $0, $1" or "ADD #4, $3"
export function parseInstruction(line: string): Instruction {
  // Remove inline comments
  const commentIdx = line.indexOf(';');
  if (commentIdx !== -1) {
    line = line.slice(0, commentIdx);
  }
  line = line.trim();

  // Split into opcode and operands
  const parts = line.split(/\s+/);
  const opcodeStr = parts[0].toUpperCase();
  const opcode = OPCODE_MAP[opcodeStr];
  if (opcode === undefined) {
    throw new Error(`Unknown opcode: ${opcodeStr}`);
  }

  // Rejoin remaining parts and split on comma for operands
  const operandStr = parts.slice(1).join(' ');
  const operands = operandStr.split(',').map(s => s.trim()).filter(s => s.length > 0);

  let aMode = AddressMode.DIRECT;
  let aValue = 0;
  let bMode = AddressMode.DIRECT;
  let bValue = 0;

  if (operands.length >= 1) {
    const a = parseField(operands[0]);
    aMode = a.mode;
    aValue = a.value;
  }
  if (operands.length >= 2) {
    const b = parseField(operands[1]);
    bMode = b.mode;
    bValue = b.value;
  }

  return { opcode, aMode, aValue, bMode, bValue };
}

// Parse a full warrior source file into a Warrior object
export function parseWarrior(source: string): Warrior {
  const lines = source.split('\n');
  let name = 'Unknown';
  let id = '';
  let startOffset = 0;
  const instructions: Instruction[] = [];
  const metadata: Record<string, unknown> = {};

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Skip empty lines
    if (line === '') continue;

    // Metadata directives
    if (line.startsWith(';')) {
      const directive = line.slice(1).trim();
      if (directive.toLowerCase().startsWith('name ')) {
        name = directive.slice(5).trim();
      } else if (directive.toLowerCase().startsWith('author ')) {
        metadata.author = directive.slice(7).trim();
      } else if (directive.toLowerCase().startsWith('strategy ')) {
        metadata.strategy = directive.slice(9).trim();
      }
      // Skip other comments
      continue;
    }

    // Check for START directive (sets entry point)
    if (line.toUpperCase().startsWith('ORG ')) {
      startOffset = parseInt(line.slice(4).trim(), 10);
      continue;
    }

    // Parse instruction
    instructions.push(parseInstruction(line));
  }

  if (!id) {
    id = name.toLowerCase().replace(/\s+/g, '-');
  }

  return {
    id,
    name,
    instructions,
    startOffset,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  };
}
