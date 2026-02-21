import {
  type CoreState,
  type Instruction,
  Opcode,
  OPCODE_NAMES,
  MODE_SYMBOLS,
} from './types.js';

// Convert a modular value to signed display form
// Values > coreSize/2 are shown as negative (e.g., 7999 -> -1 when coreSize=8000)
function toSigned(value: number, coreSize: number): number {
  if (value > coreSize / 2) {
    return value - coreSize;
  }
  return value;
}

// Format a single instruction as text
export function formatInstruction(inst: Instruction, coreSize: number): string {
  const opcode = OPCODE_NAMES[inst.opcode];
  const aMode = MODE_SYMBOLS[inst.aMode];
  const bMode = MODE_SYMBOLS[inst.bMode];
  const aVal = toSigned(inst.aValue, coreSize);
  const bVal = toSigned(inst.bValue, coreSize);
  return `${opcode} ${aMode}${aVal}, ${bMode}${bVal}`;
}

// Check if an instruction is the default DAT 0, 0
function isDefaultDAT(inst: Instruction): boolean {
  return inst.opcode === Opcode.DAT && inst.aValue === 0 && inst.bValue === 0;
}

// Serialize full core state to the text format described in FOUNDATION.md
export function serializeState(state: CoreState): string {
  const lines: string[] = [];
  const { coreSize, cycle, maxCycles, livingWarriors, processes, memory, ownership, warriors } = state;

  // Header
  lines.push(`CORE size=${coreSize} cycle=${cycle} max_cycles=${maxCycles}`);

  // Warriors status
  const allWarriorIds = Array.from(warriors.keys());
  const alive = livingWarriors;
  const dead = allWarriorIds.filter(id => !livingWarriors.includes(id));
  const aliveNames = alive.map(id => warriors.get(id)?.name ?? id);
  const deadNames = dead.map(id => warriors.get(id)?.name ?? id);
  lines.push(`WARRIORS alive=[${aliveNames.join(',')}]${dead.length > 0 ? ` dead=[${deadNames.join(',')}]` : ''}`);

  // Process queues
  const processEntries: string[] = [];
  for (const id of alive) {
    const name = warriors.get(id)?.name ?? id;
    const pcs = processes.get(id) ?? [];
    processEntries.push(`${name}=[${pcs.join(',')}]`);
  }
  lines.push(`PROCESSES ${processEntries.join(' ')}`);

  // Memory — only non-DAT cells (or DAT with non-zero values)
  lines.push('MEMORY (non-DAT cells only):');
  const addrWidth = String(coreSize - 1).length;
  for (let addr = 0; addr < coreSize; addr++) {
    const inst = memory[addr];
    if (isDefaultDAT(inst)) continue;

    const addrStr = String(addr).padStart(addrWidth, '0');
    const instStr = formatInstruction(inst, coreSize);
    const owner = ownership[addr];
    const ownerName = owner ? (warriors.get(owner)?.name ?? owner) : '?';
    lines.push(`  ${addrStr}: ${instStr.padEnd(20)}; [${ownerName}]`);
  }

  return lines.join('\n');
}
