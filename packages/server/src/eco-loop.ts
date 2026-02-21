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

    // Wait 3s so user can see the result, then evolve
    setTimeout(() => this.evolveLoser(msg), 3000);
  }

  private async evolveLoser(msg: BattleEndMessage) {
    if (this.evolving) return;
    this.evolving = true;

    const warriors = this.gameLoop.getWarriors();

    // Determine loser index: if there's a winner, loser is the other one. On draw, evolve warrior[0].
    let loserIndex: number;
    if (msg.winner) {
      loserIndex = warriors.findIndex(w => w.id !== msg.winner);
      if (loserIndex === -1) loserIndex = 0;
    } else {
      loserIndex = 0;
    }

    const loser = warriors[loserIndex];
    const opponentIndex = loserIndex === 0 ? 1 : 0;
    const opponent = warriors[opponentIndex];
    const loserSource = this.warriorSources.get(loser.id) ?? this.warriorSources.get(loser.lineageId ?? '');

    if (!loserSource) {
      console.error(`No source found for warrior ${loser.name} (${loser.id})`);
      this.evolving = false;
      this.broadcast?.({
        type: 'evolutionError',
        warriorName: loser.name,
        error: 'No source code available for this warrior',
        willRetry: false,
      });
      setTimeout(() => this.restartBattle(), 2000);
      return;
    }

    const opponentSource = this.warriorSources.get(opponent.id) ?? this.warriorSources.get(opponent.lineageId ?? '') ?? '';

    // Broadcast evolution start
    this.broadcast?.({
      type: 'evolutionStart',
      warriorId: loser.id,
      warriorName: loser.name,
      generation: this.generation + 1,
    });

    const start = performance.now();

    try {
      const result = await evolveWarrior({
        warrior: loser,
        warriorSource: loserSource,
        battleResults: [{
          result: msg.winner === loser.id ? 'win' : msg.winner === null ? 'draw' : 'loss',
          finalStateText: '',
          totalCycles: msg.totalCycles,
          survivingProcesses: 0,
        }],
        opponents: [{ name: opponent.name, source: opponentSource }],
        generation: loser.generation ?? this.generation,
        client: this.client,
      });

      const durationMs = Math.round(performance.now() - start);

      // Record cost
      this.costTracker.record({
        client: result.cost.client,
        model: result.cost.model,
        usage: result.cost.usage,
        purpose: result.cost.purpose,
        durationMs: result.cost.durationMs,
      });

      if (result.success && result.warrior && result.cleanSource) {
        this.generation++;

        // Stamp the new warrior with a unique ID
        const newWarrior: Warrior = {
          ...result.warrior,
          id: `${result.warrior.id}-gen${this.generation}`,
        };

        // Store the new source
        this.warriorSources.set(newWarrior.id, result.cleanSource);

        // Replace in game loop
        this.gameLoop.replaceWarrior(loserIndex, newWarrior);

        const costSummary = this.costTracker.getSummary();

        this.broadcast?.({
          type: 'evolutionComplete',
          oldWarriorName: loser.name,
          newWarriorName: newWarrior.name,
          generation: this.generation,
          durationMs,
          costUsd: costSummary.totalEstimatedCostUsd,
        });

        console.log(`Evolution gen ${this.generation}: ${loser.name} → ${newWarrior.name} (${durationMs}ms, $${costSummary.totalEstimatedCostUsd.toFixed(4)})`);

        // Wait 2s then start next battle
        setTimeout(() => {
          this.evolving = false;
          this.restartBattle();
        }, 2000);
      } else {
        console.error(`Evolution failed: ${result.error}`);
        this.broadcast?.({
          type: 'evolutionError',
          warriorName: loser.name,
          error: result.error ?? 'Unknown error',
          willRetry: false,
        });

        setTimeout(() => {
          this.evolving = false;
          this.restartBattle();
        }, 2000);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error(`Evolution error: ${errorMsg}`);
      this.broadcast?.({
        type: 'evolutionError',
        warriorName: loser.name,
        error: errorMsg,
        willRetry: false,
      });

      setTimeout(() => {
        this.evolving = false;
        this.restartBattle();
      }, 2000);
    }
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
