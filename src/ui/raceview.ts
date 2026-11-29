import type { Theory, Track } from '../sim';
import { compact, int, nameCount } from './format';
import { fitCanvas, niceStep, withAlpha, type Palette } from './theme';

export interface RaceLane {
  track: Track;
  budget: number;
  theory: Theory;
}

const HEIGHT = 250;

/**
 * The running averages of the three lanes on one logarithmic axis, with each lane's budget
 * marked. The traces lie on top of each other for as long as the shorter one lasts, which
 * is the point: they are the same runs.
 */
export class RaceView {
  constructor(private readonly canvas: HTMLCanvasElement) {}

  draw(lanes: RaceLane[], palette: Palette): void {
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(this.canvas, width, HEIGHT);
    ctx.clearRect(0, 0, width, HEIGHT);
    const left = 40;
    const right = 16;
    const top = 26;
    const bottom = 26;
    const plotW = width - left - right;
    const plotH = HEIGHT - top - bottom;

    const longest = Math.max(...lanes.map((lane) => lane.budget));
    const decades = Math.max(1, Math.ceil(Math.log10(longest) - 1e-9));
    const x = (n: number) => left + (Math.log10(n) / decades) * plotW;
    const { meanCount: exact, varCount } = lanes[0].theory;
    const sd = Math.sqrt(varCount);
    const reach = 2.5 * sd;
    const yMin = exact - reach;
    const yMax = exact + reach;
    const y = (v: number) => top + ((yMax - v) / (yMax - yMin)) * plotH;

    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.lineWidth = 1;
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
    ctx.fillStyle = withAlpha(palette.accent, 0.16);
    ctx.beginPath();
    const steps = 90;
    for (let k = 0; k <= steps; k++) {
      const n = Math.pow(10, (decades * k) / steps);
      const py = y(exact + (2 * sd) / Math.sqrt(n));
      if (k === 0) ctx.moveTo(x(n), py);
      else ctx.lineTo(x(n), py);
    }
    for (let k = steps; k >= 0; k--) {
      const n = Math.pow(10, (decades * k) / steps);
      ctx.lineTo(x(n), y(exact - (2 * sd) / Math.sqrt(n)));
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, y(exact));
    ctx.lineTo(left + plotW, y(exact));
    ctx.stroke();
    ctx.setLineDash([]);

    // Longest lane first, so the shorter ones end up on top of it.
    const order = [0, 1, 2].sort((a, b) => lanes[b].budget - lanes[a].budget);
    for (const i of order) {
      const { track } = lanes[i];
      if (track.at.length === 0) continue;
      ctx.strokeStyle = palette.lanes[i];
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < track.at.length; k++) {
        const py = y(Math.min(yMax + reach, Math.max(yMin - reach, track.mean[k])));
        if (k === 0) ctx.moveTo(x(track.at[k]), py);
        else ctx.lineTo(x(track.at[k]), py);
      }
      ctx.lineTo(x(track.tally.runs), y(track.tally.sumCount / track.tally.runs));
      ctx.stroke();
    }
    ctx.restore();

    // Budgets: a post at each lane's last run, and a dot where its average stands.
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.textBaseline = 'bottom';
    for (const i of order) {
      const { track, budget } = lanes[i];
      const px = Math.round(x(budget));
      ctx.fillStyle = palette.lanes[i];
      ctx.fillRect(px - 1, top - 4, 2, plotH + 4);
      ctx.textAlign = px > left + plotW - 40 ? 'right' : px < left + 30 ? 'left' : 'center';
      ctx.fillText(int(budget), px + (ctx.textAlign === 'right' ? 1 : 0), top - 6);
      if (track.tally.runs > 0) {
        const mean = track.tally.sumCount / track.tally.runs;
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x(track.tally.runs), y(Math.min(yMax, Math.max(yMin, mean))), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.fillStyle = palette.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.strokeStyle = palette.surface;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    const label = nameCount(exact);
    ctx.strokeText(label, left + 6, y(exact) - 5);
    ctx.fillText(label, left + 6, y(exact) - 5);
    this.canvas.setAttribute(
      'aria-label',
      `Running average of the three lanes against the number of runs: ${lanes
        .map((lane) =>
          lane.track.tally.runs > 0
            ? `${(lane.track.tally.sumCount / lane.track.tally.runs).toFixed(4)} after ${lane.track.tally.runs} of ${lane.budget} runs`
            : `no runs of ${lane.budget} yet`,
        )
        .join(', ')}`,
    );
  }
}
