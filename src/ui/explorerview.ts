import { asymptote, isLattice, meanCounts, type Dist } from '../sim';
import { fixed, metres } from './format';
import { fitCanvas, niceStep, withAlpha, type Palette } from './theme';

export interface ExplorerPoint {
  target: number;
  mean: number;
  se: number;
}

interface Curve {
  dist: Dist;
  /** The lane whose colour the curve takes. */
  lane: number;
  targets: number[];
  values: number[];
  /** Lattice distributions give a staircase, drawn with flat treads. */
  steps: boolean;
}

const HEIGHT = 420;
const FULL = 10;
const ZOOM = 3;
const LEFT = 44;
const RIGHT = 16;
const TOP = 14;
const BOTTOM = 34;

function curveFor(dist: Dist, lane: number): Curve {
  const steps = isLattice(dist);
  const count = steps ? 1000 : 250;
  const targets = Array.from({ length: count + 1 }, (_, i) => (FULL * i) / count);
  // At zero the first stick already passes; asking for a hair above keeps that out of the
  // tie rule's way.
  targets[0] = 1e-6;
  return { dist, lane, targets, values: meanCounts(dist, targets), steps };
}

/** Expected count against target for the three lanes, with simulated points on top. */
export class ExplorerView {
  private curves: Curve[] = [];
  private points: ExplorerPoint[][] = [[], [], []];
  private target = 1;
  private zoomed = false;
  private hover: number | null = null;
  dirty = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly readout: HTMLElement,
  ) {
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

  /** One curve per distinct distribution; `lanes` says which lane each one is coloured as. */
  setLanes(dists: Dist[], lanes: number[], target: number): void {
    this.curves = dists.map((dist, k) => curveFor(dist, lanes[k]));
    this.points = dists.map(() => []);
    this.target = target;
    this.dirty = true;
    this.updateReadout();
  }

  addPoint(curve: number, point: ExplorerPoint): void {
    this.points[curve]?.push(point);
    this.dirty = true;
  }

  private updateReadout(): void {
    if (this.curves.length === 0) return;
    const t = this.hover ?? this.target;
    const exact = this.curves.map((curve) => meanCounts(curve.dist, [t])[0]);
    const parts = this.curves.map((curve, i) => {
      const lane = curve.lane + 1;
      const line = asymptote(curve.dist);
      const gap = exact[i] - (line.slope * t + line.intercept);
      const size = Math.abs(gap);
      const tail = isLattice(curve.dist)
        ? ''
        : size < 1e-9
          ? ', on its line'
          : `, ${size < 0.0005 ? size.toExponential(1) : fixed(size, 4)} ${gap > 0 ? 'above' : 'below'} its line`;
      return `<span><i style="background: var(--lane-${lane})"></i>${fixed(exact[i], 4)} sticks${tail}</span>`;
    });
    this.readout.innerHTML =
      `<span>${this.hover === null ? 'At the current target of' : 'Target'} ${fixed(t, 2)} m:</span>` +
      parts.join('');
  }

  draw(palette: Palette): void {
    this.dirty = false;
    const width = this.canvas.clientWidth;
    if (width === 0 || this.curves.length === 0) return;
    const height = Math.min(HEIGHT, Math.max(280, width * 0.62));
    const ctx = fitCanvas(this.canvas, width, height);
    ctx.clearRect(0, 0, width, height);
    const plotW = width - LEFT - RIGHT;
    const plotH = height - TOP - BOTTOM;
    const span = this.span();

    let yMax = 0;
    for (const curve of this.curves) {
      curve.targets.forEach((t, k) => {
        if (t <= span + 1e-9) yMax = Math.max(yMax, curve.values[k]);
      });
    }
    yMax *= 1.05;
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
    ctx.fillText('target length, m', LEFT + plotW / 2, TOP + plotH + 20);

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
    ctx.setLineDash([]);

    this.curves.forEach((curve) => {
      const colour = palette.lanes[curve.lane];
      const { dist } = curve;

      if (!curve.steps) {
        const line = asymptote(dist);
        ctx.strokeStyle = withAlpha(colour, 0.75);
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x(0), y(line.intercept));
        ctx.lineTo(x(span), y(line.slope * span + line.intercept));
        ctx.stroke();
      }
      if (dist.kind === 'uniform') {
        // The exponential it follows up to the longest stick, carried on to show the parting.
        ctx.strokeStyle = withAlpha(colour, 0.75);
        ctx.lineWidth = 1.25;
        ctx.setLineDash([1.5, 3]);
        ctx.beginPath();
        for (let k = 0; k <= 120; k++) {
          const t = dist.max + ((span - dist.max) * k) / 120;
          if (t > span) break;
          const v = Math.exp(t / dist.max);
          if (k === 0) ctx.moveTo(x(t), y(v));
          else ctx.lineTo(x(t), y(v));
          if (v > yMax * 1.2) break;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      curve.targets.forEach((t, k) => {
        const px = x(k === 0 ? 0 : t);
        const py = y(curve.values[k]);
        if (k === 0) ctx.moveTo(px, py);
        else if (curve.steps) {
          ctx.lineTo(px, y(curve.values[k - 1]));
          ctx.lineTo(px, py);
        } else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });

    this.points.forEach((points, i) => {
      for (const point of points) {
        if (point.target > span + 1e-9) continue;
        ctx.fillStyle = palette.surface;
        ctx.strokeStyle = palette.lanes[this.curves[i].lane];
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.arc(x(point.target), y(point.mean), 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    if (this.hover !== null) {
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x(this.hover)) + 0.5, TOP);
      ctx.lineTo(Math.round(x(this.hover)) + 0.5, TOP + plotH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = palette.ink;
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textAlign = this.target > span * 0.85 ? 'right' : 'left';
    ctx.textBaseline = 'top';
    if (this.target <= span) {
      const dx = this.target > span * 0.85 ? -5 : 5;
      ctx.fillText(`now ${metres(this.target)}`, x(this.target) + dx, TOP + 3);
    }

    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LEFT + 0.5, TOP);
    ctx.lineTo(LEFT + 0.5, TOP + plotH + 0.5);
    ctx.lineTo(LEFT + plotW, TOP + plotH + 0.5);
    ctx.stroke();
  }
}
