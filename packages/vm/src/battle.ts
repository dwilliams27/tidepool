import { type CoreState, type BattleResult, type CycleEvent } from './types.js';
import { executeCycle } from './execute.js';

// Run a complete battle to conclusion
export function runBattle(state: CoreState): BattleResult {
  const allEvents: CycleEvent[] = [];

  while (state.cycle < state.maxCycles && state.livingWarriors.length > 1) {
    const result = executeCycle(state);
    allEvents.push(...result.events);
  }

  // Determine winner
  let winner: string | null = null;
  if (state.livingWarriors.length === 1) {
    winner = state.livingWarriors[0];
  }
  // If 0 warriors alive, or >1 alive at max cycles, it's a draw

  return {
    winner,
    survivors: [...state.livingWarriors],
    totalCycles: state.cycle,
    events: allEvents,
    finalState: state,
  };
}
