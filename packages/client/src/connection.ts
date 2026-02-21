export interface HelloMessage {
  type: 'hello';
  coreSize: number;
  gridWidth: number;
  gridHeight: number;
  warriors: { id: string; name: string; colorIndex: number }[];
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

export type ServerMessage = HelloMessage | FrameMessage | BattleEndMessage;

export interface ConnectionCallbacks {
  onHello: (msg: HelloMessage) => void;
  onFrame: (msg: FrameMessage) => void;
  onBattleEnd: (msg: BattleEndMessage) => void;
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
