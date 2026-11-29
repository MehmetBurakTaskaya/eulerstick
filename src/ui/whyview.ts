import { meanLength, type Dist, type Summary, type Theory } from '../sim';
import { KIND_NAMES, describe, fixed, metres } from './format';

export interface WhyLane {
  /** What the lane is called on the page, such as "1,000 runs". */
  label: string;
  dist: Dist;
  target: number;
  summary: Summary;
  theory: Theory;
}

interface Column {
  title: HTMLElement;
  totalLabel: HTMLElement;
  totalLane: HTMLElement;
  totalOver: HTMLElement;
  totalTick: HTMLElement;
  crossLabel: HTMLElement;
  crossBar: HTMLElement;
  crossTick: HTMLElement;
  stickLabel: HTMLElement;
  stickBar: HTMLElement;
  wald: HTMLElement;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

/** Where the rows end and how long the crossing stick is, as bars on one scale per row. */
export class WhyView {
  private readonly columns: Column[] = [];

  constructor(grid: HTMLElement) {
    for (let i = 0; i < 3; i++) {
      const root = el('div');
      root.style.setProperty('--lane-colour', `var(--lane-${i + 1})`);
      const title = el('h3');
      const bars = el('div', 'bars');

      const block = (extra: string) => {
        const wrap = el('div');
        const label = el('p', 'bar-label');
        const bar = el('div', 'bar');
        const fill = el('span', extra);
        const tick = el('i');
        bar.append(fill, tick);
        wrap.append(label, bar);
        bars.append(wrap);
        return { label, bar, fill, tick };
      };
      const total = block('is-lane');
      const totalOver = el('span', 'is-over');
      total.bar.insertBefore(totalOver, total.tick);
      const cross = block('is-over');
      const stick = block('is-lane is-pale');
      stick.tick.remove();

      const wald = el('p', 'chart-caption');
      root.append(title, bars, wald);
      grid.append(root);
      this.columns.push({
        title,
        totalLabel: total.label,
        totalLane: total.fill,
        totalOver,
        totalTick: total.tick,
        crossLabel: cross.label,
        crossBar: cross.fill,
        crossTick: cross.tick,
        stickLabel: stick.label,
        stickBar: stick.fill,
        wald,
      });
    }
  }

  update(lanes: WhyLane[]): void {
    const has = lanes[0].summary.runs > 0;
    const measuredTotal = (lane: WhyLane) => (has ? lane.summary.meanTotal : lane.theory.meanTotal);
    const measuredCross = (lane: WhyLane) =>
      has ? lane.summary.meanLast : lane.theory.meanCrossing;
    const totalScale =
      1.04 * Math.max(...lanes.map((l) => Math.max(l.theory.meanTotal, measuredTotal(l))));
    const stickScale =
      1.04 *
      Math.max(
        ...lanes.map((l) => Math.max(l.theory.meanCrossing, measuredCross(l), l.theory.meanStick)),
      );
    const pct = (value: number, scale: number) => `${Math.min(100, (100 * value) / scale)}%`;

    lanes.forEach((lane, i) => {
      const c = this.columns[i];
      const { theory, summary, target, dist } = lane;
      c.title.innerHTML = '';
      c.title.append(lane.label);
      const sub = el('small');
      sub.textContent = `${KIND_NAMES[dist.kind]}: ${describe(dist)}`;
      c.title.append(sub);

      const total = measuredTotal(lane);
      c.totalLabel.innerHTML =
        `<span>Stacks end at</span>` +
        `<span><b>${has ? `${fixed(total, 3)} m` : '–'}</b> · theory ${fixed(theory.meanTotal, 3)} m</span>`;
      c.totalLane.style.width = pct(target, totalScale);
      c.totalOver.style.width = pct(Math.max(0, total - target), totalScale);
      c.totalTick.style.left = pct(theory.meanTotal, totalScale);

      const cross = measuredCross(lane);
      c.crossLabel.innerHTML =
        `<span>The stick that crosses</span>` +
        `<span><b>${has ? `${fixed(cross, 3)} m` : '–'}</b> · theory ${fixed(theory.meanCrossing, 3)} m</span>`;
      c.crossBar.style.width = pct(cross, stickScale);
      c.crossTick.style.left = pct(theory.meanCrossing, stickScale);

      c.stickLabel.innerHTML = `<span>An average stick</span><span><b>${fixed(theory.meanStick, 3)} m</b></span>`;
      c.stickBar.style.width = pct(theory.meanStick, stickScale);

      c.wald.textContent = has
        ? `${fixed(summary.meanCount, 3)} sticks × ${metres(meanLength(dist))} = ${fixed(summary.meanCount * meanLength(dist), 3)} m, and the stacks measured ${fixed(summary.meanTotal, 3)} m.`
        : '';
    });
  }
}
