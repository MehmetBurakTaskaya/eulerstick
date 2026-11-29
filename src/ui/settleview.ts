import type { Dist, Summary, Theory, Track } from '../sim';
import { KIND_NAMES, compact, describe, fixed, nameCount } from './format';
import { fitCanvas, niceStep, withAlpha, type Palette } from './theme';

export interface SettleLane {
  /** What the lane is called on the page, such as "1,000 runs". */
  label: string;
  dist: Dist;
  track: Track;
  summary: Summary;
  theory: Theory;
}

interface Column {
  title: HTMLElement;
  trace: HTMLCanvasElement;
  bars: HTMLCanvasElement;
  cells: HTMLElement[];
}

const TRACE_H = 210;
const BARS_H = 180;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** The running average against the number of runs, and the histogram of the count. */
export class SettleView {
  private readonly columns: Column[] = [];

  constructor(grid: HTMLElement) {
    for (let i = 0; i < 3; i++) {
      const root = el('div');
      root.style.setProperty('--lane-colour', `var(--lane-${i + 1})`);
      const title = el('h3');
      const trace = el('canvas');
      trace.setAttribute('role', 'img');
      const bars = el('canvas');
      bars.setAttribute('role', 'img');
      const figures = el('dl', 'figures');
      const head = el('div', 'figures-head');
      head.append(
        el('dt', '', 'Sticks per run'),
        el('dd', '', 'These runs'),
        el('dd', '', 'Exact'),
      );
      figures.append(head);
      const cells: HTMLElement[] = [];
      for (const name of ['Average', 'Standard deviation', 'Standard error']) {
        const row = el('div');
        const a = el('dd');
        const b = el('dd');
        row.append(el('dt', '', name), a, b);
        figures.append(row);
        cells.push(a, b);
      }
      root.append(
        title,
        el('p', 'chart-caption', 'Running average, with the exact value ± 2 standard errors'),
        trace,
        el('p', 'chart-caption', 'Share of runs by count; the ticks are the exact probabilities'),
        bars,
        figures,
      );
      grid.append(root);
      this.columns.push({ title, trace, bars, cells });
    }
  }

  update(lanes: SettleLane[], palette: Palette): void {
    lanes.forEach((lane, i) => {
      const c = this.columns[i];
      const { summary, theory } = lane;
      c.title.innerHTML = '';
      c.title.append(lane.label);
      c.title.append(el('small', '', `${KIND_NAMES[lane.dist.kind]}: ${describe(lane.dist)}`));

      const sd = Math.sqrt(theory.varCount);
      const runs = summary.runs;
      const [avg, avgT, dev, devT, se, seT] = c.cells;
      avg.textContent = runs > 0 ? fixed(summary.meanCount, 4) : '–';
      avgT.textContent = nameCount(theory.meanCount);
      dev.textContent = runs > 1 ? fixed(Math.sqrt(summary.varCount), 4) : '–';
      devT.textContent = fixed(sd, 4);
      se.textContent = runs > 1 ? fixed(summary.seCount, 4) : '–';
      seT.textContent = runs > 0 ? fixed(sd / Math.sqrt(runs), 4) : '–';

      this.drawTrace(c.trace, lane, palette, palette.lanes[i]);
      this.drawBars(c.bars, lane, palette, palette.lanes[i]);
      c.trace.setAttribute(
        'aria-label',
        `Running average of lane ${i + 1}: ${fixed(summary.meanCount, 3)} after ${runs} runs, exact value ${fixed(theory.meanCount, 4)}`,
      );
      c.bars.setAttribute(
        'aria-label',
        `Histogram of the number of sticks per run in lane ${i + 1} with exact probabilities`,
      );
    });
  }

  private drawTrace(
    canvas: HTMLCanvasElement,
    lane: SettleLane,
    palette: Palette,
    colour: string,
  ): void {
    const width = canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(canvas, width, TRACE_H);
    ctx.clearRect(0, 0, width, TRACE_H);
    const left = 38;
    const right = 12;
    const top = 12;
    const bottom = 26;
    const plotW = width - left - right;
    const plotH = TRACE_H - top - bottom;
    const { theory, track } = lane;
    const mu = theory.meanCount;
    const sd = Math.sqrt(theory.varCount);
    const runs = track.tally.runs;

    const decades = Math.max(3, Math.ceil(Math.log10(Math.max(runs, 1)) - 1e-9));
    const x = (n: number) => left + (Math.log10(n) / decades) * plotW;
    const half = sd > 0 ? 2.5 * sd : 1;
    const yMin = mu - half;
    const yMax = mu + half;
    const y = (v: number) => top + ((yMax - v) / (yMax - yMin)) * plotH;

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;

    // Axes
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yStep = niceStep(yMax - yMin, 5);
    for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax + 1e-9; v += yStep) {
      const py = Math.round(y(v)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(String(Number(v.toFixed(4))), left - 6, py);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let d = 0; d <= decades; d++) {
      const px = Math.round(x(Math.pow(10, d))) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, top + plotH);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(compact(Math.pow(10, d)), px, top + plotH + 7);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotW, plotH);
    ctx.clip();

