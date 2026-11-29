import { TARGET, THEORY, matchingDigits } from '../sim';
import { fixed, int, nameCount, plural } from './format';
import { BUDGETS } from './state';
import { fitCanvas, withAlpha, type Palette } from './theme';

export interface LaneFrame {
  /** Sticks of the stack being shown, bottom first, or null before the first run. */
  top: number[] | null;
  /** How many of them have been laid. */
  shown: number;
  /** Finished runs before the one on show, newest first. */
  history: number[][];
  runs: number;
  budget: number;
  meanCount: number;
  /** Decimals worth showing for an average over this many runs. */
  decimals: number;
}

export const LANE_HISTORY = 8;
const HEIGHT = 520;
const GROUND = HEIGHT - 16;
const HEAD = 14;
const RULER_W = 40;
const STACK_X = RULER_W + 12;
/** Two sticks of at most a metre: no stack can be taller than this. */
const SCALE_TOP = 2;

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

/** One lane: a scale, the stack growing beside it, and the lane's two numbers. */
export class LaneView {
  readonly root: HTMLElement;
  private readonly title: HTMLSelectElement;
  private readonly runs: HTMLElement;
  private readonly average: HTMLElement;
  private readonly stack: HTMLElement;
  private readonly note: HTMLElement;
  private readonly canvas: HTMLCanvasElement;

  constructor(
    private readonly index: number,
    onBudget: (budget: number) => void,
  ) {
    this.root = el('article', 'lane');
    this.root.style.setProperty('--lane-colour', `var(--lane-${index + 1})`);
    // The lane's title is also the control for its number of runs.
    const heading = el('h2', 'lane-title');
    this.title = el('select');
    this.title.setAttribute('aria-label', `Number of runs in lane ${index + 1}`);
    for (const budget of BUDGETS)
      this.title.append(new Option(plural(budget, 'run'), String(budget)));
    this.title.addEventListener('change', () => onBudget(Number(this.title.value)));
    heading.append(this.title);

    const body = el('div', 'lane-body');
    this.canvas = el('canvas', 'lane-canvas');
    this.canvas.setAttribute('role', 'img');
    const readouts = el('dl', 'lane-readouts');
    const item = (name: string, className: string) => {
      const wrap = el('div', className);
      const value = el('dd');
      wrap.append(el('dt', '', name), value);
      readouts.append(wrap);
      return value;
    };
    this.runs = item('Runs', 'is-runs');
    this.average = item('Average', 'is-average');
    this.stack = item('This stack', 'is-stack');
    body.append(this.canvas, readouts);

    this.note = el('p', 'lane-note');
    this.root.append(heading, body, this.note);
  }

  /** The words around the drawing. They change far less often than the drawing itself. */
  updateText(frame: LaneFrame): void {
    const { budget, runs } = frame;
    if (this.title.value !== String(budget)) this.title.value = String(budget);
    this.runs.innerHTML = `${int(runs)} <small>of ${int(budget)}</small>`;
    this.average.textContent = runs > 0 ? fixed(frame.meanCount, frame.decimals) : '–';

    const exact = nameCount(THEORY.meanCount);
    const spread = Math.sqrt(THEORY.varCount / budget);
    const miss = `±${Number(spread.toPrecision(2))}`;
    if (runs >= budget) {
      const off = frame.meanCount - THEORY.meanCount;
      const digits = matchingDigits(frame.meanCount, THEORY.meanCount);
      const where =
        Math.abs(off) < 0.5 * Math.pow(10, -frame.decimals)
          ? `right on ${exact}`
          : `${fixed(Math.abs(off), frame.decimals)} ${off > 0 ? 'above' : 'below'} ${exact}`;
      this.note.innerHTML =
        `<b>Finished at ${fixed(frame.meanCount, frame.decimals)}</b>, ${where}; ` +
        `${digits === 1 ? '1 digit agrees' : `${digits} digits agree`}. ` +
        `Typical miss with ${plural(budget, 'run')}: ${miss}.`;
    } else {
      this.note.innerHTML = `Heading for ${exact}. Typical miss with ${plural(budget, 'run')}: ${miss}.`;
    }

    if (!frame.top) {
      this.stack.textContent = '–';
      this.canvas.setAttribute('aria-label', `Lane ${this.index + 1}: no sticks stacked yet`);
      return;
    }
    const laid = frame.top.slice(0, frame.shown);
    const totals: string[] = [];
    let total = 0;
    for (const length of laid) {
      total += length;
      totals.push(fixed(total, 2));
    }
    const done = frame.shown >= frame.top.length;
    const trail =
      totals.length > 4 ? `… ${totals.slice(-3).join(', then ')}` : totals.join(', then ');
    this.stack.innerHTML =
      `${trail || '0'} m` +
      `<small>${plural(laid.length, 'stick')}${done ? `, ${fixed(total - TARGET, 2)} m over` : ''}</small>`;
    this.canvas.setAttribute(
      'aria-label',
      `Lane ${this.index + 1}: ${int(laid.length)} sticks stacked to ${fixed(total, 2)} metres against the one-metre line`,
    );
  }

