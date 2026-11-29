import { DIST_KINDS, type Dist, type DistKind, type Theory } from '../sim';
import { KIND_NAMES, describe, fixed, int, metres, nameCount, plural } from './format';
import { fitCanvas, niceStep, withAlpha, type Palette } from './theme';

export interface LaneFrame {
  dist: Dist;
  target: number;
  /** Right edge of the scale, shared by the three lanes. */
  xMax: number;
  /** Sticks of the row on top, or null before the first run. */
  top: number[] | null;
  /** How many of them have been laid. */
  shown: number;
  /** Finished runs before the one on top, newest first. */
  history: number[][];
  runs: number;
  meanCount: number;
  theory: Theory;
}

const HISTORY_ROWS = 6;
const TOP_Y = 12;
const TOP_H = 24;
const HISTORY_Y = 48;
const ROW_H = 6;
const ROW_GAP = 3;
const AXIS_Y = HISTORY_Y + HISTORY_ROWS * (ROW_H + ROW_GAP) + 4;
const HEIGHT = AXIS_Y + 24;
const PAD_LEFT = 10;
const PAD_RIGHT = 16;

export const LANE_HISTORY = HISTORY_ROWS;

export class LaneView {
  readonly root: HTMLElement;
  private readonly select: HTMLSelectElement;
  private readonly what: HTMLElement;
  private readonly score: HTMLElement;
  private readonly scoreNote: HTMLElement;
  private readonly note: HTMLElement;
  private readonly canvas: HTMLCanvasElement;

  constructor(
    private readonly index: number,
    onKind: (kind: DistKind) => void,
  ) {
    this.root = document.createElement('article');
    this.root.className = 'lane';
    this.root.style.setProperty('--lane-colour', `var(--lane-${index + 1})`);

    const head = document.createElement('div');
    head.className = 'lane-head';
    const pick = document.createElement('label');
    pick.className = 'lane-pick';
    this.select = document.createElement('select');
    this.select.setAttribute('aria-label', `Length distribution of lane ${index + 1}`);
    for (const kind of DIST_KINDS) {
      this.select.append(new Option(KIND_NAMES[kind], kind));
    }
    this.select.addEventListener('change', () => onKind(this.select.value as DistKind));
    pick.append(this.select);

    this.what = document.createElement('p');
    this.what.className = 'lane-what';
    const score = document.createElement('p');
    score.className = 'lane-score';
    this.score = document.createElement('strong');
    this.scoreNote = document.createElement('span');
    score.append(this.score, this.scoreNote);
    head.append(pick, this.what, score);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lane-canvas';
    this.canvas.setAttribute('role', 'img');
    this.note = document.createElement('p');
    this.note.className = 'lane-note';
    this.root.append(head, this.canvas, this.note);
  }

  /** The words around the drawing. They change far less often than the drawing itself. */
  updateText(frame: LaneFrame): void {
    const { dist, theory, target } = frame;
    if (this.select.value !== dist.kind) this.select.value = dist.kind;
    this.what.textContent = describe(dist);
    this.score.textContent = frame.runs > 0 ? fixed(frame.meanCount, 3) : '–';
    this.scoreNote.textContent =
      frame.runs > 0
        ? `sticks on average over ${plural(frame.runs, 'run')} · theory ${nameCount(theory.meanCount)}`
        : `theory ${nameCount(theory.meanCount)}`;

    if (!frame.top) {
      this.note.textContent = 'No sticks yet.';
      this.canvas.setAttribute('aria-label', `Lane ${this.index + 1}: no sticks laid yet`);
      return;
    }
    const laid = frame.top.slice(0, frame.shown);
    const total = laid.reduce((a, b) => a + b, 0);
    const done = frame.shown >= frame.top.length;
    if (done) {
      const last = laid[laid.length - 1];
      this.note.innerHTML =
        `This run: <b>${plural(laid.length, 'stick')}</b>, ${fixed(total, 2)} m in all, ` +
        `${fixed(total - target, 2)} m past the target. The stick that crossed is ${fixed(last, 2)} m long.`;
    } else {
      this.note.innerHTML = `This run: <b>${plural(laid.length, 'stick')}</b> so far, ${fixed(total, 2)} m.`;
    }
    this.canvas.setAttribute(
      'aria-label',
      `Lane ${this.index + 1}, ${describe(dist)}: ${int(laid.length)} sticks laid, ${fixed(total, 2)} metres of a ${metres(target)} target`,
    );
  }

