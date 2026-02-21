// Public API for @tidepool/intelligence

// Types
export type {
  ChatMessage,
  LLMResponse,
  TokenUsage,
  LLMClient,
  LLMClientConfig,
  EvolutionRequest,
  EvolutionResult,
  BattleOutcome,
  OpponentInfo,
  LLMCallRecord,
  CostSummary,
  PromptContext,
  PromptStrategy,
} from './types.js';

// LLM clients
export { createMlxClient, createAnthropicClient, createClient } from './llm-client.js';
export { MlxClient } from './mlx-client.js';
export { AnthropicClient } from './anthropic-client.js';

// Prompts
export { REDCODE_REFERENCE } from './prompts/instruction-ref.js';
export { EvolvePromptStrategy } from './prompts/evolve.js';

// Response parsing
export { extractWarriorSource, parseWarriorResponse } from './response-parser.js';

// Cost tracking
export { CostTracker } from './cost-tracker.js';

// Evolution
export { evolveWarrior, runEvolutionCycle, runBattleOutcome } from './evolution.js';
