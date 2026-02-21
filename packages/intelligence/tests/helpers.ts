import type { LLMClient, ChatMessage, LLMClientConfig, LLMResponse, BattleOutcome, OpponentInfo } from '../src/types.js';

/** Mock LLM client that returns pre-configured responses. */
export class MockLLMClient implements LLMClient {
  readonly name = 'mock';
  responses: string[];
  callCount = 0;
  lastMessages: ChatMessage[] = [];

  constructor(responses: string[]) {
    this.responses = responses;
  }

  async chat(messages: ChatMessage[], _config?: Partial<LLMClientConfig>): Promise<LLMResponse> {
    this.lastMessages = messages;
    const content = this.responses[this.callCount % this.responses.length];
    this.callCount++;
    return {
      content,
      usage: { inputTokens: 100, outputTokens: 50 },
      model: 'mock-model',
      durationMs: 10,
    };
  }
}

export const SAMPLE_IMP_SOURCE = `;redcode
;name Imp
;author A.K. Dewdney
;strategy Simplest self-replicating program
MOV $0, $1`;

export const SAMPLE_DWARF_SOURCE = `;redcode
;name Dwarf
;author A.K. Dewdney
;strategy Classic bomber
ADD #4, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0`;

export const SAMPLE_EVOLVED_RESPONSE = `Here is an improved warrior:

\`\`\`redcode
;name Evolved Imp
;strategy Enhanced self-replicator with bombing
MOV $0, $2
MOV $0, $1
\`\`\``;

export const SAMPLE_BATTLE_OUTCOME: BattleOutcome = {
  result: 'loss',
  finalStateText: 'CORE size=8000 cycle=80000 max_cycles=80000\nWARRIORS alive=[Imp,Dwarf]',
  totalCycles: 80000,
  survivingProcesses: 1,
};

export const SAMPLE_OPPONENT_INFO: OpponentInfo = {
  name: 'Dwarf',
  source: SAMPLE_DWARF_SOURCE,
};
