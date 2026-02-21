import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parseWarrior, type Warrior } from '@tidepool/vm';

export function loadWarriors(dir: string): Warrior[] {
  const files = readdirSync(dir).filter(f => f.endsWith('.red')).sort();
  return files.map(file => {
    const source = readFileSync(join(dir, file), 'utf-8');
    return parseWarrior(source);
  });
}

/** Load raw warrior source text keyed by warrior ID. */
export function loadWarriorSources(dir: string): Map<string, string> {
  const sources = new Map<string, string>();
  const files = readdirSync(dir).filter(f => f.endsWith('.red')).sort();
  for (const file of files) {
    const source = readFileSync(join(dir, file), 'utf-8');
    const warrior = parseWarrior(source);
    sources.set(warrior.id, source);
  }
  return sources;
}
