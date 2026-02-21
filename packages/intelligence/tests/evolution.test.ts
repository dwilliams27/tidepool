import { describe, it, expect } from 'vitest';
import { parseWarrior } from '@tidepool/vm';
import { evolveWarrior, runBattleOutcome, runEvolutionCycle } from '../src/evolution.js';
import { CostTracker } from '../src/cost-tracker.js';
import {
  MockLLMClient,
  SAMPLE_IMP_SOURCE,
  SAMPLE_DWARF_SOURCE,
  SAMPLE_EVOLVED_RESPONSE,
  SAMPLE_BATTLE_OUTCOME,
  SAMPLE_OPPONENT_INFO,
} from './helpers.js';

describe('runBattleOutcome', () => {
  it('returns outcome from warrior perspective', () => {
    const imp = parseWarrior(SAMPLE_IMP_SOURCE);
    const dwarf = parseWarrior(SAMPLE_DWARF_SOURCE);

    const { outcome } = runBattleOutcome(imp, dwarf);
    expect(['win', 'loss', 'draw']).toContain(outcome.result);
    expect(outcome.totalCycles).toBeGreaterThan(0);
    expect(outcome.finalStateText).toContain('CORE');
    expect(typeof outcome.survivingProcesses).toBe('number');
  });

  it('reports correct winner', () => {
    const imp = parseWarrior(SAMPLE_IMP_SOURCE);
    const dwarf = parseWarrior(SAMPLE_DWARF_SOURCE);

    // Imp vs Dwarf in default 8000 core — both survive to max cycles (draw)
    const { outcome } = runBattleOutcome(imp, dwarf);
    expect(outcome.result).toBe('draw');
    expect(outcome.totalCycles).toBeGreaterThan(0);
  });
});

describe('evolveWarrior', () => {
  it('evolves a warrior successfully with mock client', async () => {
    const warrior = parseWarrior(SAMPLE_IMP_SOURCE);
    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE]);

    const result = await evolveWarrior({
      warrior,
      warriorSource: SAMPLE_IMP_SOURCE,
      battleResults: [SAMPLE_BATTLE_OUTCOME],
      opponents: [SAMPLE_OPPONENT_INFO],
      generation: 0,
      client,
    });

    expect(result.success).toBe(true);
    expect(result.warrior).not.toBeNull();
    expect(result.warrior!.name).toBe('Evolved Imp');
    expect(result.warrior!.instructions.length).toBeGreaterThan(0);
    expect(result.error).toBeNull();
    expect(result.cleanSource).toContain('MOV');
  });

  it('stamps lineage on evolved warrior', async () => {
    const warrior = parseWarrior(SAMPLE_IMP_SOURCE);
    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE]);

    const result = await evolveWarrior({
      warrior,
      warriorSource: SAMPLE_IMP_SOURCE,
      battleResults: [],
      opponents: [],
      generation: 0,
      client,
    });

    expect(result.warrior!.lineageId).toBe(warrior.id);
    expect(result.warrior!.generation).toBe(1);
    expect(result.warrior!.metadata?.parentId).toBe(warrior.id);
    expect(result.warrior!.metadata?.parentName).toBe('Imp');
    expect(result.warrior!.metadata?.evolvedBy).toBe('mock');
  });

  it('handles LLM returning invalid code', async () => {
    const warrior = parseWarrior(SAMPLE_IMP_SOURCE);
    const client = new MockLLMClient(['Sorry, I cannot generate code.']);

    const result = await evolveWarrior({
      warrior,
      warriorSource: SAMPLE_IMP_SOURCE,
      battleResults: [],
      opponents: [],
      generation: 0,
      client,
    });

    expect(result.success).toBe(false);
    expect(result.warrior).toBeNull();
    expect(result.error).toBeTruthy();
  });

  it('sends correct messages to LLM', async () => {
    const warrior = parseWarrior(SAMPLE_IMP_SOURCE);
    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE]);

    await evolveWarrior({
      warrior,
      warriorSource: SAMPLE_IMP_SOURCE,
      battleResults: [SAMPLE_BATTLE_OUTCOME],
      opponents: [SAMPLE_OPPONENT_INFO],
      generation: 2,
      client,
    });

    expect(client.lastMessages).toHaveLength(2);
    expect(client.lastMessages[0].role).toBe('system');
    expect(client.lastMessages[1].role).toBe('user');
    expect(client.lastMessages[1].content).toContain('Generation 2');
  });
});

describe('runEvolutionCycle', () => {
  it('runs multiple generations', async () => {
    const evolvedResponse2 = `\`\`\`redcode
;name Gen2 Warrior
;strategy Double bomber
ADD #4, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0
\`\`\``;

    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE, evolvedResponse2]);

    const { results, finalWarrior, costTracker } = await runEvolutionCycle({
      warriorSource: SAMPLE_IMP_SOURCE,
      opponentSources: [SAMPLE_DWARF_SOURCE],
      client,
      generations: 2,
    });

    expect(results).toHaveLength(2);
    expect(results[0].success).toBe(true);
    expect(results[1].success).toBe(true);
    expect(finalWarrior).not.toBeNull();
    expect(finalWarrior!.name).toBe('Gen2 Warrior');
    expect(client.callCount).toBe(2);
    expect(costTracker.getSummary().totalCalls).toBe(2);
  });

  it('stops on evolution failure', async () => {
    const client = new MockLLMClient([
      SAMPLE_EVOLVED_RESPONSE,
      'This is not valid code at all.',
    ]);

    const { results, finalWarrior } = await runEvolutionCycle({
      warriorSource: SAMPLE_IMP_SOURCE,
      opponentSources: [SAMPLE_DWARF_SOURCE],
      client,
      generations: 3,
    });

    // First succeeds, second fails, third never runs
    expect(results).toHaveLength(2);
    expect(results[0].success).toBe(true);
    expect(results[1].success).toBe(false);
    // finalWarrior should be the last successful one
    expect(finalWarrior!.name).toBe('Evolved Imp');
  });

  it('calls onGeneration callback', async () => {
    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE]);
    const generations: number[] = [];

    await runEvolutionCycle({
      warriorSource: SAMPLE_IMP_SOURCE,
      opponentSources: [SAMPLE_DWARF_SOURCE],
      client,
      generations: 1,
      onGeneration(gen) {
        generations.push(gen);
      },
    });

    expect(generations).toEqual([0]);
  });

  it('uses provided cost tracker', async () => {
    const client = new MockLLMClient([SAMPLE_EVOLVED_RESPONSE]);
    const costTracker = new CostTracker();

    await runEvolutionCycle({
      warriorSource: SAMPLE_IMP_SOURCE,
      opponentSources: [SAMPLE_DWARF_SOURCE],
      client,
      generations: 1,
      costTracker,
    });

    expect(costTracker.getSummary().totalCalls).toBe(1);
  });
});
