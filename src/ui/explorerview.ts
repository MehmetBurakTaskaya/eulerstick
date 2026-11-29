import { ASYMPTOTE, meanCounts } from '../sim';
import { fixed, metres } from './format';
import { fitCanvas, niceStep, type Palette } from './theme';

export interface ExplorerPoint {
  target: number;
  mean: number;
  se: number;
}

const HEIGHT = 420;
const FULL = 10;
const ZOOM = 3;
const LEFT = 44;
const RIGHT = 16;
const TOP = 14;
const BOTTOM = 34;
const SAMPLES = 250;

/** Expected count against target, from the formulas, with simulated points on top. */
export class ExplorerView {
  private readonly targets: number[];
  private readonly values: number[];
  private points: ExplorerPoint[] = [];
  private target = 1;
  private zoomed = false;
  private hover: number | null = null;
  dirty = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly readout: HTMLElement,
  ) {
    this.targets = Array.from({ length: SAMPLES + 1 }, (_, i) => (FULL * i) / SAMPLES);
    // At a target of zero the first stick already passes, and the count is 1.
    this.values = [1, ...meanCounts(this.targets.slice(1))];

    const move = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const t = ((event.clientX - rect.left - LEFT) / (rect.width - LEFT - RIGHT)) * this.span();
      this.hover = t > 0 && t <= this.span() ? t : null;
      this.dirty = true;
      this.updateReadout();
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointerleave', () => {
      this.hover = null;
      this.dirty = true;
      this.updateReadout();
    });
  }

  private span(): number {
    return this.zoomed ? ZOOM : FULL;
  }

  setZoom(zoomed: boolean): void {
    this.zoomed = zoomed;
    this.dirty = true;
  }

  /** A new target or seed: the marker moves and the simulated points start over. */
  restart(target: number): void {
    this.points = [];
    this.target = target;
    this.dirty = true;
    this.updateReadout();
  }

  addPoint(point: ExplorerPoint): void {
    this.points.push(point);
    this.dirty = true;
  }

  private updateReadout(): void {
    const t = this.hover ?? this.target;
    const exact = meanCounts([t])[0];
    const gap = exact - (ASYMPTOTE.slope * t + ASYMPTOTE.intercept);
    const size = Math.abs(gap);
    const where =
      size < 1e-9
        ? 'on the line 2t + 2/3'
        : `${size < 0.0005 ? size.toExponential(1) : fixed(size, 4)} ${gap > 0 ? 'above' : 'below'} the line 2t + 2/3`;
    this.readout.innerHTML =
      `<span>${this.hover === null ? 'At the current target of' : 'Target'} ${fixed(t, 2)} m:</span>` +
      `<span>${fixed(exact, 4)} sticks, ${where}</span>` +
      (t <= 1 ? `<span>e to the power ${fixed(t, 2)}</span>` : '');
  }

  draw(palette: Palette): void {
    this.dirty = false;
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const height = Math.min(HEIGHT, Math.max(280, width * 0.62));
    const ctx = fitCanvas(this.canvas, width, height);
    ctx.clearRect(0, 0, width, height);
    const plotW = width - LEFT - RIGHT;
    const plotH = height - TOP - BOTTOM;
    const span = this.span();
    const line = (t: number) => ASYMPTOTE.slope * t + ASYMPTOTE.intercept;

    const yMax = line(span) * 1.05;
    const x = (t: number) => LEFT + (t / span) * plotW;
    const y = (v: number) => TOP + (1 - v / yMax) * plotH;

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yStep = niceStep(yMax, 6);
    for (let v = 0; v <= yMax + 1e-9; v += yStep) {
      const py = Math.round(y(v)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(LEFT, py);
      ctx.lineTo(LEFT + plotW, py);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(String(Number(v.toFixed(2))), LEFT - 6, py);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xStep = this.zoomed ? 0.5 : width < 520 ? 2 : 1;
    for (let t = 0; t <= span + 1e-9; t += xStep) {
      const px = Math.round(x(t)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(px, TOP);
      ctx.lineTo(px, TOP + plotH);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(String(Number(t.toFixed(1))), px, TOP + plotH + 7);
    }
    ctx.fillText('target, m', LEFT + plotW / 2, TOP + plotH + 20);

    ctx.save();
    ctx.beginPath();
    ctx.rect(LEFT, TOP, plotW, plotH);
    ctx.clip();

    // The target the lanes above are running at.
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x(this.target), TOP);
    ctx.lineTo(x(this.target), TOP + plotH);
    ctx.stroke();

    // The straight line the curve settles onto.
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x(0), y(line(0)));
    ctx.lineTo(x(span), y(line(span)));
    ctx.stroke();

    // The exponential it follows up to one metre, carried on to show where they part.
    ctx.strokeStyle = palette.muted;
    ctx.setLineDash([1.5, 3]);
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const t = 1 + ((span - 1) * k) / 120;
      const v = Math.exp(t);
      if (k === 0) ctx.moveTo(x(t), y(v));
      else ctx.lineTo(x(t), y(v));
      if (v > yMax * 1.2) break;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.targets.forEach((t, k) => {
      if (k === 0) ctx.moveTo(x(t), y(this.values[k]));
      else ctx.lineTo(x(t), y(this.values[k]));
    });
    ctx.stroke();

    for (const point of this.points) {
      if (point.target > span + 1e-9) continue;
      ctx.fillStyle = palette.surface;
      ctx.strokeStyle = palette.lanes[0];
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(x(point.target), y(point.mean), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.hover !== null) {
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x(this.hover)) + 0.5, TOP);
      ctx.lineTo(Math.round(x(this.hover)) + 0.5, TOP + plotH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textBaseline = 'top';
    if (this.target <= span) {
      const flip = this.target > span * 0.85;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillText(`now ${metres(this.target)}`, x(this.target) + (flip ? -5 : 5), TOP + 3);
    }
    ctx.fillStyle = palette.accent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('2t + 2/3', x(span * 0.97), y(line(span * 0.97)) + 10);

    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LEFT + 0.5, TOP);
    ctx.lineTo(LEFT + 0.5, TOP + plotH + 0.5);
    ctx.lineTo(LEFT + plotW, TOP + plotH + 0.5);
    ctx.stroke();
  }
}
