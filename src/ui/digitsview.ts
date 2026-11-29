import { matchingDigits } from '../sim';
import { compact, fixed, int } from './format';
import { fitCanvas, withAlpha, type Palette } from './theme';

const HEIGHT = 300;
/** Standard deviation of the count for uniform sticks and a 1 m target: √(3e − e²). */
export const CLASSIC_SD = Math.sqrt(3 * Math.E - Math.E * Math.E);
const SHOWN_DECIMALS = 9;

/** The estimate of e from the worker's runs, and its error against the 1/√n law. */
export class DigitsView {
  private runs = 0;
  private sumCount = 0;
  private sumCount2 = 0;
  private readonly at: number[] = [];
  private readonly error: number[] = [];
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
    this.error.length = 0;
    this.dirty = true;
    this.updateText();
  }

  add(runs: number, sumCount: number, sumCount2: number): void {
    this.runs += runs;
    this.sumCount += sumCount;
    this.sumCount2 += sumCount2;
    this.at.push(this.runs);
    this.error.push(Math.abs(this.estimate - Math.E));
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
    const left = 64;
    const right = 28;
    const top = 14;
    const bottom = 34;
    const plotW = width - left - right;
    const plotH = HEIGHT - top - bottom;
    const xLo = 3;
    const xHi = Math.max(8, Math.ceil(Math.log10(Math.max(this.runs, 1)) - 1e-9));
    const yHi = 0;
    const yLo = -6;
    const x = (n: number) => left + ((Math.log10(n) - xLo) / (xHi - xLo)) * plotW;
    const y = (e: number) => top + ((yHi - Math.log10(Math.max(e, 1e-12))) / (yHi - yLo)) * plotH;

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let d = yLo; d <= yHi; d++) {
      const py = Math.round(top + ((yHi - d) / (yHi - yLo)) * plotH) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(d === 0 ? '1' : (10 ** d).toFixed(-d), left - 6, py);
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

    // Everything below two standard errors: where the error should be 19 times in 20.
    const a = 10 ** xLo;
    const b = 10 ** xHi;
    ctx.fillStyle = withAlpha(palette.accent, 0.13);
    ctx.beginPath();
    ctx.moveTo(x(a), y((2 * CLASSIC_SD) / Math.sqrt(a)));
    ctx.lineTo(x(b), y((2 * CLASSIC_SD) / Math.sqrt(b)));
    ctx.lineTo(x(b), top + plotH);
    ctx.lineTo(x(a), top + plotH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x(a), y(CLASSIC_SD / Math.sqrt(a)));
    ctx.lineTo(x(b), y(CLASSIC_SD / Math.sqrt(b)));
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.at.length > 0) {
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < this.at.length; k++) {
        if (this.at[k] < a) continue;
        const px = x(this.at[k]);
        const py = y(this.error[k]);
        if (!started) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        started = true;
      }
      ctx.stroke();
      const last = this.at.length - 1;
      ctx.fillStyle = palette.ink;
      ctx.beginPath();
      ctx.arc(x(this.at[last]), y(this.error[last]), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = palette.accent;
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('one standard error, 0.875 / √runs', x(a) + 8, y(CLASSIC_SD / Math.sqrt(a)) - 6);
    ctx.fillStyle = palette.ink;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'right';
    ctx.fillText('|estimate − e|', left + plotW - 6, top + 4);
  }
}
