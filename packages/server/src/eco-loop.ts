import { parseWarrior, type Warrior } from '@tidepool/vm';
import type { LLMClient, CostSummary } from '@tidepool/intelligence';
import { CostTracker, evolveWarrior } from '@tidepool/intelligence';
import { GameLoop, type ServerMessage, type BattleEndMessage } from './game-loop.js';

interface BattleHistoryEntry {
  generation: number;
  winner: string | null;
  survivors: string[];
  totalCycles: number;
}

export class EcoLoop {
  readonly gameLoop: GameLoop;
  private client: LLMClient;
  private costTracker = new CostTracker();
  private generation = 0;
  private mode: 'manual' | 'auto' = 'manual';
  private battleHistory: BattleHistoryEntry[] = [];
  private warriorSources: Map<string, string>;
  private broadcast: ((msg: ServerMessage) => void) | null = null;
  private evolving = false;

  constructor(warriors: Warrior[], client: LLMClient, warriorSources: Map<string, string>) {
    this.gameLoop = new GameLoop(warriors);
    this.client = client;
    this.warriorSources = warriorSources;
  }

  getGeneration(): number {
    return this.generation;
  }

  getMode(): 'manual' | 'auto' {
    return this.mode;
  }

  setMode(mode: 'manual' | 'auto') {
    this.mode = mode;
  }

  getCostSummary(): CostSummary {
    return this.costTracker.getSummary();
  }

  getBattleHistory(): BattleHistoryEntry[] {
    return this.battleHistory;
  }

  getHelloMessage() {
    return this.gameLoop.getHelloMessage(this.generation, this.mode);
  }

  subscribe(cb: (msg: ServerMessage) => void) {
    this.broadcast = cb;
    this.gameLoop.subscribe((msg) => {
      cb(msg);
      if (msg.type === 'battleEnd') {
        this.onBattleEnd(msg);
      }
    });
  }

  unsubscribe() {
    this.broadcast = null;
    this.gameLoop.unsubscribe();
  }

  private onBattleEnd(msg: BattleEndMessage) {
    this.battleHistory.push({
      generation: this.generation,
      winner: msg.winner,
      survivors: msg.survivors,
      totalCycles: msg.totalCycles,
    });

    if (this.mode !== 'auto' || this.evolving) return;

    // Wait 3s so user can see the result, then evolve all warriors
    setTimeout(() => this.evolveAll(msg), 3000);
  }

  private async evolveAll(msg: BattleEndMessage) {
    if (this.evolving) return;
    this.evolving = true;

    const warriors = this.gameLoop.getWarriors();
    this.generation++;

    for (let i = 0; i < warriors.length; i++) {
      const warrior = warriors[i];
      const opponents = warriors.filter((_, j) => j !== i);
      const source = this.warriorSources.get(warrior.id) ?? this.warriorSources.get(warrior.lineageId ?? '');

      if (!source) {
        console.error(`No source found for warrior ${warrior.name} (${warrior.id}), skipping`);
        this.broadcast?.({
          type: 'evolutionError',
          warriorName: warrior.name,
          error: 'No source code available',
          willRetry: false,
        });
        continue;
      }

      const opponentInfos = opponents.map(opp => ({
        name: opp.name,
        source: this.warriorSources.get(opp.id) ?? this.warriorSources.get(opp.lineageId ?? '') ?? '',
      }));

      this.broadcast?.({
        type: 'evolutionStart',
        warriorId: warrior.id,
        warriorName: warrior.name,
        generation: this.generation,
      });

      const start = performance.now();

      try {
        const battleResult = msg.winner === warrior.id ? 'win' as const
          : msg.winner === null ? 'draw' as const
          : 'loss' as const;

        const result = await evolveWarrior({
          warrior,
          warriorSource: source,
          battleResults: [{
            result: battleResult,
            finalStateText: '',
            totalCycles: msg.totalCycles,
            survivingProcesses: 0,
          }],
          opponents: opponentInfos,
          generation: warrior.generation ?? this.generation - 1,
          client: this.client,
        });

        const durationMs = Math.round(performance.now() - start);

        this.costTracker.record({
          client: result.cost.client,
          model: result.cost.model,
          usage: result.cost.usage,
          purpose: result.cost.purpose,
          durationMs: result.cost.durationMs,
        });

        if (result.success && result.warrior && result.cleanSource) {
          const newWarrior: Warrior = {
            ...result.warrior,
            id: `${result.warrior.id}-gen${this.generation}`,
          };

          this.warriorSources.set(newWarrior.id, result.cleanSource);
          this.gameLoop.replaceWarrior(i, newWarrior);

          const costSummary = this.costTracker.getSummary();

          this.broadcast?.({
            type: 'evolutionComplete',
            oldWarriorName: warrior.name,
            newWarriorName: newWarrior.name,
            generation: this.generation,
            durationMs,
            costUsd: costSummary.totalEstimatedCostUsd,
          });

          console.log(`Evolution gen ${this.generation}: ${warrior.name} → ${newWarrior.name} (${durationMs}ms, $${costSummary.totalEstimatedCostUsd.toFixed(4)})`);
        } else {
          console.error(`Evolution failed for ${warrior.name}: ${result.error}`);
          this.broadcast?.({
            type: 'evolutionError',
            warriorName: warrior.name,
            error: result.error ?? 'Unknown error',
            willRetry: false,
          });
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error(`Evolution error for ${warrior.name}: ${errorMsg}`);
        this.broadcast?.({
          type: 'evolutionError',
          warriorName: warrior.name,
          error: errorMsg,
          willRetry: false,
        });
      }
    }

    // Wait 2s then start next battle
    setTimeout(() => {
      this.evolving = false;
      this.restartBattle();
    }, 2000);
  }

  private restartBattle() {
    this.gameLoop.reset();
    // Re-send hello so client gets updated warrior info
    this.broadcast?.(this.getHelloMessage());
    if (this.mode === 'auto') {
      this.gameLoop.start();
    }
  }
}
