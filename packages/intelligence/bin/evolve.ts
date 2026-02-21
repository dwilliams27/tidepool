import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseWarrior } from '@tidepool/vm';
import { createClient } from '../src/llm-client.js';
import { runEvolutionCycle } from '../src/evolution.js';
import type { EvolutionResult } from '../src/types.js';

function usage(): never {
  console.error(`Usage: evolve --warrior <path> --opponent <path> --backend mlx|anthropic [options]

Options:
  --warrior      Path to warrior .red file (required)
  --opponent     Path to opponent .red file (required, repeatable)
  --backend      LLM backend: mlx or anthropic (required)
  --generations  Number of evolution generations (default: 1)
  --mlx-url      MLX server URL (default: http://localhost:8080)
  --model        Override LLM model name
  --temperature  Sampling temperature (default: 0.7)`);
  process.exit(1);
}

function parseArgs(args: string[]) {
  const result = {
    warrior: '',
    opponents: [] as string[],
    backend: '' as 'mlx' | 'anthropic',
    generations: 1,
    mlxUrl: 'http://localhost:8080',
    model: undefined as string | undefined,
    temperature: undefined as number | undefined,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--warrior':
        result.warrior = args[++i];
        break;
      case '--opponent':
        result.opponents.push(args[++i]);
        break;
      case '--backend':
        result.backend = args[++i] as 'mlx' | 'anthropic';
        break;
      case '--generations':
        result.generations = parseInt(args[++i], 10);
        break;
      case '--mlx-url':
        result.mlxUrl = args[++i];
        break;
      case '--model':
        result.model = args[++i];
        break;
      case '--temperature':
        result.temperature = parseFloat(args[++i]);
        break;
      default:
        console.error(`Unknown option: ${args[i]}`);
        usage();
    }
  }

  if (!result.warrior || result.opponents.length === 0 || !result.backend) {
    usage();
  }
  if (result.backend !== 'mlx' && result.backend !== 'anthropic') {
    console.error(`Invalid backend: ${result.backend}`);
    usage();
  }

  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  // Load warrior files
  const warriorPath = resolve(args.warrior);
  const warriorSource = readFileSync(warriorPath, 'utf-8');
  const warrior = parseWarrior(warriorSource);
  console.log(`Warrior: ${warrior.name} (${warrior.instructions.length} instructions)`);

  const opponentSources: string[] = [];
  for (const oppPath of args.opponents) {
    const source = readFileSync(resolve(oppPath), 'utf-8');
    const opp = parseWarrior(source);
    opponentSources.push(source);
    console.log(`Opponent: ${opp.name} (${opp.instructions.length} instructions)`);
  }

  // Create LLM client
  const client = createClient(args.backend, { mlxUrl: args.mlxUrl });
  console.log(`\nBackend: ${args.backend}`);
  console.log(`Generations: ${args.generations}\n`);

  // Build LLM config overrides
  const llmConfig: Record<string, unknown> = {};
  if (args.model) llmConfig.model = args.model;
  if (args.temperature !== undefined) llmConfig.temperature = args.temperature;

  // Run evolution
  const { results, finalWarrior, finalSource, costTracker } = await runEvolutionCycle({
    warriorSource,
    opponentSources,
    client,
    generations: args.generations,
    llmConfig: Object.keys(llmConfig).length > 0 ? llmConfig as any : undefined,
    onGeneration(gen: number, result: EvolutionResult) {
      const status = result.success ? 'SUCCESS' : 'FAILED';
      console.log(`--- Generation ${gen + 1}: ${status} ---`);
      if (result.error) {
        console.log(`Error: ${result.error}`);
      }
      if (result.warrior) {
        console.log(`New warrior: ${result.warrior.name} (${result.warrior.instructions.length} instructions)`);
      }
      console.log(`LLM: ${result.cost.model} (${result.cost.durationMs}ms, ${result.cost.usage.inputTokens}+${result.cost.usage.outputTokens} tokens)\n`);
    },
  });

  // Print final result
  console.log('=== Final Result ===');
  if (finalSource) {
    console.log(finalSource);
  } else {
    console.log('Evolution failed — no improved warrior produced.');
  }

  // Cost summary
  const summary = costTracker.getSummary();
  console.log(`\n=== Cost Summary ===`);
  console.log(`Total calls: ${summary.totalCalls}`);
  console.log(`Total tokens: ${summary.totalInputTokens} input + ${summary.totalOutputTokens} output`);
  console.log(`Estimated cost: $${summary.totalEstimatedCostUsd.toFixed(4)}`);
  console.log(`Total duration: ${(summary.totalDurationMs / 1000).toFixed(1)}s`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
