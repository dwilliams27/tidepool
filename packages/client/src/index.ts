import { Connection, type HelloMessage, type FrameMessage, type BattleEndMessage } from './connection.js';
import { Renderer } from './renderer.js';
import { Controls } from './controls.js';

const canvas = document.getElementById('grid') as HTMLCanvasElement;
const warriorList = document.getElementById('warrior-list')!;
const cycleDisplay = document.getElementById('cycle-display')!;
const statusDisplay = document.getElementById('status-display')!;

const renderer = new Renderer(canvas);

// Warrior info from hello message
let warriors: HelloMessage['warriors'] = [];
let warriorNames = new Map<string, string>();

const connection = new Connection({
  onHello(msg: HelloMessage) {
    warriors = msg.warriors;
    warriorNames = new Map(msg.warriors.map(w => [w.id, w.name]));
    renderer.configure(msg.gridWidth, msg.gridHeight);
    updateWarriorList([]);
    statusDisplay.textContent = '';
    statusDisplay.className = '';
  },

  onFrame(msg: FrameMessage) {
    renderer.render(msg.cells, msg.owners, msg.processes, warriors);
    cycleDisplay.textContent = `Cycle: ${msg.cycle}`;
    updateWarriorList(msg.alive, msg.processes);
  },

  onBattleEnd(msg: BattleEndMessage) {
    if (msg.winner) {
      const name = warriorNames.get(msg.winner) ?? msg.winner;
      statusDisplay.textContent = `${name} wins! (${msg.totalCycles} cycles)`;
      statusDisplay.className = 'winner';
    } else {
      statusDisplay.textContent = `Draw (${msg.totalCycles} cycles)`;
      statusDisplay.className = 'draw';
    }
  },
});

function updateWarriorList(alive: string[], processes?: Record<string, number[]>) {
  const COLORS = ['#00cccc', '#cc44cc', '#cccc00', '#44cc44'];
  warriorList.innerHTML = warriors.map(w => {
    const isAlive = alive.includes(w.id);
    const procCount = processes?.[w.id]?.length ?? 0;
    const color = COLORS[w.colorIndex % COLORS.length];
    return `<div class="warrior-entry${isAlive ? '' : ' dead'}" style="border-left-color:${color}">
      <div class="name" style="color:${color}">${w.name}</div>
      <div class="procs">${isAlive ? `${procCount} process${procCount !== 1 ? 'es' : ''}` : 'eliminated'}</div>
    </div>`;
  }).join('');
}

// Handle resize
let resizeTimeout: number;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = window.setTimeout(() => renderer.resize(), 100);
});

// Initialize
new Controls(connection);
connection.connect();
