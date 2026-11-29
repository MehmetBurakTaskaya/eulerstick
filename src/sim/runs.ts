import { lengthFrom, type Dist } from './lengths';
import { createRng, seedState, type Rng } from './rng';

/**
 * A run ends with the first stick that takes the total strictly past the target. A total that
 * lands exactly on the line has not passed it. The slack keeps that rule honest for fixed
 * lengths in floating point: ten sticks of 0.1 m add up to 0.9999999999999999, and three of
 * them to 0.30000000000000004.
 */
export const TIE_SLACK = 1e-9;

export function passes(total: number, target: number): boolean {
  return total > target + TIE_SLACK;
}

export interface RunResult {
  /** Sticks laid, including the one that crossed. */
  count: number;
  /** Total length when the run stopped. */
  total: number;
  /** Length of the stick that crossed the line. */
  last: number;
}

export function simulateRun(dist: Dist, target: number, rng: Rng, out?: RunResult): RunResult {
  let total = 0;
  let count = 0;
  let last: number;
  do {
    last = lengthFrom(dist, rng.next());
    total += last;
    count += 1;
  } while (!passes(total, target));
  const result = out ?? { count: 0, total: 0, last: 0 };
  result.count = count;
  result.total = total;
  result.last = last;
  return result;
}

/** The generator of run number `run` (from 0) under a seed, the same for every lane. */
export function rngOfRun(seed: number, run: number): Rng {
  return createRng(seed, run + 1);
}

/** The sticks of one run, in the order they are laid. */
export function sticksOfRun(dist: Dist, target: number, seed: number, run: number): number[] {
  const rng = rngOfRun(seed, run);
  const sticks: number[] = [];
  let total = 0;
  do {
    const length = lengthFrom(dist, rng.next());
    sticks.push(length);
    total += length;
  } while (!passes(total, target));
  return sticks;
}

/** Counts above this share the last histogram bin. */
export const HIST_MAX = 1023;

export interface Tally {
  runs: number;
  sumCount: number;
  sumCount2: number;
  sumTotal: number;
  sumLast: number;
  /** hist[n] is the number of runs that took n sticks. */
  hist: Float64Array;
}

export function createTally(): Tally {
  return {
    runs: 0,
    sumCount: 0,
    sumCount2: 0,
    sumTotal: 0,
    sumLast: 0,
    hist: new Float64Array(HIST_MAX + 1),
  };
}

export function addRun(tally: Tally, run: RunResult): void {
  tally.runs += 1;
  tally.sumCount += run.count;
  tally.sumCount2 += run.count * run.count;
  tally.sumTotal += run.total;
  tally.sumLast += run.last;
  tally.hist[Math.min(run.count, HIST_MAX)] += 1;
}

export function mergeTally(into: Tally, from: Tally): void {
  into.runs += from.runs;
  into.sumCount += from.sumCount;
  into.sumCount2 += from.sumCount2;
  into.sumTotal += from.sumTotal;
  into.sumLast += from.sumLast;
  for (let i = 0; i <= HIST_MAX; i++) into.hist[i] += from.hist[i];
}

/** Many runs from one generator, for work that does not need to address runs one by one. */
export function simulateMany(
  dist: Dist,
  target: number,
  rng: Rng,
  runs: number,
  tally: Tally = createTally(),
): Tally {
  const scratch: RunResult = { count: 0, total: 0, last: 0 };
  for (let i = 0; i < runs; i++) addRun(tally, simulateRun(dist, target, rng, scratch));
  return tally;
}

/**
 * The classic case, uniform sticks up to 1 m and a 1 m target, with the generator written
 * into the loop. It draws exactly the numbers simulateMany would from the same stream (a test
 * holds it to that) and is several times faster, which matters at a hundred million runs.
 */
export function countClassic(
  seed: number,
  stream: number,
  runs: number,
): { runs: number; sumCount: number; sumCount2: number } {
  let [a, b, c, d] = seedState(seed, stream);
  let sumCount = 0;
  let sumCount2 = 0;
  for (let i = 0; i < runs; i++) {
    let total = 0;
    let count = 0;
    do {
      let t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      const high = t >>> 0;
      t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      total += (high * 2097152 + (t >>> 11)) / 9007199254740992;
      count += 1;
    } while (!(total > 1 + TIE_SLACK));
    sumCount += count;
    sumCount2 += count * count;
  }
  return { runs, sumCount, sumCount2 };
}

export interface Summary {
  runs: number;
  meanCount: number;
  /** Sample variance of the count. */
  varCount: number;
  /** Standard error of the mean count. */
  seCount: number;
  meanTotal: number;
  meanOvershoot: number;
  meanLast: number;
}

export function summarise(tally: Tally, target: number): Summary {
  const n = tally.runs;
  const meanCount = n > 0 ? tally.sumCount / n : NaN;
  const varCount =
    n > 1 ? Math.max(0, (tally.sumCount2 - n * meanCount * meanCount) / (n - 1)) : NaN;
  const meanTotal = n > 0 ? tally.sumTotal / n : NaN;
  return {
    runs: n,
    meanCount,
    varCount,
    seCount: Math.sqrt(varCount / n),
    meanTotal,
    meanOvershoot: meanTotal - target,
    meanLast: n > 0 ? tally.sumLast / n : NaN,
  };
}

/**
 * How many leading digits of an estimate agree with the true value, counting the digit before
 * the decimal point. Digits are compared as written, without rounding: 2.7179 has three
 * digits of e = 2.71828… right.
 */
export function matchingDigits(estimate: number, truth: number, maxDigits = 12): number {
  if (!Number.isFinite(estimate) || estimate < 0) return 0;
  // Compared as decimal strings: peeling digits off with arithmetic turns 2.8 into 2.79999….
  const a = estimate.toFixed(maxDigits + 2).replace('.', '');
  const b = truth.toFixed(maxDigits + 2).replace('.', '');
  if (a.length !== b.length) return 0;
  let digits = 0;
  while (digits < maxDigits && a[digits] === b[digits]) digits += 1;
  return digits;
}
