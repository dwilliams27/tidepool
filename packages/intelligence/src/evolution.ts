import {
  initializeCore,
  runBattle,
  serializeState,
  parseWarrior,
  type Warrior,
  type BattleResult,
} from '@tidepool/vm';
import type {
  EvolutionRequest,
  EvolutionResult,
  BattleOutcome,
  OpponentInfo,
  LLMCallRecord,
  LLMClient,
  PromptStrategy,
  LLMClientConfig,
} from './types.js';
import { EvolvePromptStrategy } from './prompts/evolve.js';
import { parseWarriorResponse } from './response-parser.js';
import { CostTracker } from './cost-tracker.js';

/** Run a battle between two warriors and return the outcome from warrior1's perspective. */
export function runBattleOutcome(
  warrior: Warrior,
  opponent: Warrior,
  coreSize: number = 8000,
  maxCycles: number = 80000,
): { outcome: BattleOutcome; result: BattleResult } {
  const state = initializeCore(coreSize, [
    { warrior, startPosition: 0 },
    { warrior: opponent, startPosition: Math.floor(coreSize / 2) },
  ], maxCycles);

  const result = runBattle(state);

  let outcomeResult: 'win' | 'loss' | 'draw';
  if (result.winner === warrior.id) {
    outcomeResult = 'win';
  } else if (result.winner === null) {
    outcomeResult = 'draw';
  } else {
    outcomeResult = 'loss';
  }

  const survivingProcesses = result.finalState.processes.get(warrior.id)?.length ?? 0;

  return {
    outcome: {
      result: outcomeResult,
      finalStateText: serializeState(result.finalState),
      totalCycles: result.totalCycles,
      survivingProcesses,
    },
    result,
  };
}

/** Evolve a warrior using an LLM. */
export async function evolveWarrior(request: EvolutionRequest): Promise<EvolutionResult> {
  const strategy: PromptStrategy = request.promptStrategy ?? new EvolvePromptStrategy();

  const messages = strategy.buildMessages({
    warriorSource: request.warriorSource,
    generation: request.generation,
    battleResults: request.battleResults,
    opponents: request.opponents,
  });

  const start = performance.now();
  const llmResponse = await request.client.chat(messages, request.llmConfig);
  const durationMs = Math.round(performance.now() - start);

  const cost: LLMCallRecord = {
    client: request.client.name,
    model: llmResponse.model,
    usage: llmResponse.usage,
    estimatedCostUsd: 0, // filled in by cost tracker externally
    purpose: 'evolve',
    durationMs,
    timestamp: Date.now(),
  };

  const parsed = parseWarriorResponse(llmResponse.content);

  if (!parsed.success || !parsed.warrior) {
    return {
      success: false,
      warrior: null,
      rawSource: llmResponse.content,
      cleanSource: parsed.cleanSource,
      error: parsed.error,
      cost,
      llmResponse,
    };
  }

  // Stamp lineage on the new warrior
  const newWarrior: Warrior = {
    ...parsed.warrior,
    lineageId: request.warrior.lineageId ?? request.warrior.id,
    generation: request.generation + 1,
    metadata: {
      ...parsed.warrior.metadata,
      parentId: request.warrior.id,
      parentName: request.warrior.name,
      evolvedBy: request.client.name,
      evolvedAt: new Date().toISOString(),
    },
  };

  return {
    success: true,
    warrior: newWarrior,
    rawSource: llmResponse.content,
    cleanSource: parsed.cleanSource,
    error: null,
    cost,
    llmResponse,
  };
}

/** Run a full evolution cycle: battle → evolve → repeat for N generations. */
export async function runEvolutionCycle(params: {
  warriorSource: string;
  opponentSources: string[];
  client: LLMClient;
  generations: number;
  costTracker?: CostTracker;
  promptStrategy?: PromptStrategy;
  llmConfig?: Partial<LLMClientConfig>;
  onGeneration?: (gen: number, result: EvolutionResult) => void;
}): Promise<{
  results: EvolutionResult[];
  finalWarrior: Warrior | null;
  finalSource: string | null;
  costTracker: CostTracker;
}> {
  const costTracker = params.costTracker ?? new CostTracker();
  const results: EvolutionResult[] = [];

  let currentSource = params.warriorSource;
  let currentWarrior = parseWarrior(currentSource);
  let finalWarrior: Warrior | null = currentWarrior;
  let finalSource: string | null = currentSource;

  const opponents = params.opponentSources.map(src => {
    const w = parseWarrior(src);
    return { warrior: w, source: src };
  });

  for (let gen = 0; gen < params.generations; gen++) {
    // Run battles against all opponents
    const battleResults: BattleOutcome[] = [];
    const opponentInfos: OpponentInfo[] = [];

    for (const opp of opponents) {
      const { outcome } = runBattleOutcome(currentWarrior, opp.warrior);
      battleResults.push(outcome);
      opponentInfos.push({ name: opp.warrior.name, source: opp.source });
    }

    // Evolve
    const result = await evolveWarrior({
      warrior: currentWarrior,
      warriorSource: currentSource,
      battleResults,
      opponents: opponentInfos,
      generation: currentWarrior.generation ?? gen,
      client: params.client,
      promptStrategy: params.promptStrategy,
      llmConfig: params.llmConfig,
    });

    // Record cost
    costTracker.record({
      client: result.cost.client,
      model: result.cost.model,
      usage: result.cost.usage,
      purpose: result.cost.purpose,
      durationMs: result.cost.durationMs,
    });

    results.push(result);
    params.onGeneration?.(gen, result);

    if (result.success && result.warrior && result.cleanSource) {
      currentWarrior = result.warrior;
      currentSource = result.cleanSource;
      finalWarrior = currentWarrior;
      finalSource = currentSource;
    } else {
      // Evolution failed — stop
      break;
    }
  }

  return { results, finalWarrior, finalSource, costTracker };
}
