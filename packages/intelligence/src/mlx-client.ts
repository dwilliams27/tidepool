import type { LLMClient, ChatMessage, LLMClientConfig, LLMResponse } from './types.js';

const MLX_DEFAULTS: LLMClientConfig = {
  model: 'mlx-local',
  maxTokens: 2048,
  temperature: 0.7,
};

interface MlxChatResponse {
  choices: Array<{
    message: { content: string };
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
  };
  model?: string;
}

export class MlxClient implements LLMClient {
  readonly name = 'mlx';
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:8080') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async chat(messages: ChatMessage[], config?: Partial<LLMClientConfig>): Promise<LLMResponse> {
    const { model, maxTokens, temperature } = { ...MLX_DEFAULTS, ...config };

    const start = performance.now();
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        max_tokens: maxTokens,
        temperature,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`MLX request failed (${response.status}): ${text}`);
    }

    const data = await response.json() as MlxChatResponse;
    const durationMs = Math.round(performance.now() - start);

    return {
      content: data.choices[0]?.message?.content ?? '',
      usage: {
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      },
      model: data.model ?? model,
      durationMs,
    };
  }
}
