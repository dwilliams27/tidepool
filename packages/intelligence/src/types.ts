import type { Warrior, BattleResult } from '@tidepool/vm';

// --- LLM Client Types ---

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LLMResponse {
  content: string;
  usage: TokenUsage;
  model: string;
  durationMs: number;
}

export interface LLMClientConfig {
  model: string;
  maxTokens: number;
  temperature: number;
}

export interface LLMClient {
  readonly name: string;
  chat(messages: ChatMessage[], config?: Partial<LLMClientConfig>): Promise<LLMResponse>;
}

// --- Evolution Types ---

export interface BattleOutcome {
  result: 'win' | 'loss' | 'draw';
  finalStateText: string;
  totalCycles: number;
  survivingProcesses: number;
}

export interface OpponentInfo {
  name: string;
  source: string;
}

export interface EvolutionRequest {
  warrior: Warrior;
  warriorSource: string;
  battleResults: BattleOutcome[];
  opponents: OpponentInfo[];
  generation: number;
  client: LLMClient;
  promptStrategy?: PromptStrategy;
  llmConfig?: Partial<LLMClientConfig>;
}

export interface EvolutionResult {
  success: boolean;
  warrior: Warrior | null;
  rawSource: string | null;
  cleanSource: string | null;
  error: string | null;
  cost: LLMCallRecord;
  llmResponse: LLMResponse;
}

// --- Prompt Types ---

export interface PromptContext {
  warriorSource: string;
  generation: number;
  battleResults: BattleOutcome[];
  opponents: OpponentInfo[];
}

export interface PromptStrategy {
  readonly name: string;
  buildMessages(context: PromptContext): ChatMessage[];
}

// --- Cost Tracking ---

export interface LLMCallRecord {
  client: string;
  model: string;
  usage: TokenUsage;
  estimatedCostUsd: number;
  purpose: string;
  durationMs: number;
  timestamp: number;
}

export interface CostSummary {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalEstimatedCostUsd: number;
  totalDurationMs: number;
  byClient: Record<string, {
    calls: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  }>;
}
