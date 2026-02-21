import type { LLMClient } from './types.js';
import { MlxClient } from './mlx-client.js';
import { AnthropicClient } from './anthropic-client.js';

export function createMlxClient(baseUrl?: string): LLMClient {
  return new MlxClient(baseUrl);
}

export function createAnthropicClient(apiKey?: string): LLMClient {
  return new AnthropicClient(apiKey);
}

export function createClient(backend: 'mlx' | 'anthropic', options?: { mlxUrl?: string; apiKey?: string }): LLMClient {
  switch (backend) {
    case 'mlx':
      return createMlxClient(options?.mlxUrl);
    case 'anthropic':
      return createAnthropicClient(options?.apiKey);
  }
}
