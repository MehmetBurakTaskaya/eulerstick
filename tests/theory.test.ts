import { describe, expect, it } from 'vitest';
import {
  asymptote,
  createRng,
  meanCount,
  meanCounts,
  meanCrossingStick,
  meanLength,
  simulateMany,
  summarise,
  tails,
  theoryOf,
  uniformMeanCount,
  type Dist,
} from '../src/sim';

const UNIFORM: Dist = { kind: 'uniform', max: 1 };
const E = Math.E;

/** Monte Carlo against a known value, within `sigmas` standard errors. */
function simulate(dist: Dist, target: number, runs: number, stream: number) {
  const tally = simulateMany(dist, target, createRng(1958, stream), runs);
  return { tally, summary: summarise(tally, target) };
}

describe('uniform lengths on (0, 1), target 1 m', () => {
  const theory = theoryOf(UNIFORM, 1);

  it('has P(N > n) = 1/n! and P(N = n) = (n − 1)/n!', () => {
    let factorial = 1;
    for (let n = 1; n <= 12; n++) {
      factorial *= n;
      expect(theory.tails[n]).toBeCloseTo(1 / factorial, 13);
      expect(theory.pmf[n]).toBeCloseTo((n - 1) / factorial, 13);
    }
  });

  it('has mean e and variance 3e − e²', () => {
    expect(theory.meanCount).toBeCloseTo(E, 12);
    expect(theory.varCount).toBeCloseTo(3 * E - E * E, 11);
  });

  it('is matched by simulation: the mean, the variance and every P(N = n)', () => {
    const runs = 2_000_000;
    const { tally, summary } = simulate(UNIFORM, 1, runs, 1);
    expect(Math.abs(summary.meanCount - E)).toBeLessThan(4 * Math.sqrt(theory.varCount / runs));
    expect(summary.varCount).toBeCloseTo(3 * E - E * E, 2);
    expect(tally.hist[1]).toBe(0);
    for (let n = 2; n <= 9; n++) {
      const p = theory.pmf[n];
      const se = Math.sqrt((p * (1 - p)) / runs);
      expect(Math.abs(tally.hist[n] / runs - p)).toBeLessThan(4.5 * se);
    }
  });

  it('stops at e/2 metres on average, with a crossing stick of 2 − e/2', () => {
    expect(theory.meanTotal).toBeCloseTo(E / 2, 12);
    expect(theory.meanOvershoot).toBeCloseTo(E / 2 - 1, 12);
    expect(theory.meanCrossing).toBeCloseTo(2 - E / 2, 10);
    const { summary } = simulate(UNIFORM, 1, 1_000_000, 2);
    expect(summary.meanTotal).toBeCloseTo(E / 2, 2);
    expect(summary.meanLast).toBeCloseTo(2 - E / 2, 2);
  });
});

