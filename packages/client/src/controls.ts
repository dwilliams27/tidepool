import type { Connection } from './connection.js';

export class Controls {
  private connection: Connection;
  private speedSlider: HTMLInputElement;
  private speedDisplay: HTMLElement;
  private modeBtn: HTMLButtonElement;
  private currentMode: 'manual' | 'auto' = 'manual';

  constructor(connection: Connection) {
    this.connection = connection;
    this.speedSlider = document.getElementById('speed-slider') as HTMLInputElement;
    this.speedDisplay = document.getElementById('speed-display')!;
    this.modeBtn = document.getElementById('btn-mode') as HTMLButtonElement;
    this.bind();
  }

  setMode(mode: 'manual' | 'auto') {
    this.currentMode = mode;
    this.modeBtn.textContent = mode === 'auto' ? 'Auto-Evolving' : 'Manual';
    this.modeBtn.classList.toggle('active', mode === 'auto');
  }

  private bind() {
    document.getElementById('btn-start')!.addEventListener('click', () => {
      this.connection.send({ type: 'start' });
    });

    document.getElementById('btn-pause')!.addEventListener('click', () => {
      this.connection.send({ type: 'pause' });
    });

    document.getElementById('btn-step')!.addEventListener('click', () => {
      this.connection.send({ type: 'step' });
    });

    document.getElementById('btn-reset')!.addEventListener('click', () => {
      this.connection.send({ type: 'reset' });
    });

    this.modeBtn.addEventListener('click', () => {
      const newMode = this.currentMode === 'manual' ? 'auto' : 'manual';
      this.connection.send({ type: 'mode', mode: newMode });
    });

    this.speedSlider.addEventListener('input', () => {
      const cps = this.sliderToCps(parseFloat(this.speedSlider.value));
      this.speedDisplay.textContent = `${cps} c/s`;
      this.connection.send({ type: 'speed', cyclesPerSecond: cps });
    });

    // Set initial display
    this.speedDisplay.textContent = `${this.sliderToCps(parseFloat(this.speedSlider.value))} c/s`;
  }

  // Logarithmic mapping: slider 0-100 → 1-10000 c/s
  private sliderToCps(value: number): number {
    // 0 → 1, 50 → 100, 100 → 10000
    const exp = (value / 100) * 4; // 0 → 0, 1 → 4
    return Math.round(Math.pow(10, exp));
  }
}
