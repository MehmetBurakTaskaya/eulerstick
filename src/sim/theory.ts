import { MEAN_STICK, TARGET } from './runs';

/** Terms of the series kept; 1/20! is far below anything a double can add to e. */
const TERMS = 20;

export interface Theory {
  /** P(N > n) = 1/n!: the chance that the first n sticks still fit under the metre. */
  tails: Float64Array;
  /** P(N = n) = (n − 1)/n!; pmf[0] = pmf[1] = 0. */
  pmf: Float64Array;
  /** E[N] = Σ 1/n! = e. */
  meanCount: number;
  /** Var(N) = 3e − e². */
  varCount: number;
  /** Wald's identity: E[height at stopping] = E[N]·E[X] = e/2. */
  meanTotal: number;
  meanOvershoot: number;
  /** E[length of the stick that crosses the line] = 2 − e/2. */
  meanCrossing: number;
}

function build(): Theory {
  const tails = new Float64Array(TERMS + 1);
  const pmf = new Float64Array(TERMS + 2);
  tails[0] = 1;
  for (let n = 1; n <= TERMS; n++) tails[n] = tails[n - 1] / n;
  for (let n = 1; n <= TERMS + 1; n++) pmf[n] = tails[n - 1] - (n <= TERMS ? tails[n] : 0);
  let mean = 0;
  let square = 0;
  // Summed from the small end, so the tiny terms are not lost against the large ones.
  for (let n = TERMS; n >= 0; n--) {
    mean += tails[n];
    // E[N²] = Σ (2n + 1) P(N > n)
    square += (2 * n + 1) * tails[n];
  }
  return {
    tails,
    pmf,
    meanCount: mean,
    varCount: square - mean * mean,
    meanTotal: mean * MEAN_STICK,
    meanOvershoot: mean * MEAN_STICK - TARGET,
    // A stack passes through height s below the line with density e^s. From there the next
    // stick crosses with probability s, and a stick that does is uniform on (1 − s, 1) and
    // averages 1 − s/2. Integrating e^s · s · (1 − s/2) over s from 0 to 1 leaves 2 − e/2.
    meanCrossing: 2 - Math.E / 2,
  };
}

/** Exact values for sticks drawn evenly between 0 and 1 m and a 1 m target. */
export const THEORY: Theory = build();
