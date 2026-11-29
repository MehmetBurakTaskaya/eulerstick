import { matchingDigits } from '../sim';
import { compact, fixed, int } from './format';
import { fitCanvas, niceStep, withAlpha, type Palette } from './theme';

const HEIGHT = 320;
/** Standard deviation of the count at a 1 m target: √(3e − e²). */
export const CLASSIC_SD = Math.sqrt(3 * Math.E - Math.E * Math.E);
const SHOWN_DECIMALS = 9;
/** Powers of ten of runs across the chart: over that stretch the band narrows tenfold. */
const DECADES = 2;

/** The estimate of e from the worker's runs, drawn inside the band it is expected to keep to. */
export class DigitsView {
  private runs = 0;
  private sumCount = 0;
  private sumCount2 = 0;
  private readonly at: number[] = [];
  private readonly value: number[] = [];
  dirty = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly cells: {
      estimate: HTMLElement;
      runs: HTMLElement;
      se: HTMLElement;
      error: HTMLElement;
      right: HTMLElement;
    },
  ) {}

  get total(): number {
    return this.runs;
  }

  get estimate(): number {
    return this.runs > 0 ? this.sumCount / this.runs : NaN;
  }

  reset(): void {
    this.runs = 0;
    this.sumCount = 0;
    this.sumCount2 = 0;
    this.at.length = 0;
    this.value.length = 0;
    this.dirty = true;
    this.updateText();
  }

  add(runs: number, sumCount: number, sumCount2: number): void {
    this.runs += runs;
    this.sumCount += sumCount;
    this.sumCount2 += sumCount2;
    this.at.push(this.runs);
    this.value.push(this.estimate);
    this.dirty = true;
    this.updateText();
  }

  private updateText(): void {
    const { cells } = this;
    if (this.runs === 0) {
      cells.estimate.textContent = '–';
      cells.runs.textContent = '0';
      cells.se.textContent = '–';
      cells.error.textContent = '–';
      cells.right.textContent = '–';
      return;
    }
    const estimate = this.estimate;
    const variance = (this.sumCount2 - this.runs * estimate * estimate) / (this.runs - 1);
    const right = matchingDigits(estimate, Math.E);
    const text = estimate.toFixed(SHOWN_DECIMALS);
    // Digits before the first mismatch, then the rest greyed out. The decimal point is not a
    // digit, so one more character is kept once the count is past it.
    const keep = right === 0 ? 0 : right + 1;
    cells.estimate.innerHTML = `${text.slice(0, keep)}<s>${text.slice(keep)}</s>`;
    cells.runs.textContent = int(this.runs);
    cells.se.textContent = fixed(Math.sqrt(variance / this.runs), 6);
    cells.error.textContent = fixed(Math.abs(estimate - Math.E), 6);
    cells.right.textContent = `${right} of 2.71828182…`;
  }

  draw(palette: Palette): void {
    this.dirty = false;
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(this.canvas, width, HEIGHT);
    ctx.clearRect(0, 0, width, HEIGHT);
    const left = 70;
    const right = 28;
    const top = 14;
    const bottom = 34;
    const plotW = width - left - right;
    const plotH = HEIGHT - top - bottom;

    // The window ends at the next power of ten and reaches back a hundredfold, so both axes
    // change only when the run count passes a power of ten, not with every batch.
    const xHi = Math.max(5, Math.ceil(Math.log10(Math.max(this.runs, 1)) - 1e-9));
    const xLo = xHi - DECADES;
    const band = (n: number) => (2 * CLASSIC_SD) / Math.sqrt(n);
    const widest = band(10 ** xLo);
    const yStep = niceStep(2.3 * widest, 5);
    const half = Math.ceil((1.12 * widest) / yStep) * yStep;
    const decimals = Math.max(0, -Math.floor(Math.log10(yStep) + 1e-9));
    const x = (n: number) => left + ((Math.log10(n) - xLo) / DECADES) * plotW;
    const y = (v: number) => top + ((Math.E + half - v) / (2 * half)) * plotH;

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    // Ticks sit at round numbers, which e is not, so they are counted from a round start.
    const firstTick = Math.ceil((Math.E - half) / yStep) * yStep;
    for (let v = firstTick; v <= Math.E + half + 1e-12; v += yStep) {
      const py = Math.round(y(v)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(v.toFixed(decimals), left - 6, py);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let d = xLo; d <= xHi; d++) {
      const px = Math.round(x(10 ** d)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, top + plotH);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(compact(10 ** d), px, top + plotH + 7);
    }
    ctx.fillText('runs', left + plotW / 2, top + plotH + 20);

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotW, plotH);
    ctx.clip();

    // Where the estimate should be about nineteen times in twenty.
    ctx.fillStyle = withAlpha(palette.accent, 0.16);
    ctx.beginPath();
    const steps = 60;
    for (let k = 0; k <= steps; k++) {
      const n = 10 ** (xLo + (DECADES * k) / steps);
      if (k === 0) ctx.moveTo(x(n), y(Math.E + band(n)));
      else ctx.lineTo(x(n), y(Math.E + band(n)));
    }
    for (let k = steps; k >= 0; k--) {
      const n = 10 ** (xLo + (DECADES * k) / steps);
      ctx.lineTo(x(n), y(Math.E - band(n)));
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, y(Math.E));
    ctx.lineTo(left + plotW, y(Math.E));
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.at.length > 0) {
      const clampY = (v: number) => y(Math.max(Math.E - 2 * half, Math.min(Math.E + 2 * half, v)));
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < this.at.length; k++) {
        // One point before the window is kept so the line enters from the left edge.
        if (k + 1 < this.at.length && this.at[k + 1] < 10 ** xLo) continue;
        const px = x(this.at[k]);
        if (!started) ctx.moveTo(px, clampY(this.value[k]));
        else ctx.lineTo(px, clampY(this.value[k]));
        started = true;
      }
      ctx.stroke();
      const last = this.at.length - 1;
      ctx.fillStyle = palette.ink;
      ctx.beginPath();
      ctx.arc(x(this.at[last]), clampY(this.value[last]), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = palette.accent;
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.strokeStyle = palette.surface;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText('e = 2.71828…', left + plotW - 6, y(Math.E) - 5);
    ctx.fillText('e = 2.71828…', left + plotW - 6, y(Math.E) - 5);
  }
}