  draw(frame: LaneFrame, palette: Palette): void {
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(this.canvas, width, HEIGHT);
    ctx.clearRect(0, 0, width, HEIGHT);
    const perMetre = (GROUND - HEAD) / SCALE_TOP;
    const y = (metresUp: number) => GROUND - metresUp * perMetre;
    const targetY = Math.round(y(TARGET));
    const right = width - 8;

    // The scale: a flat strip from the ground to the target, ticked in centimetres on its
    // inner edge and numbered every ten.
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, targetY, RULER_W, GROUND - targetY);
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, targetY + 0.5, RULER_W - 1, GROUND - targetY - 1);
    ctx.font = `500 10px ${palette.fontSans}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let cm = 0; cm <= 100; cm++) {
      const py = Math.round(y(cm / 100)) + 0.5;
      const length = cm % 10 === 0 ? 11 : cm % 5 === 0 ? 7 : 4;
      ctx.strokeStyle = cm % 10 === 0 ? palette.ink : palette.muted;
      ctx.beginPath();
      ctx.moveTo(RULER_W - length, py);
      ctx.lineTo(RULER_W, py);
      ctx.stroke();
      if (cm % 10 === 0 && cm > 0 && cm < 100) {
        ctx.fillStyle = palette.muted;
        ctx.fillText(String(cm), 4, py);
      }
    }
    ctx.fillStyle = palette.muted;
    ctx.fillText('0', 4, GROUND - 6);
    // The one-metre mark, heavier than the rest.
    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, targetY - 1, RULER_W, 3);
    ctx.font = `800 11px ${palette.fontSans}`;
    ctx.fillText('100', 4, targetY + 9);
    ctx.font = `500 9px ${palette.fontSans}`;
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = 'bottom';
    ctx.fillText('cm', 4, targetY - 4);

    // Ground
    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, GROUND, width, 2);

    const column = (
      sticks: number[],
      shown: number,
      x: number,
      w: number,
      alpha: number,
      complete: boolean,
      plain: boolean,
    ) => {
      let at = 0;
      for (let i = 0; i < shown; i++) {
        const from = at;
        at += sticks[i];
        const crossing = complete && i === sticks.length - 1;
        const y0 = y(from);
        const y1 = y(at);
        const gap = y0 - y1 > 3 ? 1 : 0;
        const h = Math.max(1, y0 - y1 - gap);
        const colour = plain
          ? palette.lanes[this.index]
          : palette.sticks[i % palette.sticks.length];
        ctx.fillStyle = crossing ? withAlpha(palette.accent, alpha) : withAlpha(colour, alpha);
        ctx.fillRect(x, y1 + gap, w, h);
        if (crossing && !plain && h > 6) {
          // Hatching, so the crossing stick is marked by more than its colour.
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y1 + gap, w, h);
          ctx.clip();
          ctx.strokeStyle = withAlpha(palette.surface, 0.5);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let d = -h; d < w; d += 7) {
            ctx.moveTo(x + d, y1 + gap + h);
            ctx.lineTo(x + d + h, y1 + gap);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
      return at;
    };

    const stackW = Math.max(24, Math.min(48, width * 0.2));
    const pastX = STACK_X + stackW + 11;
    const pastW = width < 170 ? 5 : 7;
    const pastGap = width < 170 ? 3 : 4;
    const fits = Math.max(
      0,
      Math.min(LANE_HISTORY, Math.floor((right - 12 - pastX) / (pastW + pastGap))),
    );
    frame.history.slice(0, fits).forEach((sticks, k) => {
      const alpha = 0.7 - (0.5 * k) / Math.max(1, LANE_HISTORY - 1);
      column(sticks, sticks.length, pastX + k * (pastW + pastGap), pastW, alpha, true, true);
    });

    // Target: dashed across from the scale, ending in a small pennant.
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(RULER_W, targetY + 0.5);
    ctx.lineTo(right - 2, targetY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.ink;
    ctx.fillRect(right - 2, targetY - 14, 2, 15);
    ctx.beginPath();
    ctx.moveTo(right - 2, targetY - 14);
    ctx.lineTo(right - 12, targetY - 10);
    ctx.lineTo(right - 2, targetY - 6);
    ctx.closePath();
    ctx.fill();

    if (frame.top) {
      const complete = frame.shown >= frame.top.length;
      const total = column(frame.top, frame.shown, STACK_X, stackW, 1, complete, false);
      if (complete) {
        // Overshoot: a rule beside the part of the stack that stands above the target.
        const topY = y(total);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(STACK_X + stackW + 3, topY, 3, Math.max(1, targetY - topY));
      }
    }
  }
}
