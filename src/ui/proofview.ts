import { createRng } from '../sim';
import { fixed, int } from './format';
import { fitCanvas, withAlpha, type Palette } from './theme';

/** Sticks per sample: enough for the table to go to n = 8, where the sum reads 2.71828. */
const DIMS = 8;
const DRAWN = 1800;
const SIZE_MAX = 360;
/** Streams far away from the ones the lanes use for their runs. */
const STREAM = 3_000_000_000;

const FACTORIALS = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

/**
 * The geometric argument for uniform sticks: n of them fit under a metre when a random point
 * of the n-dimensional unit cube lies in the corner below the plane x₁ + … + xₙ = 1.
 */
export class ProofView {
  private points = new Float32Array(0);
  private count = 0;
  private readonly fits = new Array<number>(DIMS + 1).fill(0);
  private seed = 0;
  private yaw = -0.62;
  private pitch = 0.42;
  private dragging = false;
  private readonly pointCells: HTMLElement[] = [];
  private readonly runCells: HTMLElement[] = [];
  private readonly pointSum: HTMLElement;
  private readonly runSum: HTMLElement;
  /** Share of the lanes' runs that needed more than n sticks, or null off the 1 m target. */
  private runShares: number[] | null = null;
  private runCount = 0;
  dirty = true;