  draw(frame: LaneFrame, palette: Palette): void {
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(this.canvas, width, HEIGHT);
    ctx.clearRect(0, 0, width, HEIGHT);
    const colour = palette.lanes[this.index];
    const span = width - PAD_LEFT - PAD_RIGHT;
    const x = (metresAlong: number) => PAD_LEFT + (metresAlong / frame.xMax) * span;
    const edge = PAD_LEFT + span;

    // Scale
    const step = niceStep(frame.xMax, width < 520 ? 5 : 10);
    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.lineWidth = 1;
    for (let k = 0; k * step <= frame.xMax + 1e-9; k++) {
      const px = Math.round(x(k * step)) + 0.5;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      ctx.moveTo(px, 6);
      ctx.lineTo(px, AXIS_Y + 4);
      ctx.stroke();
      // A tick label under the target would collide with the target's own.
      if (Math.abs(k * step - frame.target) > step * 0.45) {
        ctx.fillStyle = palette.muted;
        ctx.fillText(String(Number((k * step).toFixed(2))), px, AXIS_Y + 8);
      }
    }
    ctx.strokeStyle = palette.muted;
    ctx.beginPath();
    ctx.moveTo(PAD_LEFT, AXIS_Y + 0.5);
    ctx.lineTo(edge, AXIS_Y + 0.5);
    ctx.stroke();

    const row = (
      sticks: number[],
      shown: number,
      y: number,
      h: number,
      alpha: number,
      complete: boolean,
    ) => {
      let at = 0;
      for (let i = 0; i < shown; i++) {
        const from = at;
        at += sticks[i];
        if (from >= frame.xMax) break;
        const crossing = complete && i === sticks.length - 1;
        const x0 = x(from);
        const x1 = Math.min(x(at), edge);
        // A hairline between neighbours, unless the stick is too short to spare one.
        const gap = x1 - x0 > 3 ? 1 : 0;
        ctx.fillStyle = crossing
          ? withAlpha(palette.accent, alpha)
          : withAlpha(colour, alpha * (i % 2 === 0 ? 1 : 0.58));
        ctx.beginPath();
        ctx.roundRect(x0, y, Math.max(1, x1 - x0 - gap), h, Math.min(2, h / 3));
        ctx.fill();
      }
      if (at > frame.xMax) {
        // The row runs on past the edge of the scale.
        ctx.fillStyle = withAlpha(palette.accent, alpha);
        ctx.beginPath();
        ctx.moveTo(edge + 2, y);
        ctx.lineTo(edge + 2 + Math.min(8, h), y + h / 2);
        ctx.lineTo(edge + 2, y + h);
        ctx.closePath();
        ctx.fill();
      }
      return at;
    };

    if (frame.top) {
      const complete = frame.shown >= frame.top.length;
      const total = row(frame.top, frame.shown, TOP_Y, TOP_H, 1, complete);
      if (complete) {
        // Overshoot, drawn as a rule under the part of the row that lies past the target.
        ctx.fillStyle = palette.accent;
        const from = x(frame.target);
        const to = Math.min(x(total), edge);
        ctx.fillRect(from, TOP_Y + TOP_H + 4, Math.max(1, to - from), 3);
      }
    }
    frame.history.slice(0, HISTORY_ROWS).forEach((sticks, k) => {
      const alpha = 0.8 - (0.55 * k) / (HISTORY_ROWS - 1);
      row(sticks, sticks.length, HISTORY_Y + k * (ROW_H + ROW_GAP), ROW_H, alpha, true);
    });

    // Target
    const tx = Math.round(x(frame.target));
    ctx.fillStyle = palette.ink;
    ctx.fillRect(tx - 1, 2, 2, AXIS_Y + 4);
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.fillText(metres(frame.target), tx, AXIS_Y + 8);
  }
}