describe('uniform lengths on (0, 1), other targets', () => {
  it.each([0.1, 0.25, 0.5, 0.8, 1])('has E[N] = e^x at x = %s', (x) => {
    expect(meanCount(UNIFORM, x)).toBeCloseTo(Math.exp(x), 12);
    expect(uniformMeanCount(x)).toBeCloseTo(Math.exp(x), 12);
    const runs = 400_000;
    const { summary } = simulate(UNIFORM, x, runs, 10 + Math.round(x * 100));
    const sd = Math.sqrt(theoryOf(UNIFORM, x).varCount);
    expect(Math.abs(summary.meanCount - Math.exp(x))).toBeLessThan((4 * sd) / Math.sqrt(runs));
  });

  it('has P(N > n) = xⁿ/n! below one metre', () => {
    const t = tails(UNIFORM, 0.6);
    let term = 1;
    for (let n = 1; n <= 8; n++) {
      term *= 0.6 / n;
      expect(t[n]).toBeCloseTo(term, 13);
    }
  });

  it('follows the closed form beyond one metre: m(2) = e² − e', () => {
    expect(uniformMeanCount(2)).toBeCloseTo(E * E - E, 12);
    expect(meanCount(UNIFORM, 2)).toBeCloseTo(E * E - E, 11);
  });

  it('follows the closed form at 3.5 m', () => {
    // Written out term by term for t = 3.5.
    const byHand =
      Math.exp(3.5) -
      2.5 * Math.exp(2.5) +
      (1.5 ** 2 * Math.exp(1.5)) / 2 -
      (0.5 ** 3 * Math.exp(0.5)) / 6;
    expect(uniformMeanCount(3.5)).toBeCloseTo(byHand, 12);
    expect(meanCount(UNIFORM, 3.5)).toBeCloseTo(byHand, 10);
  });

  it.each([2, 3.5])('is matched by simulation at t = %s', (t) => {
    const runs = 1_000_000;
    const { summary } = simulate(UNIFORM, t, runs, 40 + t * 2);
    const sd = Math.sqrt(theoryOf(UNIFORM, t).varCount);
    expect(Math.abs(summary.meanCount - uniformMeanCount(t))).toBeLessThan(
      (4 * sd) / Math.sqrt(runs),
    );
  });

  it('agrees between the closed form and the stable evaluation up to 10 m', () => {
    const targets = Array.from({ length: 100 }, (_, i) => (i + 1) / 10);
    const stable = meanCounts(UNIFORM, targets);
    targets.forEach((t, i) => expect(stable[i]).toBeCloseTo(uniformMeanCount(t), 8));
  });

  it('satisfies the renewal equation m(t) = 1 + ∫ m(t − u) du', () => {
    for (const t of [0.7, 1.6, 4.2]) {
      const steps = 2000;
      const lower = Math.max(0, t - 1);
      const h = (t - lower) / steps;
      // Simpson's rule over the part of (t − 1, t) where m is not zero. Corners of m at whole
      // metres are placed on grid points only by luck, so the tolerance is loose.
      let integral = 0;
      const points = Array.from({ length: steps + 1 }, (_, i) => lower + i * h);
      const m = points.map((s) => (s === 0 ? 1 : uniformMeanCount(s)));
      for (let i = 0; i <= steps; i++) {
        integral += m[i] * (i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2);
      }
      integral *= h / 3;
      expect(1 + integral).toBeCloseTo(uniformMeanCount(t), 5);
    }
  });

  it('approaches 2t + 2/3', () => {
    const line = asymptote(UNIFORM);
    expect(line.slope).toBeCloseTo(2, 12);
    expect(line.intercept).toBeCloseTo(2 / 3, 12);
    expect(Math.abs(meanCount(UNIFORM, 3) - (6 + 2 / 3))).toBeLessThan(0.01);
    expect(Math.abs(meanCount(UNIFORM, 6) - (12 + 2 / 3))).toBeLessThan(1e-4);
    expect(Math.abs(meanCount(UNIFORM, 10) - (20 + 2 / 3))).toBeLessThan(1e-8);
    expect(Math.abs(meanCount(UNIFORM, 40) - (80 + 2 / 3))).toBeLessThan(1e-9);
    const runs = 400_000;
    const { summary } = simulate(UNIFORM, 10, runs, 60);
    expect(Math.abs(summary.meanCount - (20 + 2 / 3))).toBeLessThan(5 * summary.seCount);
  });

  it('scales with the stick length: uniform on (0, L) at target t is uniform on (0, 1) at t/L', () => {
    expect(meanCount({ kind: 'uniform', max: 2 }, 1)).toBeCloseTo(Math.exp(0.5), 12);
    expect(meanCount({ kind: 'uniform', max: 0.5 }, 1)).toBeCloseTo(E * E - E, 11);
  });
});

describe('exponential lengths', () => {
  it('makes N − 1 a Poisson count with mean t/μ', () => {
    const dist: Dist = { kind: 'exponential', mean: 0.5 };
    const theory = theoryOf(dist, 1);
    expect(theory.meanCount).toBeCloseTo(3, 12);
    expect(theory.varCount).toBeCloseTo(2, 11);
    let p = Math.exp(-2);
    for (let n = 1; n <= 10; n++) {
      expect(theory.pmf[n]).toBeCloseTo(p, 12);
      p *= 2 / n;
    }
  });

  it('is matched by simulation, with an overshoot of one mean length', () => {
    const dist: Dist = { kind: 'exponential', mean: 0.5 };
    const runs = 1_000_000;
    const { tally, summary } = simulate(dist, 1, runs, 70);
    expect(Math.abs(summary.meanCount - 3)).toBeLessThan(4 * Math.sqrt(2 / runs));
    expect(summary.varCount).toBeCloseTo(2, 1);
    expect(summary.meanOvershoot).toBeCloseTo(0.5, 2);
    expect(summary.meanLast).toBeCloseTo(0.5 * (2 - Math.exp(-2)), 2);
    let p = Math.exp(-2);
    for (let n = 1; n <= 7; n++) {
      expect(Math.abs(tally.hist[n] / runs - p)).toBeLessThan(
        4.5 * Math.sqrt((p * (1 - p)) / runs),
      );
      p *= 2 / n;
    }
  });

  it('has E[N] = 1 + t/μ for other settings', () => {
    expect(meanCount({ kind: 'exponential', mean: 0.05 }, 10)).toBeCloseTo(201, 9);
    expect(meanCount({ kind: 'exponential', mean: 2 }, 0.5)).toBeCloseTo(1.25, 12);
  });
});

