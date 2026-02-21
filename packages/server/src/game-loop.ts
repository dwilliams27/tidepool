import {
  type Warrior,
  type CoreState,
  Opcode,
  initializeCore,
  executeCycle,
} from '@tidepool/vm';

const CORE_SIZE = 8000;
const MAX_CYCLES = 80000;
const GRID_WIDTH = 100;
const GRID_HEIGHT = 80;

// Cell character map: opcode → display char
const OPCODE_CHAR: Record<number, string> = {
  [Opcode.DAT]: '#',
  [Opcode.MOV]: 'M',
  [Opcode.ADD]: 'A',
  [Opcode.SUB]: 'U',
  [Opcode.JMP]: 'J',
  [Opcode.JMZ]: 'Z',
  [Opcode.JMN]: 'N',
  [Opcode.DJN]: 'D',
  [Opcode.CMP]: 'C',
  [Opcode.SEQ]: 'C',
  [Opcode.SNE]: 'E',
  [Opcode.SLT]: 'L',
  [Opcode.SPL]: 'P',
  [Opcode.NOP]: '-',
};

export interface WarriorInfo {
  id: string;
  name: string;
  colorIndex: number;
}

export interface HelloMessage {
  type: 'hello';
  coreSize: number;
  gridWidth: number;
  gridHeight: number;
  warriors: WarriorInfo[];
  generation: number;
  mode: 'manual' | 'auto';
}

export interface FrameMessage {
  type: 'frame';
  cells: string;
  owners: string;
  processes: Record<string, number[]>;
  cycle: number;
  status: 'running' | 'paused' | 'finished';
  alive: string[];
}

export interface BattleEndMessage {
  type: 'battleEnd';
  winner: string | null;
  survivors: string[];
  totalCycles: number;
}

export interface EvolutionStartMessage {
  type: 'evolutionStart';
  warriorId: string;
  warriorName: string;
  generation: number;
}

export interface EvolutionCompleteMessage {
  type: 'evolutionComplete';
  oldWarriorName: string;
  newWarriorName: string;
  generation: number;
  durationMs: number;
  costUsd: number;
}

export interface EvolutionErrorMessage {
  type: 'evolutionError';
  warriorName: string;
  error: string;
  willRetry: boolean;
}

export type ServerMessage =
  | HelloMessage
  | FrameMessage
  | BattleEndMessage
  | EvolutionStartMessage
  | EvolutionCompleteMessage
  | EvolutionErrorMessage;

export class GameLoop {
  private warriors: Warrior[];
  private state: CoreState | null = null;
  private status: 'paused' | 'running' | 'finished' = 'paused';
  private cyclesPerSecond = 100;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private onFrame: ((msg: ServerMessage) => void) | null = null;
  private warriorInfos: WarriorInfo[];

  constructor(warriors: Warrior[]) {
    this.warriors = warriors;
    this.warriorInfos = warriors.map((w, i) => ({
      id: w.id,
      name: w.name,
      colorIndex: i,
    }));
    this.reset();
  }

  getHelloMessage(generation: number = 0, mode: 'manual' | 'auto' = 'manual'): HelloMessage {
    return {
      type: 'hello',
      coreSize: CORE_SIZE,
      gridWidth: GRID_WIDTH,
      gridHeight: GRID_HEIGHT,
      warriors: this.warriorInfos,
      generation,
      mode,
    };
  }

  getWarriors(): Warrior[] {
    return this.warriors;
  }

  getState(): CoreState | null {
    return this.state;
  }

  replaceWarrior(index: number, warrior: Warrior) {
    this.warriors[index] = warrior;
    this.warriorInfos[index] = {
      id: warrior.id,
      name: warrior.name,
      colorIndex: index,
    };
  }

  subscribe(cb: (msg: ServerMessage) => void) {
    this.onFrame = cb;
  }

  unsubscribe() {
    this.onFrame = null;
  }

  reset() {
    this.stop();
    const spacing = Math.floor(CORE_SIZE / this.warriors.length);
    const placements = this.warriors.map((warrior, i) => ({
      warrior,
      startPosition: i * spacing,
    }));
    this.state = initializeCore(CORE_SIZE, placements, MAX_CYCLES);
    this.status = 'paused';
    this.emitFrame();
  }

  start() {
    if (this.status === 'finished') return;
    this.status = 'running';
    this.scheduleInterval();
  }

  pause() {
    this.status = 'paused';
    this.clearInterval();
    this.emitFrame();
  }

  step() {
    if (this.status === 'finished' || !this.state) return;
    this.status = 'paused';
    this.clearInterval();
    this.runCycles(1);
    this.emitFrame();
  }

  setSpeed(cps: number) {
    this.cyclesPerSecond = Math.max(1, Math.min(10000, cps));
    if (this.status === 'running') {
      this.clearInterval();
      this.scheduleInterval();
    }
  }

  stop() {
    this.clearInterval();
    this.status = 'paused';
  }

  private scheduleInterval() {
    this.clearInterval();
    const FRAME_RATE = 30;
    const interval = 1000 / FRAME_RATE;
    const cyclesPerFrame = Math.max(1, Math.round(this.cyclesPerSecond / FRAME_RATE));

    this.intervalId = setInterval(() => {
      if (this.status !== 'running') return;
      this.runCycles(cyclesPerFrame);
      this.emitFrame();
    }, interval);
  }

  private clearInterval() {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private runCycles(count: number) {
    if (!this.state || this.status === 'finished') return;

    for (let i = 0; i < count; i++) {
      if (this.state.livingWarriors.length <= 1 || this.state.cycle >= this.state.maxCycles) {
        this.status = 'finished';
        const winner = this.state.livingWarriors.length === 1 ? this.state.livingWarriors[0] : null;
        this.onFrame?.({
          type: 'battleEnd',
          winner,
          survivors: [...this.state.livingWarriors],
          totalCycles: this.state.cycle,
        });
        this.clearInterval();
        return;
      }
      executeCycle(this.state);
    }
  }

  private emitFrame() {
    if (!this.state || !this.onFrame) return;

    const { memory, ownership, coreSize, processes, livingWarriors } = this.state;

    // Build cells string
    let cells = '';
    for (let i = 0; i < coreSize; i++) {
      const inst = memory[i];
      if (inst.opcode === Opcode.DAT && inst.aValue === 0 && inst.bValue === 0 && ownership[i] === null) {
        cells += '.';
      } else {
        cells += OPCODE_CHAR[inst.opcode] ?? '?';
      }
    }

    // Build owners string
    const warriorIndexMap = new Map<string, number>();
    this.warriorInfos.forEach((w, i) => warriorIndexMap.set(w.id, i));

    let owners = '';
    for (let i = 0; i < coreSize; i++) {
      const ownerId = ownership[i];
      if (ownerId === null) {
        owners += '.';
      } else {
        owners += String(warriorIndexMap.get(ownerId) ?? '.');
      }
    }

    // Build processes map
    const procs: Record<string, number[]> = {};
    for (const wId of livingWarriors) {
      const queue = processes.get(wId);
      if (queue) procs[wId] = [...queue];
    }

    this.onFrame({
      type: 'frame',
      cells,
      owners,
      processes: procs,
      cycle: this.state.cycle,
      status: this.status,
      alive: [...livingWarriors],
    });
  }
}
