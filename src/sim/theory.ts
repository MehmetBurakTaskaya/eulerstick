import { TIE_SLACK } from './runs';
import { meanLength, secondMoment, type Dist } from './lengths';

/** Tail probabilities below this are treated as zero. */
const NEGLIGIBLE = 1e-13;
const MAX_STICKS = 4000;

/**
 * P(U₁ + … + U_m ≤ x) for uniform U on (0, 1), for m = 0, step, 2·step, … and for every x
 * asked for, until the probability is negligible.
 *
 * The textbook alternating sum for this loses all its digits to cancellation once x is past
 * ten or so. Instead each distribution function is kept as one polynomial per unit interval,
 * in Bernstein form, and the next one follows from F_{m+1}(x) = ∫ F_m over (x − 1, x): in that
 * basis integrating is a running sum of coefficients, with nothing large to cancel.
 */
function uniformSumTails(xs: readonly number[], step: 1 | 2): Float64Array[] {
  const top = Math.floor(Math.max(...xs));
  const pieceOf = xs.map((x) => Math.min(Math.floor(x), top));
  const offset = xs.map((x, i) => x - pieceOf[i]);
  let pieces: Float64Array[] = Array.from({ length: top + 1 }, () => Float64Array.of(1));
  const basis: number[][] = xs.map(() => [1]);
  const out: number[][] = xs.map(() => [1]);
  let open = xs.length;
  const closed = xs.map(() => false);

  for (let m = 1; open > 0 && m <= MAX_STICKS * step; m++) {
    const next: Float64Array[] = new Array(top + 1);
    let left = 0;
    for (let k = 0; k <= top; k++) {
      const cur = pieces[k];
      const prev = k > 0 ? pieces[k - 1] : null;
      const c = new Float64Array(m + 1);
      c[0] = left;
      for (let j = 1; j <= m; j++) c[j] = c[j - 1] + (cur[j - 1] - (prev ? prev[j - 1] : 0)) / m;
      left = c[m];
      next[k] = c;
    }
    pieces = next;

    for (let i = 0; i < xs.length; i++) {
      if (closed[i]) continue;
      const b = basis[i];
      const y = offset[i];
      b.push(0);
      for (let j = m; j >= 1; j--) b[j] = (1 - y) * b[j] + y * b[j - 1];
      b[0] *= 1 - y;
      if (m % step !== 0) continue;
      const c = pieces[pieceOf[i]];
      let value = 0;
      for (let j = 0; j <= m; j++) value += c[j] * b[j];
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

/** P(Poisson(rate) ≥ n) for n = 0, 1, …, summed from the far end so the tail keeps its digits. */
function poissonTails(rate: number): Float64Array {
  const last = Math.ceil(rate + 12 * Math.sqrt(rate) + 40);
  const pmf = new Float64Array(last + 1);
  pmf[0] = Math.exp(-rate);
  for (let j = 1; j <= last; j++) pmf[j] = (pmf[j - 1] * rate) / j;
  const tails = new Float64Array(last + 1);
  let acc = 0;
  for (let j = last; j >= 0; j--) {
    acc += pmf[j];
    tails[j] = Math.min(1, acc);
  }
  let length = last + 1;
  while (length > 1 && tails[length - 1] < NEGLIGIBLE) length -= 1;
  return tails.slice(0, length);
}

/** Visits every way n two-point sticks can still be at or under the target. */
function twoPointStates(
  dist: Extract<Dist, { kind: 'twopoint' }>,
  target: number,
  visit: (n: number, total: number, probability: number) => void,
): void {
  const { short, long, pShort } = dist;
  let row = [1];
  for (let n = 0; n <= MAX_STICKS; n++) {
    let alive = false;
    for (let k = 0; k <= n; k++) {
      // k of the n sticks are short.
      const total = k * short + (n - k) * long;
      if (row[k] > 0 && total <= target + TIE_SLACK) {
        visit(n, total, row[k]);
        alive = true;
      }
    }
    if (!alive) return;
    const next = new Array<number>(n + 2).fill(0);
    for (let k = 0; k <= n; k++) {
      next[k] += row[k] * (1 - pShort);
      next[k + 1] += row[k] * pShort;
    }
    row = next;
  }
}

/**
 * P(N > n) = P(the first n sticks have not passed the target), for n = 0, 1, … until it is
 * negligible, for each target. Everything else about the count follows from these numbers.
 */
export function tailsFor(dist: Dist, targets: readonly number[]): Float64Array[] {
  switch (dist.kind) {
    case 'uniform':
      return uniformSumTails(
        targets.map((t) => t / dist.max),
        1,
      );
    case 'triangular':
      // A symmetric triangle on (0, W) is the sum of two uniforms on (0, W/2).
      return uniformSumTails(
        targets.map((t) => (2 * t) / dist.max),
        2,
      );
    case 'exponential':
      // The stick ends form a Poisson process: N − 1 is the number of ends before the target.
      return targets.map((t) => poissonTails(t / dist.mean));
    case 'fixed':
      return targets.map((t) => {
        const fit = Math.floor((t + TIE_SLACK) / dist.length);
        return new Float64Array(fit + 1).fill(1);
      });
    case 'twopoint':
      return targets.map((t) => {
        const tails: number[] = [];
        twoPointStates(dist, t, (n, _total, probability) => {
          tails[n] = (tails[n] ?? 0) + probability;
        });
        return Float64Array.from(tails, (value) => Math.min(1, value));
      });
  }
}

export function tails(dist: Dist, target: number): Float64Array {
  return tailsFor(dist, [target])[0];
}

function sum(values: Float64Array): number {
  let total = 0;
  for (let i = values.length - 1; i >= 0; i--) total += values[i];
  return total;
}

/** E[N] for each target: the renewal function, counting the stick that crosses. */
export function meanCounts(dist: Dist, targets: readonly number[]): number[] {
  return tailsFor(dist, targets).map(sum);
}

export function meanCount(dist: Dist, target: number): number {
  return sum(tails(dist, target));
}

/**
 * E[N] for uniform lengths on (0, 1) in closed form:
 * m(t) = Σ_{k=0}^{⌊t⌋} (−1)^k (t − k)^k e^{t−k} / k!
 * It solves m′(t) = m(t) − m(t − 1), which is the renewal equation differentiated, and equals
 * e^t up to t = 1. Accurate to about twelve digits up to t = 10; beyond that the terms cancel.
 */
export function uniformMeanCount(t: number): number {
  let total = 0;
  let factorial = 1;
  for (let k = 0; k <= Math.floor(t); k++) {
    if (k > 0) factorial *= k;
    const term = (Math.pow(t - k, k) * Math.exp(t - k)) / factorial;
    total += k % 2 === 0 ? term : -term;
  }
  return total;
}

/**
 * Where E[N] heads for a long target: t/μ + E[X²]/(2μ²). For uniform lengths on (0, 1) this
 * is 2t + 2/3. Lattice distributions oscillate around it instead of converging.
 */
export function asymptote(dist: Dist): { slope: number; intercept: number } {
  const mu = meanLength(dist);
  return { slope: 1 / mu, intercept: secondMoment(dist) / (2 * mu * mu) };
}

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

function density(dist: Extract<Dist, { kind: 'uniform' | 'triangular' }>, r: number): number {
  const w = dist.max;
  if (r < 0 || r > w) return 0;
  if (dist.kind === 'uniform') return 1 / w;
  return r < w / 2 ? (4 * r) / (w * w) : (4 * (w - r)) / (w * w);
}

/**
 * E[length of the stick that crosses the line].
 *
 * Conditioning on where the row stood before the crossing stick, and integrating by parts
 * against the renewal function m, gives E[X_N] = μ·m(t) − ∫₀ᵗ r f(r) m(t − r) dr for a
 * density f. The integrand has corners wherever m does, so the integral is taken piece by
 * piece between them.
 */
export function meanCrossingStick(dist: Dist, target: number): number {
  switch (dist.kind) {
    case 'fixed':
      return dist.length;
    case 'exponential':
      // The crossing stick is what lies ahead of the line (memoryless, mean μ) plus what lies
      // behind it, which is an exponential cut off at the start of the row.
      return dist.mean * (2 - Math.exp(-target / dist.mean));
    case 'twopoint': {
      let total = 0;
      twoPointStates(dist, target, (_n, laid, probability) => {
        const room = target + TIE_SLACK - laid;
        if (dist.short > room) total += probability * dist.pShort * dist.short;
        if (dist.long > room) total += probability * (1 - dist.pShort) * dist.long;
      });
      return total;
    }
    case 'uniform':
    case 'triangular': {
      const upper = Math.min(target, dist.max);
      const unit = dist.kind === 'uniform' ? dist.max : dist.max / 2;
      const cuts = new Set<number>([0, upper]);
      if (dist.kind === 'triangular' && dist.max / 2 < upper) cuts.add(dist.max / 2);
      for (let r = target % unit; r < upper; r += unit) if (r > 0) cuts.add(r);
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
          weights.push(half * GAUSS.weights[k] * r * density(dist, r));
        });
      }
      const m = meanCounts(dist, [target, ...points.map((r) => target - r)]);
      let integral = 0;
      for (let i = 0; i < points.length; i++) integral += weights[i] * m[i + 1];
      return meanLength(dist) * m[0] - integral;
    }
  }
}