describe('fixed lengths', () => {
  it('needs ⌊t/c⌋ + 1 sticks, every time', () => {
    const cases: Array<[number, number, number]> = [
      [0.5, 1, 3],
      [0.51, 1, 2],
      [0.1, 1, 11],
      [0.3, 1, 4],
      [0.25, 10, 41],
      [2, 1, 1],
    ];
    for (const [length, target, expected] of cases) {
      const dist: Dist = { kind: 'fixed', length };
      const theory = theoryOf(dist, target);
      expect(theory.meanCount).toBe(expected);
      expect(theory.varCount).toBe(0);
      expect(theory.pmf[expected]).toBe(1);
      const { tally } = simulate(dist, target, 1000, 80);
      expect(tally.hist[expected]).toBe(1000);
    }
  });
});

describe('triangular and two-point lengths', () => {
  const cases: Array<[Dist, number]> = [
    [{ kind: 'triangular', max: 1 }, 1],
    [{ kind: 'triangular', max: 0.7 }, 3.3],
    [{ kind: 'twopoint', short: 0.1, long: 0.9, pShort: 0.5 }, 1],
    [{ kind: 'twopoint', short: 0.25, long: 0.75, pShort: 0.3 }, 4],
    [{ kind: 'uniform', max: 3 }, 1],
  ];
  it.each(cases)('%o at %s m: count, variance and crossing stick match', (dist, target) => {
    const runs = 1_000_000;
    const theory = theoryOf(dist, target);
    const { tally, summary } = simulate(dist, target, runs, 90);
    const se = Math.sqrt(theory.varCount / runs);
    expect(Math.abs(summary.meanCount - theory.meanCount)).toBeLessThan(4.5 * se + 1e-12);
    expect(summary.varCount / theory.varCount).toBeCloseTo(1, 1);
    expect(summary.meanLast).toBeCloseTo(theory.meanCrossing, 2);
    for (let n = 1; n < theory.pmf.length && n < 14; n++) {
      const p = theory.pmf[n];
      expect(Math.abs(tally.hist[n] / runs - p)).toBeLessThan(
        4.5 * Math.sqrt((p * (1 - p)) / runs) + 1e-9,
      );
    }
  });

  it('has probabilities that add up to one', () => {
    for (const [dist, target] of cases) {
      const total = theoryOf(dist, target).pmf.reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(1, 10);
    }
  });
});

describe("Wald's identity", () => {
  const cases: Array<[Dist, number]> = [
    [UNIFORM, 1],
    [UNIFORM, 4.3],
    [{ kind: 'exponential', mean: 0.5 }, 1],
    [{ kind: 'triangular', max: 1 }, 2],
    [{ kind: 'twopoint', short: 0.2, long: 1.1, pShort: 0.6 }, 3],
    [{ kind: 'fixed', length: 0.3 }, 1],
  ];
  it.each(cases)('%o at %s m: mean total = mean count × mean length', (dist, target) => {
    const runs = 500_000;
    const { summary } = simulate(dist, target, runs, 100);
    const theory = theoryOf(dist, target);
    // Within the sample, and against theory.
    expect(summary.meanTotal).toBeCloseTo(theory.meanCount * meanLength(dist), 2);
    expect(summary.meanTotal / (summary.meanCount * meanLength(dist))).toBeCloseTo(1, 2);
    expect(theory.meanTotal - target).toBeCloseTo(theory.meanOvershoot, 12);
    expect(summary.meanTotal).toBeGreaterThan(target);
  });
});

describe('the crossing stick', () => {
  it('is longer than the average stick whenever lengths vary', () => {
    for (const dist of [
      UNIFORM,
      { kind: 'exponential', mean: 0.5 },
      { kind: 'triangular', max: 1 },
    ] as Dist[]) {
      expect(meanCrossingStick(dist, 1)).toBeGreaterThan(meanLength(dist));
    }
    expect(meanCrossingStick({ kind: 'fixed', length: 0.5 }, 1)).toBe(0.5);
  });

  it('heads for the length-biased mean E[X²]/E[X] on a long row', () => {
    expect(meanCrossingStick(UNIFORM, 10)).toBeCloseTo(2 / 3, 6);
    expect(meanCrossingStick({ kind: 'exponential', mean: 0.5 }, 10)).toBeCloseTo(1, 6);
    expect(meanCrossingStick({ kind: 'triangular', max: 1 }, 10)).toBeCloseTo(7 / 12, 6);
  });
});
