import { parseWarrior, type Warrior } from '@tidepool/vm';

const MAX_INSTRUCTIONS = 100;

const OPCODE_PATTERN = /^\s*(DAT|MOV|ADD|SUB|JMP|JMZ|JMN|DJN|CMP|SEQ|SNE|SLT|SPL|NOP)\s/i;

/** Extract warrior source from LLM response text using multiple strategies. */
export function extractWarriorSource(text: string): string | null {
  // Strategy 1: ```redcode fenced block
  const redcodeMatch = text.match(/```redcode\s*\n([\s\S]*?)```/);
  if (redcodeMatch) return redcodeMatch[1].trim();

  // Strategy 2: any ``` fenced block
  const fencedMatch = text.match(/```\s*\n([\s\S]*?)```/);
  if (fencedMatch) return fencedMatch[1].trim();

  // Strategy 3: heuristic line scan — collect lines starting with opcodes or directives
  const lines = text.split('\n');
  const codeLines: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith(';') || trimmed.toUpperCase().startsWith('ORG ') || OPCODE_PATTERN.test(trimmed)) {
      codeLines.push(trimmed);
    }
  }
  if (codeLines.length > 0) return codeLines.join('\n');

  return null;
}

export interface ParsedWarriorResponse {
  success: boolean;
  warrior: Warrior | null;
  cleanSource: string | null;
  error: string | null;
}

/** Parse and validate warrior source from LLM response. */
export function parseWarriorResponse(text: string): ParsedWarriorResponse {
  const source = extractWarriorSource(text);
  if (!source) {
    return { success: false, warrior: null, cleanSource: null, error: 'No warrior source found in LLM response' };
  }

  let warrior: Warrior;
  try {
    warrior = parseWarrior(source);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { success: false, warrior: null, cleanSource: source, error: `Parse error: ${msg}` };
  }

  if (warrior.instructions.length === 0) {
    return { success: false, warrior: null, cleanSource: source, error: 'Warrior has no instructions' };
  }

  if (warrior.instructions.length > MAX_INSTRUCTIONS) {
    return {
      success: false,
      warrior: null,
      cleanSource: source,
      error: `Warrior has ${warrior.instructions.length} instructions (max ${MAX_INSTRUCTIONS})`,
    };
  }

  return { success: true, warrior, cleanSource: source, error: null };
}
