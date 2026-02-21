import type { LLMCallRecord, CostSummary, TokenUsage } from './types.js';

// Pricing per million tokens (USD)
const DEFAULT_PRICING: Record<string, { input: number; output: number }> = {
  'claude-haiku-4-5-20251001': { input: 0.80, output: 4.00 },
  'claude-sonnet-4-20250514': { input: 3.00, output: 15.00 },
  'claude-opus-4-20250514': { input: 15.00, output: 75.00 },
  // MLX local models — zero cost
  'mlx-local': { input: 0, output: 0 },
};

export class CostTracker {
  private records: LLMCallRecord[] = [];
  private pricing: Record<string, { input: number; output: number }>;

  constructor(pricing?: Record<string, { input: number; output: number }>) {
    this.pricing = pricing ?? DEFAULT_PRICING;
  }

  estimateCost(model: string, usage: TokenUsage): number {
    const price = this.pricing[model] ?? this.pricing['mlx-local']!;
    return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
  }

  record(params: {
    client: string;
    model: string;
    usage: TokenUsage;
    purpose: string;
    durationMs: number;
  }): LLMCallRecord {
    const record: LLMCallRecord = {
      ...params,
      estimatedCostUsd: this.estimateCost(params.model, params.usage),
      timestamp: Date.now(),
    };
    this.records.push(record);
    return record;
  }

  getRecords(): LLMCallRecord[] {
    return [...this.records];
  }

  getSummary(): CostSummary {
    const byClient: CostSummary['byClient'] = {};

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalEstimatedCostUsd = 0;
    let totalDurationMs = 0;

    for (const r of this.records) {
      totalInputTokens += r.usage.inputTokens;
      totalOutputTokens += r.usage.outputTokens;
      totalEstimatedCostUsd += r.estimatedCostUsd;
      totalDurationMs += r.durationMs;

      if (!byClient[r.client]) {
        byClient[r.client] = { calls: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 };
      }
      const c = byClient[r.client];
      c.calls++;
      c.inputTokens += r.usage.inputTokens;
      c.outputTokens += r.usage.outputTokens;
      c.estimatedCostUsd += r.estimatedCostUsd;
    }

    return {
      totalCalls: this.records.length,
      totalInputTokens,
      totalOutputTokens,
      totalEstimatedCostUsd,
      totalDurationMs,
      byClient,
    };
  }
}
