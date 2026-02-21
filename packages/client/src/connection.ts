export interface HelloMessage {
  type: 'hello';
  coreSize: number;
  gridWidth: number;
  gridHeight: number;
  warriors: { id: string; name: string; colorIndex: number }[];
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

export interface ConnectionCallbacks {
  onHello: (msg: HelloMessage) => void;
  onFrame: (msg: FrameMessage) => void;
  onBattleEnd: (msg: BattleEndMessage) => void;
  onEvolutionStart?: (msg: EvolutionStartMessage) => void;
  onEvolutionComplete?: (msg: EvolutionCompleteMessage) => void;
  onEvolutionError?: (msg: EvolutionErrorMessage) => void;
}

export class Connection {
  private ws: WebSocket | null = null;
  private callbacks: ConnectionCallbacks;

  constructor(callbacks: ConnectionCallbacks) {
    this.callbacks = callbacks;
  }

  connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${protocol}//${location.host}`);

    this.ws.onmessage = (event) => {
      const msg: ServerMessage = JSON.parse(event.data as string);
      switch (msg.type) {
        case 'hello':
          this.callbacks.onHello(msg);
          break;
        case 'frame':
          this.callbacks.onFrame(msg);
          break;
        case 'battleEnd':
          this.callbacks.onBattleEnd(msg);
          break;
        case 'evolutionStart':
          this.callbacks.onEvolutionStart?.(msg);
          break;
        case 'evolutionComplete':
          this.callbacks.onEvolutionComplete?.(msg);
          break;
        case 'evolutionError':
          this.callbacks.onEvolutionError?.(msg);
          break;
      }
    };

    this.ws.onclose = () => {
      setTimeout(() => this.connect(), 2000);
    };
  }

  send(cmd: { type: string; [key: string]: unknown }) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(cmd));
    }
  }
}
