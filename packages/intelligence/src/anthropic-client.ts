import Anthropic from '@anthropic-ai/sdk';
import type { LLMClient, ChatMessage, LLMClientConfig, LLMResponse } from './types.js';

const ANTHROPIC_DEFAULTS: LLMClientConfig = {
  model: 'claude-haiku-4-5-20251001',
  maxTokens: 2048,
  temperature: 0.7,
};

export class AnthropicClient implements LLMClient {
  readonly name = 'anthropic';
  private client: Anthropic;

  constructor(apiKey?: string) {
    this.client = new Anthropic(apiKey ? { apiKey } : undefined);
  }

  async chat(messages: ChatMessage[], config?: Partial<LLMClientConfig>): Promise<LLMResponse> {
    const { model, maxTokens, temperature } = { ...ANTHROPIC_DEFAULTS, ...config };

    // Extract system message if present
    const systemMessages = messages.filter(m => m.role === 'system');
    const nonSystemMessages = messages.filter(m => m.role !== 'system');
    const systemText = systemMessages.map(m => m.content).join('\n\n') || undefined;

    const start = performance.now();
    const response = await this.client.messages.create({
      model,
      max_tokens: maxTokens,
      temperature,
      system: systemText,
      messages: nonSystemMessages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    });
    const durationMs = Math.round(performance.now() - start);

    const content = response.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('');

    return {
      content,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      model: response.model,
      durationMs,
    };
  }
}
