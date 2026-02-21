import { describe, it, expect } from 'vitest';
import { extractWarriorSource, parseWarriorResponse } from '../src/response-parser.js';

describe('extractWarriorSource', () => {
  it('extracts from ```redcode fenced block', () => {
    const text = `Here is the warrior:
\`\`\`redcode
;name Test
MOV $0, $1
\`\`\``;
    expect(extractWarriorSource(text)).toBe(';name Test\nMOV $0, $1');
  });

  it('extracts from generic ``` fenced block', () => {
    const text = `Improved warrior:
\`\`\`
;name Test
ADD #4, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0
\`\`\``;
    const result = extractWarriorSource(text);
    expect(result).toContain('ADD #4, $3');
    expect(result).toContain('DAT #0, #0');
  });

  it('falls back to heuristic line scan', () => {
    const text = `I suggest this warrior:

;name Scanner
;strategy Scan and bomb
ADD #5, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0

This should work well.`;
    const result = extractWarriorSource(text);
    expect(result).toContain(';name Scanner');
    expect(result).toContain('ADD #5, $3');
    expect(result).not.toContain('I suggest');
    expect(result).not.toContain('This should');
  });

  it('returns null for empty/irrelevant text', () => {
    expect(extractWarriorSource('I cannot help with that.')).toBeNull();
    expect(extractWarriorSource('')).toBeNull();
  });

  it('prefers ```redcode over generic ```', () => {
    const text = `\`\`\`
wrong block
\`\`\`
\`\`\`redcode
;name Right
MOV $0, $1
\`\`\``;
    expect(extractWarriorSource(text)).toBe(';name Right\nMOV $0, $1');
  });

  it('handles ORG directive in heuristic scan', () => {
    const text = `Try this:
;name Test
ORG 1
DAT #0, #0
MOV $0, $1`;
    const result = extractWarriorSource(text);
    expect(result).toContain('ORG 1');
  });
});

describe('parseWarriorResponse', () => {
  it('parses valid warrior from fenced block', () => {
    const text = `\`\`\`redcode
;name Test Warrior
;strategy Simple imp
MOV $0, $1
\`\`\``;
    const result = parseWarriorResponse(text);
    expect(result.success).toBe(true);
    expect(result.warrior).not.toBeNull();
    expect(result.warrior!.name).toBe('Test Warrior');
    expect(result.warrior!.instructions).toHaveLength(1);
    expect(result.error).toBeNull();
  });

  it('fails on no source found', () => {
    const result = parseWarriorResponse('Just some random text.');
    expect(result.success).toBe(false);
    expect(result.error).toContain('No warrior source found');
  });

  it('fails on invalid opcode', () => {
    const text = `\`\`\`redcode
;name Bad
INVALID $0, $1
\`\`\``;
    const result = parseWarriorResponse(text);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Parse error');
  });

  it('fails on empty warrior (no instructions)', () => {
    const text = `\`\`\`redcode
;name Empty
;strategy Nothing here
\`\`\``;
    const result = parseWarriorResponse(text);
    expect(result.success).toBe(false);
    expect(result.error).toContain('no instructions');
  });

  it('fails on warrior exceeding 100 instructions', () => {
    const lines = [';name Huge'];
    for (let i = 0; i < 101; i++) {
      lines.push('NOP $0, $0');
    }
    const text = '```redcode\n' + lines.join('\n') + '\n```';
    const result = parseWarriorResponse(text);
    expect(result.success).toBe(false);
    expect(result.error).toContain('101 instructions');
  });

  it('preserves clean source on parse failure', () => {
    const text = `\`\`\`redcode
;name Test
BADOP $0, $1
\`\`\``;
    const result = parseWarriorResponse(text);
    expect(result.success).toBe(false);
    expect(result.cleanSource).toContain('BADOP');
  });
});
