import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import type { ServerMessage } from './game-loop.js';
import type { EcoLoop } from './eco-loop.js';

interface ClientCommand {
  type: 'start' | 'pause' | 'step' | 'reset' | 'speed' | 'mode';
  cyclesPerSecond?: number;
  mode?: 'manual' | 'auto';
}

export function setupWebSocket(server: Server, ecoLoop: EcoLoop) {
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

  ecoLoop.subscribe(broadcast);

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    clients.add(ws);

    // Send hello with current config
    ws.send(JSON.stringify(ecoLoop.getHelloMessage()));

    ws.on('message', (raw: Buffer) => {
      try {
        const cmd: ClientCommand = JSON.parse(raw.toString());
        switch (cmd.type) {
          case 'start':
            ecoLoop.gameLoop.start();
            break;
          case 'pause':
            ecoLoop.gameLoop.pause();
            break;
          case 'step':
            ecoLoop.gameLoop.step();
            break;
          case 'reset':
            ecoLoop.gameLoop.reset();
            break;
          case 'speed':
            if (typeof cmd.cyclesPerSecond === 'number') {
              ecoLoop.gameLoop.setSpeed(cmd.cyclesPerSecond);
            }
            break;
          case 'mode':
            if (cmd.mode === 'manual' || cmd.mode === 'auto') {
              ecoLoop.setMode(cmd.mode);
              // Broadcast updated hello so all clients see the mode change
              broadcast(ecoLoop.getHelloMessage());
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