  constructor(
    private readonly square: HTMLCanvasElement,
    private readonly cube: HTMLCanvasElement,
    private readonly squareNote: HTMLElement,
    private readonly cubeNote: HTMLElement,
    table: HTMLTableElement,
    private readonly note: HTMLElement,
    private readonly status: HTMLElement,
  ) {
    const body = table.tBodies[0];
    let partial = 0;
    for (let n = 0; n <= DIMS; n++) {
      const row = body.insertRow();
      partial += 1 / FACTORIALS[n];
      row.insertCell().textContent = String(n);
      row.insertCell().textContent = n < 2 ? '1' : `1/${n}! = ${fixed(1 / FACTORIALS[n], 5)}`;
      row.insertCell().textContent = fixed(partial, 5);
      this.pointCells.push(row.insertCell());
      this.runCells.push(row.insertCell());
    }
    const foot = table.tFoot!.insertRow();
    const head = document.createElement('th');
    head.scope = 'row';
    head.colSpan = 2;
    head.textContent = 'Sum, and so the average count';
    foot.append(head);
    foot.insertCell().textContent = 'e = 2.71828…';
    this.pointSum = foot.insertCell();
    this.runSum = foot.insertCell();

    let lastX = 0;
    let lastY = 0;
    cube.addEventListener('pointerdown', (event) => {
      this.dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      cube.setPointerCapture(event.pointerId);
    });
    cube.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      this.yaw += (event.clientX - lastX) * 0.01;
      this.pitch = Math.min(1.2, Math.max(0.05, this.pitch + (event.clientY - lastY) * 0.006));
      lastX = event.clientX;
      lastY = event.clientY;
      this.dirty = true;
    });
    const release = () => (this.dragging = false);
    cube.addEventListener('pointerup', release);
    cube.addEventListener('pointercancel', release);
  }

  reset(seed: number, initial: number): void {
    this.seed = seed;
    this.count = 0;
    this.points = new Float32Array(0);
    this.fits.fill(0);
    this.add(initial);
  }

  /** The histogram of the longest lane, for the last column; null when its target is not 1 m. */
  setRuns(hist: Float64Array | null, runs: number): void {
    this.runCount = runs;
    if (!hist || runs === 0) this.runShares = null;
    else {
      this.runShares = [];
      let atMost = 0;
      for (let n = 0; n <= DIMS; n++) {
        atMost += hist[n];
        this.runShares.push(1 - atMost / runs);
      }
    }
    this.updateText();
  }

  add(howMany: number): void {
    const next = new Float32Array((this.count + howMany) * DIMS);
    next.set(this.points.subarray(0, this.count * DIMS));
    for (let i = this.count; i < this.count + howMany; i++) {
      const rng = createRng(this.seed, STREAM + i);
      let total = 0;
      this.fits[0] += 1;
      for (let d = 0; d < DIMS; d++) {
        const length = rng.next();
        next[i * DIMS + d] = length;
        total += length;
        if (total <= 1) this.fits[d + 1] += 1;
      }
    }
    this.points = next;
    this.count += howMany;
    this.dirty = true;
    this.updateText();
  }

  /** Turns the cube slowly while nobody is holding it. */
  spin(seconds: number): void {
    if (this.dragging) return;
    this.yaw += seconds * 0.16;
    this.dirty = true;
  }

  private updateText(): void {
    const n = this.count;
    const share = (k: number) => (n > 0 ? this.fits[k] / n : NaN);
    this.status.textContent = n > 0 ? `${int(n)} points, seed ${this.seed}.` : 'No points.';
    this.squareNote.innerHTML =
      '<b>Triangle: 1/2 × base × height = 1/2 × 1 × 1 = 1/2.</b> ' +
      (n > 0
        ? `Of ${int(n)} points, ${int(this.fits[2])} lie under the diagonal: a share of ${fixed(share(2), 3)}.`
        : 'One point per pair of lengths.');
    this.cubeNote.innerHTML =
      '<b>Pyramid: 1/3 × base × height = 1/3 × 1/2 × 1 = 1/6.</b> The base is the triangle from the square, shaded on the floor; the height runs along the third stick. ' +
      (n > 0
        ? `Of ${int(n)} points, ${int(this.fits[3])} lie in the corner: a share of ${fixed(share(3), 3)}. Drag to turn it.`
        : 'One point per triple of lengths. Drag to turn it.');
    let sum = 0;
    let runSum = 0;
    for (let k = 0; k <= DIMS; k++) {
      this.pointCells[k].textContent = n > 0 ? fixed(share(k), 5) : '–';
      this.runCells[k].textContent = this.runShares ? fixed(this.runShares[k], 5) : '–';
      sum += share(k);
      runSum += this.runShares?.[k] ?? 0;
    }
    this.pointSum.textContent = n > 0 ? fixed(sum, 5) : '–';
    this.runSum.textContent = this.runShares ? fixed(runSum, 5) : '–';
    this.note.textContent =
      (this.runShares
        ? `The last column is the longest lane above, ${int(this.runCount)} runs so far. `
        : 'The last column needs the lanes above to run at a 1 m target. ') +
      'Both measured columns stop at n = 8, like the table; the terms beyond that add less than 0.000003.';
  }

  draw(palette: Palette): void {
    this.dirty = false;
    this.drawSquare(palette);
    this.drawCube(palette);
  }

  private drawSquare(palette: Palette): void {
    const width = this.square.clientWidth;
    if (width === 0) return;
    const size = Math.min(width, SIZE_MAX);
    const ctx = fitCanvas(this.square, width, size);
    ctx.clearRect(0, 0, width, size);
    const pad = 30;
    const side = size - pad - 14;
    const left = (width - side - pad + 14) / 2 + pad - 14;
    const top = 14;
    const px = (v: number) => left + v * side;
    const py = (v: number) => top + (1 - v) * side;

    ctx.fillStyle = withAlpha(palette.accent, 0.13);
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(1), py(0));
    ctx.lineTo(px(0), py(1));
    ctx.closePath();
    ctx.fill();

    const first = Math.max(0, this.count - DRAWN);
    for (let i = first; i < this.count; i++) {
      const a = this.points[i * DIMS];
      const b = this.points[i * DIMS + 1];
      const inside = a + b <= 1;
      ctx.fillStyle = inside ? palette.accent : withAlpha(palette.muted, 0.55);
      ctx.beginPath();
      ctx.arc(px(a), py(b), inside ? 2 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px(0), py(1), side, side);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(1), py(0));
    ctx.lineTo(px(0), py(1));
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('0', px(0), py(0) + 5);
    ctx.fillText('1 m', px(1), py(0) + 5);
    ctx.fillText('first stick: base 1', px(0.5), py(0) + 5);
    ctx.save();
    ctx.translate(px(0) - 8, py(0.5));
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'bottom';
    ctx.fillText('second stick: height 1', 0, 0);
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 m', px(0) - 5, py(1) + 4);
  }

  private drawCube(palette: Palette): void {
    const width = this.cube.clientWidth;
    if (width === 0) return;
    const size = Math.min(width, SIZE_MAX);
    const ctx = fitCanvas(this.cube, width, size);
    ctx.clearRect(0, 0, width, size);
    const scale = size * 0.5;
    const cx = width / 2;
    const cy = size / 2;
    const cosA = Math.cos(this.yaw);
    const sinA = Math.sin(this.yaw);
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    // The third stick points up; the cube turns about that axis and is tipped towards the
    // viewer. Returns screen x, screen y and depth (larger is further away).
    const project = (x: number, y: number, z: number): [number, number, number] => {
      const u = x - 0.5;
      const v = y - 0.5;
      const w = z - 0.5;
      const xr = u * cosA - v * sinA;
      const yr = u * sinA + v * cosA;
      return [cx + xr * scale, cy - (w * cosP - yr * sinP) * scale, yr * cosP + w * sinP];
    };
    const line = (a: number[], b: number[]) => {
      const p = project(a[0], a[1], a[2]);
      const q = project(b[0], b[1], b[2]);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
    };

    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    for (let a = 0; a < 8; a++) {
      for (let bit = 0; bit < 3; bit++) {
        if (a & (1 << bit)) continue;
        const b = a | (1 << bit);
        line([a & 1, (a >> 1) & 1, (a >> 2) & 1], [b & 1, (b >> 1) & 1, (b >> 2) & 1]);
      }
    }

    const corner = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ].map((p) => project(p[0], p[1], p[2]));
    ctx.fillStyle = withAlpha(palette.accent, 0.13);
    ctx.beginPath();
    ctx.moveTo(corner[0][0], corner[0][1]);
    ctx.lineTo(corner[1][0], corner[1][1]);
    ctx.lineTo(corner[2][0], corner[2][1]);
    ctx.closePath();
    ctx.fill();

    // The pyramid's base: the triangle from the square, lying on the floor of the cube.
    const floor = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ].map((p) => project(p[0], p[1], p[2]));
    ctx.fillStyle = withAlpha(palette.lanes[0], 0.3);
    ctx.beginPath();
    ctx.moveTo(floor[0][0], floor[0][1]);
    ctx.lineTo(floor[1][0], floor[1][1]);
    ctx.lineTo(floor[2][0], floor[2][1]);
    ctx.closePath();
    ctx.fill();

    const first = Math.max(0, this.count - DRAWN);
    const order: Array<[number, number, number, boolean]> = [];
    for (let i = first; i < this.count; i++) {
      const a = this.points[i * DIMS];
      const b = this.points[i * DIMS + 1];
      const c = this.points[i * DIMS + 2];
      const [sx, sy, depth] = project(a, b, c);
      order.push([sx, sy, depth, a + b + c <= 1]);
    }
    order.sort((p, q) => q[2] - p[2]);
    for (const [sx, sy, , inside] of order) {
      ctx.fillStyle = inside ? palette.accent : withAlpha(palette.muted, 0.4);
      ctx.beginPath();
      ctx.arc(sx, sy, inside ? 2.1 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(corner[0][0], corner[0][1]);
    ctx.lineTo(corner[1][0], corner[1][1]);
    ctx.lineTo(corner[2][0], corner[2][1]);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = palette.muted;
    ctx.font = `500 11px ${palette.fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const names = ['first', 'second', 'third: height 1'];
    const axes = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const origin = project(0, 0, 0);
    axes.forEach((axis, k) => {
      // The height of the pyramid is drawn heavier than the two edges of its base.
      ctx.lineWidth = k === 2 ? 3 : 1.5;
      line([0, 0, 0], axis);
      const end = project(axis[0], axis[1], axis[2]);
      const dx = end[0] - origin[0];
      const dy = end[1] - origin[1];
      const length = Math.hypot(dx, dy) || 1;
      ctx.fillText(names[k], end[0] + (dx / length) * 18, end[1] + (dy / length) * 11);
    });
    const centre = project(1 / 3, 1 / 3, 0);
    ctx.fillStyle = palette.lanes[0];
    ctx.font = `700 11px ${palette.fontSans}`;
    ctx.strokeStyle = palette.surface;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText('base 1/2', centre[0], centre[1]);
    ctx.fillText('base 1/2', centre[0], centre[1]);
  }
}
