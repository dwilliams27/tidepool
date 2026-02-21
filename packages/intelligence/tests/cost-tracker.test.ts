import { describe, it, expect } from 'vitest';
import { CostTracker } from '../src/cost-tracker.js';

describe('CostTracker', () => {
  it('records a call and returns it', () => {
    const tracker = new CostTracker();
    const record = tracker.record({
      client: 'anthropic',
      model: 'claude-haiku-4-5-20251001',
      usage: { inputTokens: 1000, outputTokens: 500 },
      purpose: 'evolve',
      durationMs: 200,
    });

    expect(record.client).toBe('anthropic');
    expect(record.estimatedCostUsd).toBeGreaterThan(0);
    expect(record.timestamp).toBeGreaterThan(0);

    const records = tracker.getRecords();
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual(record);
  });

  it('estimates cost correctly for Haiku', () => {
    const tracker = new CostTracker();
    // 1M input tokens at $0.80 + 1M output tokens at $4.00 = $4.80
    const cost = tracker.estimateCost('claude-haiku-4-5-20251001', {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
    });
    expect(cost).toBeCloseTo(4.80, 2);
  });

  it('estimates zero cost for MLX local models', () => {
    const tracker = new CostTracker();
    const cost = tracker.estimateCost('mlx-local', {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
    });
    expect(cost).toBe(0);
  });

  it('falls back to mlx-local pricing for unknown models', () => {
    const tracker = new CostTracker();
    const cost = tracker.estimateCost('unknown-model', {
      inputTokens: 1000,
      outputTokens: 500,
    });
    expect(cost).toBe(0);
  });

  it('provides accurate summary', () => {
    const tracker = new CostTracker();

    tracker.record({
      client: 'anthropic',
      model: 'claude-haiku-4-5-20251001',
      usage: { inputTokens: 1000, outputTokens: 500 },
      purpose: 'evolve',
      durationMs: 200,
    });

    tracker.record({
      client: 'mlx',
      model: 'mlx-local',
      usage: { inputTokens: 2000, outputTokens: 800 },
      purpose: 'evolve',
      durationMs: 150,
    });

    const summary = tracker.getSummary();
    expect(summary.totalCalls).toBe(2);
    expect(summary.totalInputTokens).toBe(3000);
    expect(summary.totalOutputTokens).toBe(1300);
    expect(summary.totalDurationMs).toBe(350);
    expect(Object.keys(summary.byClient)).toHaveLength(2);
    expect(summary.byClient['anthropic'].calls).toBe(1);
    expect(summary.byClient['mlx'].calls).toBe(1);
  });

  it('returns empty summary with no records', () => {
    const tracker = new CostTracker();
    const summary = tracker.getSummary();
    expect(summary.totalCalls).toBe(0);
    expect(summary.totalInputTokens).toBe(0);
    expect(summary.totalEstimatedCostUsd).toBe(0);
  });

  it('accepts custom pricing', () => {
    const tracker = new CostTracker({
      'my-model': { input: 10, output: 20 },
    });
    // 1000 input at $10/M = $0.01, 500 output at $20/M = $0.01
    const cost = tracker.estimateCost('my-model', {
      inputTokens: 1000,
      outputTokens: 500,
    });
    expect(cost).toBeCloseTo(0.02, 4);
  });
});
