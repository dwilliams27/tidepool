import { describe, it, expect } from 'vitest';
import { EvolvePromptStrategy } from '../../src/prompts/evolve.js';
import { REDCODE_REFERENCE } from '../../src/prompts/instruction-ref.js';
import type { PromptContext } from '../../src/types.js';

describe('EvolvePromptStrategy', () => {
  const strategy = new EvolvePromptStrategy();

  it('has correct name', () => {
    expect(strategy.name).toBe('evolve');
  });

  it('builds system + user messages', () => {
    const context: PromptContext = {
      warriorSource: ';name Imp\nMOV $0, $1',
      generation: 0,
      battleResults: [],
      opponents: [],
    };

    const messages = strategy.buildMessages(context);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].role).toBe('user');
  });

  it('includes instruction reference in system message', () => {
    const context: PromptContext = {
      warriorSource: 'MOV $0, $1',
      generation: 0,
      battleResults: [],
      opponents: [],
    };

    const messages = strategy.buildMessages(context);
    const system = messages[0].content;
    expect(system).toContain('Redcode');
    expect(system).toContain('DAT');
    expect(system).toContain('MOV');
    expect(system).toContain('SPL');
    expect(system).toContain('```redcode');
  });

  it('includes warrior source in user message', () => {
    const context: PromptContext = {
      warriorSource: ';name Imp\nMOV $0, $1',
      generation: 3,
      battleResults: [],
      opponents: [],
    };

    const messages = strategy.buildMessages(context);
    const user = messages[1].content;
    expect(user).toContain('Generation 3');
    expect(user).toContain('MOV $0, $1');
  });

  it('includes battle results when provided', () => {
    const context: PromptContext = {
      warriorSource: 'MOV $0, $1',
      generation: 1,
      battleResults: [{
        result: 'loss',
        finalStateText: 'CORE size=8000...',
        totalCycles: 5000,
        survivingProcesses: 0,
      }],
      opponents: [{
        name: 'Dwarf',
        source: 'ADD #4, $3\nMOV $2, @2\nJMP $-2, $0\nDAT #0, #0',
      }],
    };

    const messages = strategy.buildMessages(context);
    const user = messages[1].content;
    expect(user).toContain('LOSS');
    expect(user).toContain('Dwarf');
    expect(user).toContain('5000');
    expect(user).toContain('ADD #4, $3');
  });

  it('shows first-generation message when no battle results', () => {
    const context: PromptContext = {
      warriorSource: 'MOV $0, $1',
      generation: 0,
      battleResults: [],
      opponents: [],
    };

    const messages = strategy.buildMessages(context);
    const user = messages[1].content;
    expect(user).toContain('first generation');
  });
});
