// Warrior colors: cyan, magenta, yellow, green
const WARRIOR_COLORS = [
  '#00cccc', // cyan
  '#cc44cc', // magenta
  '#cccc00', // yellow
  '#44cc44', // green
];

const WARRIOR_BRIGHT = [
  '#00ffff',
  '#ff66ff',
  '#ffff44',
  '#66ff66',
];

const EMPTY_COLOR = '#1a1a1a';
const UNOWNED_COLOR = '#444444';

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gridWidth = 100;
  private gridHeight = 80;
  private cellW = 0;
  private cellH = 0;
  private prevCells = '';
  private prevOwners = '';
  private prevProcessSet = new Set<number>();
  private charMap = new Map<string, Map<string, ImageBitmap | null>>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  configure(gridWidth: number, gridHeight: number) {
    this.gridWidth = gridWidth;
    this.gridHeight = gridHeight;
    this.prevCells = '';
    this.prevOwners = '';
    this.prevProcessSet = new Set();
    this.resize();
  }

  resize() {
    const wrap = this.canvas.parentElement!;
    const maxW = wrap.clientWidth - 16;
    const maxH = wrap.clientHeight - 16;

    // Calculate cell size to fit
    this.cellW = Math.floor(maxW / this.gridWidth);
    this.cellH = Math.floor(maxH / this.gridHeight);
    const cellSize = Math.max(2, Math.min(this.cellW, this.cellH));
    this.cellW = cellSize;
    this.cellH = cellSize;

    const dpr = window.devicePixelRatio || 1;
    const w = this.gridWidth * this.cellW;
    const h = this.gridHeight * this.cellH;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear cached state to force full redraw
    this.prevCells = '';
    this.prevOwners = '';
    this.prevProcessSet = new Set();
  }

  render(cells: string, owners: string, processes: Record<string, number[]>, warriorInfos: { id: string; colorIndex: number }[]) {
    const { ctx, gridWidth, cellW, cellH } = this;

    // Build process position set with warrior index
    const processPositions = new Map<number, number>(); // cell -> colorIndex
    for (const info of warriorInfos) {
      const pcs = processes[info.id];
      if (pcs) {
        for (const pc of pcs) {
          processPositions.set(pc, info.colorIndex);
        }
      }
    }

    const needsFullRedraw = this.prevCells === '' || this.prevOwners === '';

    if (needsFullRedraw) {
      // Full redraw
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, gridWidth * cellW, this.gridHeight * cellH);

      for (let i = 0; i < cells.length; i++) {
        const x = (i % gridWidth) * cellW;
        const y = Math.floor(i / gridWidth) * cellH;
        this.drawCell(x, y, cells[i], owners[i], processPositions.has(i) ? processPositions.get(i)! : -1);
      }
    } else {
      // Diff-based redraw
      for (let i = 0; i < cells.length; i++) {
        const cellChanged = cells[i] !== this.prevCells[i];
        const ownerChanged = owners[i] !== this.prevOwners[i];
        const wasProcess = this.prevProcessSet.has(i);
        const isProcess = processPositions.has(i);

        if (cellChanged || ownerChanged || wasProcess || isProcess) {
          const x = (i % gridWidth) * cellW;
          const y = Math.floor(i / gridWidth) * cellH;
          this.drawCell(x, y, cells[i], owners[i], isProcess ? processPositions.get(i)! : -1);
        }
      }
    }

    this.prevCells = cells;
    this.prevOwners = owners;
    this.prevProcessSet = new Set(processPositions.keys());
  }

  private drawCell(x: number, y: number, cell: string, owner: string, processColorIdx: number) {
    const { ctx, cellW, cellH } = this;

    // Background
    if (processColorIdx >= 0) {
      // Process highlight: bright background
      ctx.fillStyle = WARRIOR_BRIGHT[processColorIdx % WARRIOR_BRIGHT.length];
      ctx.fillRect(x, y, cellW, cellH);
      // Dark text for contrast
      if (cell !== '.') {
        ctx.fillStyle = '#000';
        ctx.font = `${Math.max(8, cellH - 2)}px Courier New`;
        ctx.fillText(cell, x + 1, y + cellH - 2);
      }
    } else if (cell === '.') {
      // Empty cell
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(x, y, cellW, cellH);
      // Subtle dot
      ctx.fillStyle = '#181818';
      ctx.fillRect(x + Math.floor(cellW / 2), y + Math.floor(cellH / 2), 1, 1);
    } else {
      // Owned cell
      const ownerIdx = owner === '.' ? -1 : parseInt(owner, 10);
      const color = ownerIdx >= 0 ? WARRIOR_COLORS[ownerIdx % WARRIOR_COLORS.length] : UNOWNED_COLOR;

      // Dark background tint
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(x, y, cellW, cellH);

      // Character in warrior color
      ctx.fillStyle = color;
      ctx.font = `${Math.max(8, cellH - 2)}px Courier New`;
      ctx.fillText(cell, x + 1, y + cellH - 2);
    }
  }
}