export interface Theory {
  /** P(N > n), n = 0, 1, … */
  tails: Float64Array;
  /** P(N = n), same indexing; pmf[0] = 0. */
  pmf: Float64Array;
  meanCount: number;
  varCount: number;
  /** Wald's identity: E[total at stopping] = E[N]·E[X]. */
  meanTotal: number;
  meanOvershoot: number;
  meanCrossing: number;
  meanStick: number;
}

export function theoryOf(dist: Dist, target: number): Theory {
  const t = tails(dist, target);
  const pmf = new Float64Array(t.length + 1);
  for (let n = 1; n <= t.length; n++) pmf[n] = Math.max(0, t[n - 1] - (n < t.length ? t[n] : 0));
  let mean = 0;
  let square = 0;
  for (let n = t.length - 1; n >= 0; n--) {
    mean += t[n];
    // E[N²] = Σ (2n + 1) P(N > n)
    square += (2 * n + 1) * t[n];
  }
  const mu = meanLength(dist);
  return {
    tails: t,
    pmf,
    meanCount: mean,
    varCount: Math.max(0, square - mean * mean),
    meanTotal: mean * mu,
    meanOvershoot: mean * mu - target,
    meanCrossing: meanCrossingStick(dist, target),
    meanStick: mu,
  };
}
