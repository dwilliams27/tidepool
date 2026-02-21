// Public API for @tidepool/vm

// Types
export {
  Opcode,
  AddressMode,
  type Instruction,
  type Warrior,
  type CoreState,
  type CycleEvent,
  type CycleResult,
  type BattleResult,
  OPCODE_NAMES,
  MODE_SYMBOLS,
} from './types.js';

// Core initialization and utilities
export {
  initializeCore,
  mod,
  makeDAT,
  copyInstruction,
  resolveAddress,
} from './core.js';

// Execution
export { executeCycle } from './execute.js';

// Battle runner
export { runBattle } from './battle.js';

// Serialization
export { serializeState, formatInstruction } from './serialize.js';

// Parser
export { parseWarrior, parseInstruction } from './parse.js';
