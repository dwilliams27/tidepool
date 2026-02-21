import type { PromptStrategy, PromptContext, ChatMessage } from '../types.js';
import { REDCODE_REFERENCE } from './instruction-ref.js';

const SYSTEM_MESSAGE = `You are an expert Redcode programmer for the Core War game. Your task is to evolve warriors — analyzing battle results and producing improved Redcode programs.

${REDCODE_REFERENCE}

## Output Rules
1. Output your improved warrior inside a \`\`\`redcode fenced code block.
2. Include a ;name directive and a ;strategy comment explaining your approach.
3. Keep the warrior under 100 instructions.
4. Use only the opcodes and addressing modes listed above.
5. Do NOT include any explanation outside the code block — only the warrior source.`;

function formatBattleResults(context: PromptContext): string {
  if (context.battleResults.length === 0) {
    return 'No battle results yet — this is the first generation. Create an improved version based on the source code alone.';
  }

  const lines: string[] = ['## Battle Results'];
  for (let i = 0; i < context.battleResults.length; i++) {
    const r = context.battleResults[i];
    const opponent = context.opponents[i];
    lines.push(`\n### Battle ${i + 1} vs ${opponent?.name ?? 'Unknown'}`);
    lines.push(`Result: ${r.result.toUpperCase()}`);
    lines.push(`Total cycles: ${r.totalCycles}`);
    lines.push(`Surviving processes: ${r.survivingProcesses}`);
    if (opponent) {
      lines.push(`\nOpponent source:\n\`\`\`\n${opponent.source}\n\`\`\``);
    }
    lines.push(`\nFinal core state:\n${r.finalStateText}`);
  }
  return lines.join('\n');
}

export class EvolvePromptStrategy implements PromptStrategy {
  readonly name = 'evolve';

  buildMessages(context: PromptContext): ChatMessage[] {
    const battleSection = formatBattleResults(context);

    const userMessage = `## Current Warrior (Generation ${context.generation})
\`\`\`
${context.warriorSource}
\`\`\`

${battleSection}

## Directive
Evolve this warrior into a stronger version. Analyze the battle results and opponent strategies, then produce an improved warrior that addresses any weaknesses you identify. Consider:
- What caused wins/losses?
- Can the warrior better defend against the opponents' strategies?
- Are there more efficient bombing patterns, replication strategies, or hybrid approaches?

Output ONLY the improved warrior source code in a \`\`\`redcode block.`;

    return [
      { role: 'system', content: SYSTEM_MESSAGE },
      { role: 'user', content: userMessage },
    ];
  }
}
