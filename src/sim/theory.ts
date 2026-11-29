import { MEAN_STICK } from './runs';

/** Tail probabilities below this are treated as zero. */
const NEGLIGIBLE = 1e-13;
const MAX_STICKS = 4000;

/**
 * P(N > n) = P(the first n sticks have not passed the target) for n = 0, 1, … until it is
 * negligible, for each target. Everything else about the count follows from these numbers.
 *
 * The textbook alternating sum for the distribution of a sum of uniform lengths loses all its
 * digits to cancellation once the target is past ten or so. Instead each distribution
 * function is kept as one polynomial per metre, in Bernstein form, and the next one follows
 * from F_{n+1}(x) = ∫ F_n over (x − 1, x): in that basis integrating is a running sum of
 * coefficients, with nothing large to cancel.
 */
export function tailsFor(targets: readonly number[]): Float64Array[] {
  const top = Math.floor(Math.max(...targets));
  const pieceOf = targets.map((x) => Math.min(Math.floor(x), top));
  const offset = targets.map((x, i) => x - pieceOf[i]);
  let pieces: Float64Array[] = Array.from({ length: top + 1 }, () => Float64Array.of(1));
  const basis: number[][] = targets.map(() => [1]);
  const out: number[][] = targets.map(() => [1]);
  let open = targets.length;
  const closed = targets.map(() => false);

  for (let n = 1; open > 0 && n <= MAX_STICKS; n++) {
    const next: Float64Array[] = new Array(top + 1);
    let left = 0;
    for (let k = 0; k <= top; k++) {
      const cur = pieces[k];
      const prev = k > 0 ? pieces[k - 1] : null;
      const c = new Float64Array(n + 1);
      c[0] = left;
      for (let j = 1; j <= n; j++) c[j] = c[j - 1] + (cur[j - 1] - (prev ? prev[j - 1] : 0)) / n;
      left = c[n];
      next[k] = c;
    }
    pieces = next;

    for (let i = 0; i < targets.length; i++) {
      if (closed[i]) continue;
      const b = basis[i];
      const y = offset[i];
      b.push(0);
      for (let j = n; j >= 1; j--) b[j] = (1 - y) * b[j] + y * b[j - 1];
      b[0] *= 1 - y;
      const c = pieces[pieceOf[i]];
      let value = 0;
      for (let j = 0; j <= n; j++) value += c[j] * b[j];
      if (value < NEGLIGIBLE) {
        closed[i] = true;
        open -= 1;
      } else {
        out[i].push(Math.min(1, value));
      }
    }
  }
  return out.map((values) => Float64Array.from(values));
}

export function tails(target: number): Float64Array {
  return tailsFor([target])[0];
}

function sum(values: Float64Array): number {
  let total = 0;
  for (let i = values.length - 1; i >= 0; i--) total += values[i];
  return total;
}

/** E[N] for each target: the renewal function, counting the stick that crosses. */
export function meanCounts(targets: readonly number[]): number[] {
  return tailsFor(targets).map(sum);
}

export function meanCount(target: number): number {
  return sum(tails(target));
}

/**
 * E[N] in closed form:
 * m(t) = Σ_{k=0}^{⌊t⌋} (−1)^k (t − k)^k e^{t−k} / k!
 * It solves m′(t) = m(t) − m(t − 1), which is the renewal equation differentiated, and equals
 * e^t up to t = 1. Accurate to about twelve digits up to t = 10; beyond that the terms cancel.
 */
export function closedFormMeanCount(t: number): number {
  let total = 0;
  let factorial = 1;
  for (let k = 0; k <= Math.floor(t); k++) {
    if (k > 0) factorial *= k;
    const term = (Math.pow(t - k, k) * Math.exp(t - k)) / factorial;
    total += k % 2 === 0 ? term : -term;
  }
  return total;
}

/** Where E[N] heads for a long target: t/μ + E[X²]/(2μ²) = 2t + 2/3. */
export const ASYMPTOTE = { slope: 2, intercept: 2 / 3 };

const GAUSS = gaussLegendre(16);

function gaussLegendre(n: number): { nodes: number[]; weights: number[] } {
  const nodes: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i < n; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let slope = 1;
    for (let iteration = 0; iteration < 50; iteration++) {
      let p0 = 1;
      let p1 = x;
      for (let k = 2; k <= n; k++) {
        const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k;
        p0 = p1;
        p1 = p2;
      }
      slope = (n * (x * p1 - p0)) / (x * x - 1);
      const dx = p1 / slope;
      x -= dx;
      if (Math.abs(dx) < 1e-15) break;
    }
    nodes.push(x);
    weights.push(2 / ((1 - x * x) * slope * slope));
  }
  return { nodes, weights };
}

/**
 * E[length of the stick that crosses the line].
 *
 * Conditioning on where the stack stood before the crossing stick, and integrating by parts
 * against the renewal function m, gives E[X_N] = μ·m(t) − ∫ r m(t − r) dr over r from 0 to
 * min(t, 1). The integrand has a corner wherever m does, so the integral is taken piece by
 * piece between them. For t = 1 the result is 2 − e/2.
 */
export function meanCrossingStick(target: number): number {
  const upper = Math.min(target, 1);
  const cuts = new Set<number>([0, upper]);
  const corner = target % 1;
  if (corner > 0 && corner < upper) cuts.add(corner);
  const edges = [...cuts].sort((a, b) => a - b);
  const points: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const half = (edges[i + 1] - edges[i]) / 2;
    if (half < 1e-12) continue;
    const mid = (edges[i + 1] + edges[i]) / 2;
    GAUSS.nodes.forEach((node, k) => {
      const r = mid + half * node;
      points.push(r);
      weights.push(half * GAUSS.weights[k] * r);
    });
  }
  const m = meanCounts([target, ...points.map((r) => target - r)]);
  let integral = 0;
  for (let i = 0; i < points.length; i++) integral += weights[i] * m[i + 1];
  return MEAN_STICK * m[0] - integral;
}

export interface Theory {
  /** P(N > n), n = 0, 1, … */
  tails: Float64Array;
  /** P(N = n), same indexing; pmf[0] = 0. */
  pmf: Float64Array;
  meanCount: number;
  varCount: number;
  /** Wald's identity: E[height at stopping] = E[N]·E[X]. */
  meanTotal: number;
  meanOvershoot: number;
  meanCrossing: number;
}

export function theoryOf(target: number): Theory {
  const t = tails(target);
  const pmf = new Float64Array(t.length + 1);
  for (let n = 1; n <= t.length; n++) {
    pmf[n] = Math.max(0, t[n - 1] - (n < t.length ? t[n] : 0));
  }
  let mean = 0;
  let square = 0;
  for (let n = t.length - 1; n >= 0; n--) {
    mean += t[n];
    // E[N²] = Σ (2n + 1) P(N > n)
    square += (2 * n + 1) * t[n];
  }
  return {
    tails: t,
    pmf,
    meanCount: mean,
    varCount: Math.max(0, square - mean * mean),
    meanTotal: mean * MEAN_STICK,
    meanOvershoot: mean * MEAN_STICK - target,
    meanCrossing: meanCrossingStick(target),
  };
}
