import {
  Connection,
  type HelloMessage,
  type FrameMessage,
  type BattleEndMessage,
  type EvolutionStartMessage,
  type EvolutionCompleteMessage,
  type EvolutionErrorMessage,
} from './connection.js';
import { Renderer } from './renderer.js';
import { Controls } from './controls.js';

const canvas = document.getElementById('grid') as HTMLCanvasElement;
const warriorList = document.getElementById('warrior-list')!;
const cycleDisplay = document.getElementById('cycle-display')!;
const statusDisplay = document.getElementById('status-display')!;
const generationDisplay = document.getElementById('generation-display')!;
const evolutionStatus = document.getElementById('evolution-status')!;
const battleHistory = document.getElementById('battle-history')!;
const costDisplay = document.getElementById('cost-display')!;

const renderer = new Renderer(canvas);

// Warrior info from hello message
let warriors: HelloMessage['warriors'] = [];
let warriorNames = new Map<string, string>();
let totalCostUsd = 0;

interface HistoryEntry {
  generation: number;
  winnerName: string | null;
  cycles: number;
}
const history: HistoryEntry[] = [];

const connection = new Connection({
  onHello(msg: HelloMessage) {
    warriors = msg.warriors;
    warriorNames = new Map(msg.warriors.map(w => [w.id, w.name]));
    renderer.configure(msg.gridWidth, msg.gridHeight);
    updateWarriorList([]);
    statusDisplay.textContent = '';
    statusDisplay.className = '';
    generationDisplay.textContent = `Gen ${msg.generation}`;
    controls.setMode(msg.mode);
  },

  onFrame(msg: FrameMessage) {
    renderer.render(msg.cells, msg.owners, msg.processes, warriors);
    cycleDisplay.textContent = `Cycle: ${msg.cycle}`;
    updateWarriorList(msg.alive, msg.processes);
  },

  onBattleEnd(msg: BattleEndMessage) {
    const winnerName = msg.winner ? (warriorNames.get(msg.winner) ?? msg.winner) : null;

    if (msg.winner) {
      statusDisplay.textContent = `${winnerName} wins! (${msg.totalCycles} cycles)`;
      statusDisplay.className = 'winner';
    } else {
      statusDisplay.textContent = `Draw (${msg.totalCycles} cycles)`;
      statusDisplay.className = 'draw';
    }

    history.push({ generation: history.length, winnerName, cycles: msg.totalCycles });
    renderHistory();
  },

  onEvolutionStart(msg: EvolutionStartMessage) {
    evolutionStatus.textContent = `Evolving ${msg.warriorName}...`;
    evolutionStatus.className = 'evolving';
    generationDisplay.textContent = `Gen ${msg.generation}`;
  },

  onEvolutionComplete(msg: EvolutionCompleteMessage) {
    evolutionStatus.textContent = `${msg.oldWarriorName} → ${msg.newWarriorName}`;
    evolutionStatus.className = 'evolved';
    generationDisplay.textContent = `Gen ${msg.generation}`;
    totalCostUsd = msg.costUsd;
    costDisplay.textContent = `Cost: $${totalCostUsd.toFixed(4)}`;
  },

  onEvolutionError(msg: EvolutionErrorMessage) {
    evolutionStatus.textContent = `Failed: ${msg.error}`;
    evolutionStatus.className = 'error';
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

function renderHistory() {
  const recent = history.slice(-10);
  battleHistory.innerHTML = recent.map(h => {
    const cls = h.winnerName ? 'win' : 'draw';
    const text = h.winnerName ? `${h.winnerName} won` : 'Draw';
    return `<div class="history-entry ${cls}">${text} (${h.cycles}c)</div>`;
  }).join('');
  // Auto-scroll to bottom
  battleHistory.scrollTop = battleHistory.scrollHeight;
}

// Handle resize
let resizeTimeout: number;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = window.setTimeout(() => renderer.resize(), 100);
});

// Initialize
const controls = new Controls(connection);
connection.connect();
