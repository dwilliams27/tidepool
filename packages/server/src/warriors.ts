import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseWarrior, type Warrior } from '@tidepool/vm';

export function loadWarriors(dir: string): Warrior[] {
  const files = readdirSync(dir).filter(f => f.endsWith('.red')).sort();
  return files.map(file => {
    const source = readFileSync(join(dir, file), 'utf-8');
    return parseWarrior(source);
  });
}