    // Two standard errors either side of the exact value.
    if (sd > 0) {
      ctx.fillStyle = withAlpha(palette.accent, 0.16);
      ctx.beginPath();
      const steps = 80;
      for (let k = 0; k <= steps; k++) {
        const n = Math.pow(10, (decades * k) / steps);
        const py = y(mu + (2 * sd) / Math.sqrt(n));
        if (k === 0) ctx.moveTo(x(n), py);
        else ctx.lineTo(x(n), py);
      }
      for (let k = steps; k >= 0; k--) {
        const n = Math.pow(10, (decades * k) / steps);
        ctx.lineTo(x(n), y(mu - (2 * sd) / Math.sqrt(n)));
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, y(mu));
    ctx.lineTo(left + plotW, y(mu));
    ctx.stroke();
    ctx.setLineDash([]);

    if (track.at.length > 0) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < track.at.length; k++) {
        const px = x(track.at[k]);
        const py = y(Math.min(yMax + half, Math.max(yMin - half, track.mean[k])));
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const now = track.tally.sumCount / runs;
      ctx.lineTo(x(runs), y(now));
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x(runs), y(Math.min(yMax, Math.max(yMin, now))), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = palette.accent;
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    // A halo in the background colour keeps the label readable where the trace runs under it.
    ctx.strokeStyle = palette.surface;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(nameCount(mu), left + plotW - 4, y(mu) - 4);
    ctx.fillText(nameCount(mu), left + plotW - 4, y(mu) - 4);
  }

  private drawBars(
    canvas: HTMLCanvasElement,
    lane: SettleLane,
    palette: Palette,
    colour: string,
  ): void {
    const width = canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(canvas, width, BARS_H);
    ctx.clearRect(0, 0, width, BARS_H);
    const left = 38;
    const right = 12;
    const top = 12;
    const bottom = 26;
    const plotW = width - left - right;
    const plotH = BARS_H - top - bottom;
    const { pmf } = lane.theory;
    const { hist, runs } = lane.track.tally;

    // The window covers every count with a chance of at least one in a thousand.
    let lo = 1;
    while (lo < pmf.length - 1 && pmf[lo] < 1e-3) lo++;
    let hi = pmf.length - 1;
    while (hi > lo && pmf[hi] < 1e-3) hi--;
    lo = Math.max(1, lo - 1);
    hi = Math.max(hi + 1, lo + 5);
    const bins = hi - lo + 1;

    let peak = 0;
    for (let n = lo; n <= hi; n++) {
      peak = Math.max(peak, pmf[n] ?? 0, runs > 0 ? hist[n] / runs : 0);
    }
    const yMax = Math.min(1, peak * 1.12) || 1;
    const y = (v: number) => top + (1 - v / yMax) * plotH;
    const slot = plotW / bins;
    const barW = Math.max(1, Math.min(slot - 2, slot * 0.78));

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yStep = niceStep(yMax, 4);
    for (let v = 0; v <= yMax + 1e-9; v += yStep) {
      const py = Math.round(y(v)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(left, py);
      ctx.lineTo(left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.fillText(`${Number((v * 100).toFixed(1))}%`, left - 6, py);
    }

    const labelEvery = Math.max(1, Math.ceil(bins / Math.max(1, Math.floor(plotW / 26))));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let n = lo; n <= hi; n++) {
      const cx = left + (n - lo + 0.5) * slot;
      if (runs > 0 && hist[n] > 0) {
        const h = (hist[n] / runs / yMax) * plotH;
        ctx.fillStyle = withAlpha(colour, 0.8);
        ctx.fillRect(cx - barW / 2, top + plotH - h, barW, h);
      }
      const p = pmf[n] ?? 0;
      if (p > 0) {
        ctx.fillStyle = palette.accent;
        const tick = Math.max(barW + 4, 5);
        ctx.fillRect(cx - tick / 2, y(p) - 1, tick, 2.5);
      }
      if ((n - lo) % labelEvery === 0) {
        ctx.fillStyle = palette.muted;
        ctx.fillText(String(n), cx, top + plotH + 7);
      }
    }
    ctx.strokeStyle = palette.muted;
    ctx.beginPath();
    ctx.moveTo(left, top + plotH + 0.5);
    ctx.lineTo(left + plotW, top + plotH + 0.5);
    ctx.stroke();
  }
}
