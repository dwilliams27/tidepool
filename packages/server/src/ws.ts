import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import { GameLoop, type ServerMessage } from './game-loop.js';

interface ClientCommand {
  type: 'start' | 'pause' | 'step' | 'reset' | 'speed';
  cyclesPerSecond?: number;
}

export function setupWebSocket(server: Server, gameLoop: GameLoop) {
  const wss = new WebSocketServer({ server });
  const clients = new Set<WebSocket>();

  function broadcast(msg: ServerMessage) {
    const data = JSON.stringify(msg);
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }

  gameLoop.subscribe(broadcast);

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    clients.add(ws);

    // Send hello with current config
    ws.send(JSON.stringify(gameLoop.getHelloMessage()));

    ws.on('message', (raw: Buffer) => {
      try {
        const cmd: ClientCommand = JSON.parse(raw.toString());
        switch (cmd.type) {
          case 'start':
            gameLoop.start();
            break;
          case 'pause':
            gameLoop.pause();
            break;
          case 'step':
            gameLoop.step();
            break;
          case 'reset':
            gameLoop.reset();
            break;
          case 'speed':
            if (typeof cmd.cyclesPerSecond === 'number') {
              gameLoop.setSpeed(cmd.cyclesPerSecond);
            }
            break;
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
    });
  });

  return wss;
}
