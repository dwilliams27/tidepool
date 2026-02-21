import {
  type Instruction,
  type CoreState,
  type CycleResult,
  type CycleEvent,
  Opcode,
  AddressMode,
} from './types.js';
import { mod, resolveAddress, copyInstruction } from './core.js';

// Execute one cycle: each living warrior executes one instruction from its next process
export function executeCycle(state: CoreState): CycleResult {
  const events: CycleEvent[] = [];
  const { memory, coreSize, processes, maxProcesses } = state;

  // Process each living warrior in order
  const deadThisCycle: string[] = [];

  for (const warriorId of state.livingWarriors) {
    const queue = processes.get(warriorId)!;
    if (queue.length === 0) {
      deadThisCycle.push(warriorId);
      continue;
    }

    // Dequeue next process
    const pc = queue.shift()!;
    const inst = memory[pc];

    // Record execution
    events.push({ type: 'execute', warriorId, pc, instruction: copyInstruction(inst) });

    // Resolve addresses
    const aAddr = resolveAddress(pc, inst.aMode, inst.aValue, memory, coreSize);
    const bAddr = resolveAddress(pc, inst.bMode, inst.bValue, memory, coreSize);

    switch (inst.opcode) {
      case Opcode.DAT: {
        // Process dies — don't re-enqueue
        events.push({ type: 'death', warriorId, pc });
        break;
      }

      case Opcode.MOV: {
        if (inst.aMode === AddressMode.IMMEDIATE) {
          // Copy A-value to destination's B-field
          memory[bAddr] = copyInstruction(memory[bAddr]);
          memory[bAddr].bValue = mod(inst.aValue, coreSize);
        } else {
          // Copy entire instruction from source to destination
          memory[bAddr] = copyInstruction(memory[aAddr]);
        }
        state.ownership[bAddr] = warriorId;
        events.push({ type: 'write', warriorId, address: bAddr, value: copyInstruction(memory[bAddr]) });
        queue.push(mod(pc + 1, coreSize));
        break;
      }

      case Opcode.ADD: {
        if (inst.aMode === AddressMode.IMMEDIATE) {
          // Add A-value to destination's B-field
          memory[bAddr] = copyInstruction(memory[bAddr]);
          memory[bAddr].bValue = mod(memory[bAddr].bValue + inst.aValue, coreSize);
        } else {
          // Add both fields
          memory[bAddr] = copyInstruction(memory[bAddr]);
          memory[bAddr].aValue = mod(memory[bAddr].aValue + memory[aAddr].aValue, coreSize);
          memory[bAddr].bValue = mod(memory[bAddr].bValue + memory[aAddr].bValue, coreSize);
        }
        state.ownership[bAddr] = warriorId;
        events.push({ type: 'write', warriorId, address: bAddr, value: copyInstruction(memory[bAddr]) });
        queue.push(mod(pc + 1, coreSize));
        break;
      }

      case Opcode.SUB: {
        if (inst.aMode === AddressMode.IMMEDIATE) {
          memory[bAddr] = copyInstruction(memory[bAddr]);
          memory[bAddr].bValue = mod(memory[bAddr].bValue - inst.aValue, coreSize);
        } else {
          memory[bAddr] = copyInstruction(memory[bAddr]);
          memory[bAddr].aValue = mod(memory[bAddr].aValue - memory[aAddr].aValue, coreSize);
          memory[bAddr].bValue = mod(memory[bAddr].bValue - memory[aAddr].bValue, coreSize);
        }
        state.ownership[bAddr] = warriorId;
        events.push({ type: 'write', warriorId, address: bAddr, value: copyInstruction(memory[bAddr]) });
        queue.push(mod(pc + 1, coreSize));
        break;
      }

      case Opcode.JMP: {
        queue.push(aAddr);
        break;
      }

      case Opcode.JMZ: {
        // Jump to A if B-value is zero
        const testVal = memory[bAddr].bValue;
        if (testVal === 0) {
          queue.push(aAddr);
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.JMN: {
        // Jump to A if B-value is not zero
        const testVal = memory[bAddr].bValue;
        if (testVal !== 0) {
          queue.push(aAddr);
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.DJN: {
        // Decrement B-value, jump to A if result is not zero
        memory[bAddr] = copyInstruction(memory[bAddr]);
        memory[bAddr].bValue = mod(memory[bAddr].bValue - 1, coreSize);
        state.ownership[bAddr] = warriorId;
        events.push({ type: 'write', warriorId, address: bAddr, value: copyInstruction(memory[bAddr]) });
        if (memory[bAddr].bValue !== 0) {
          queue.push(aAddr);
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.CMP:
      case Opcode.SEQ: {
        // Skip next instruction if equal
        let equal: boolean;
        if (inst.aMode === AddressMode.IMMEDIATE) {
          equal = inst.aValue === memory[bAddr].bValue;
        } else {
          const a = memory[aAddr];
          const b = memory[bAddr];
          equal =
            a.opcode === b.opcode &&
            a.aMode === b.aMode &&
            a.aValue === b.aValue &&
            a.bMode === b.bMode &&
            a.bValue === b.bValue;
        }
        if (equal) {
          queue.push(mod(pc + 2, coreSize)); // skip
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.SNE: {
        // Skip next instruction if NOT equal
        let equal: boolean;
        if (inst.aMode === AddressMode.IMMEDIATE) {
          equal = inst.aValue === memory[bAddr].bValue;
        } else {
          const a = memory[aAddr];
          const b = memory[bAddr];
          equal =
            a.opcode === b.opcode &&
            a.aMode === b.aMode &&
            a.aValue === b.aValue &&
            a.bMode === b.bMode &&
            a.bValue === b.bValue;
        }
        if (!equal) {
          queue.push(mod(pc + 2, coreSize)); // skip
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.SLT: {
        // Skip if A-value < B-value
        const aVal = inst.aMode === AddressMode.IMMEDIATE ? inst.aValue : memory[aAddr].bValue;
        const bVal = memory[bAddr].bValue;
        if (aVal < bVal) {
          queue.push(mod(pc + 2, coreSize)); // skip
        } else {
          queue.push(mod(pc + 1, coreSize));
        }
        break;
      }

      case Opcode.SPL: {
        // Fork: current process continues at PC+1, new process at A-address
        // Current process (PC+1) goes first in queue, then the split target
        queue.push(mod(pc + 1, coreSize));
        if (queue.length < maxProcesses) {
          queue.push(aAddr);
          events.push({ type: 'split', warriorId, newPc: aAddr });
        }
        break;
      }

      case Opcode.NOP: {
        queue.push(mod(pc + 1, coreSize));
        break;
      }
    }

    // Check if warrior died (queue empty after execution)
    if (queue.length === 0) {
      deadThisCycle.push(warriorId);
    }
  }

  // Remove dead warriors
  for (const id of deadThisCycle) {
    state.livingWarriors = state.livingWarriors.filter(w => w !== id);
  }

  state.cycle++;

  return {
    cycle: state.cycle,
    events,
    state,
  };
}
