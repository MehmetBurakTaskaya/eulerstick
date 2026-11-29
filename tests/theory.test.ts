import { describe, expect, it } from 'vitest';
import {
  ASYMPTOTE,
  MEAN_STICK,
  closedFormMeanCount,
  createRng,
  meanCount,
  meanCounts,
  meanCrossingStick,
  simulateMany,
  summarise,
  tails,
  theoryOf,
} from '../src/sim';

const E = Math.E;

function simulate(target: number, runs: number, stream: number) {
  const tally = simulateMany(target, createRng(1958, stream), runs);
  return { tally, summary: summarise(tally, target) };
}

describe('a 1 m target', () => {
  const theory = theoryOf(1);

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
    const { tally, summary } = simulate(1, runs, 1);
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
    const { summary } = simulate(1, 1_000_000, 2);
    expect(summary.meanTotal).toBeCloseTo(E / 2, 2);
    expect(summary.meanLast).toBeCloseTo(2 - E / 2, 2);
  });

  it('has probabilities that add up to one', () => {
    expect(theory.pmf.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });
});

describe('other targets', () => {
  it.each([0.1, 0.25, 0.5, 0.8, 1])('has E[N] = e^x at x = %s', (x) => {
    expect(meanCount(x)).toBeCloseTo(Math.exp(x), 12);
    expect(closedFormMeanCount(x)).toBeCloseTo(Math.exp(x), 12);
    const runs = 400_000;
    const { summary } = simulate(x, runs, 10 + Math.round(x * 100));
    const sd = Math.sqrt(theoryOf(x).varCount);
    expect(Math.abs(summary.meanCount - Math.exp(x))).toBeLessThan((4 * sd) / Math.sqrt(runs));
  });

  it('has P(N > n) = xⁿ/n! below one metre', () => {
    const t = tails(0.6);
    let term = 1;
    for (let n = 1; n <= 8; n++) {
      term *= 0.6 / n;
      expect(t[n]).toBeCloseTo(term, 13);
    }
  });

  it('follows the closed form beyond one metre: m(2) = e² − e', () => {
    expect(closedFormMeanCount(2)).toBeCloseTo(E * E - E, 12);
    expect(meanCount(2)).toBeCloseTo(E * E - E, 11);
  });

  it('follows the closed form at 3.5 m', () => {
    // Written out term by term for t = 3.5.
    const byHand =
      Math.exp(3.5) -
      2.5 * Math.exp(2.5) +
      (1.5 ** 2 * Math.exp(1.5)) / 2 -
      (0.5 ** 3 * Math.exp(0.5)) / 6;
    expect(closedFormMeanCount(3.5)).toBeCloseTo(byHand, 12);
    expect(meanCount(3.5)).toBeCloseTo(byHand, 10);
  });

  it.each([2, 3.5])('is matched by simulation at t = %s', (t) => {
    const runs = 1_000_000;
    const theory = theoryOf(t);
    const { tally, summary } = simulate(t, runs, 40 + t * 2);
    expect(Math.abs(summary.meanCount - closedFormMeanCount(t))).toBeLessThan(
      4 * Math.sqrt(theory.varCount / runs),
    );
    expect(summary.varCount / theory.varCount).toBeCloseTo(1, 1);
    expect(summary.meanLast).toBeCloseTo(theory.meanCrossing, 2);
    for (let n = 1; n < theory.pmf.length && n < 14; n++) {
      const p = theory.pmf[n];
      expect(Math.abs(tally.hist[n] / runs - p)).toBeLessThan(
        4.5 * Math.sqrt((p * (1 - p)) / runs) + 1e-9,
      );
    }
  });

  it('agrees between the closed form and the stable evaluation up to 10 m', () => {
    const targets = Array.from({ length: 100 }, (_, i) => (i + 1) / 10);
    const stable = meanCounts(targets);
    targets.forEach((t, i) => expect(stable[i]).toBeCloseTo(closedFormMeanCount(t), 8));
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
      const m = points.map((s) => (s === 0 ? 1 : closedFormMeanCount(s)));
      for (let i = 0; i <= steps; i++) {
        integral += m[i] * (i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2);
      }
      integral *= h / 3;
      expect(1 + integral).toBeCloseTo(closedFormMeanCount(t), 5);
    }
  });

  it('approaches 2t + 2/3', () => {
    const line = (t: number) => ASYMPTOTE.slope * t + ASYMPTOTE.intercept;
    expect(line(3)).toBeCloseTo(6 + 2 / 3, 12);
    expect(Math.abs(meanCount(3) - line(3))).toBeLessThan(0.01);
    expect(Math.abs(meanCount(6) - line(6))).toBeLessThan(1e-4);
    expect(Math.abs(meanCount(10) - line(10))).toBeLessThan(1e-8);
    expect(Math.abs(meanCount(40) - line(40))).toBeLessThan(1e-9);
    const { summary } = simulate(10, 400_000, 60);
    expect(Math.abs(summary.meanCount - line(10))).toBeLessThan(5 * summary.seCount);
  });
});

describe("Wald's identity", () => {
  it.each([0.5, 1, 4.3])('holds at %s m: mean height = mean count × mean stick', (target) => {
    const { summary } = simulate(target, 500_000, 100);
    const theory = theoryOf(target);
    // Within the sample, and against theory.
    expect(summary.meanTotal).toBeCloseTo(theory.meanCount * MEAN_STICK, 2);
    expect(summary.meanTotal / (summary.meanCount * MEAN_STICK)).toBeCloseTo(1, 2);
    expect(theory.meanTotal - target).toBeCloseTo(theory.meanOvershoot, 12);
    expect(summary.meanTotal).toBeGreaterThan(target);
  });
});

describe('the crossing stick', () => {
  it('is longer than the average stick', () => {
    for (const target of [0.5, 1, 2.5]) {
      expect(meanCrossingStick(target)).toBeGreaterThan(MEAN_STICK);
    }
  });

  it('heads for the length-biased mean E[X²]/E[X] = 2/3 on a tall stack', () => {
    expect(meanCrossingStick(10)).toBeCloseTo(2 / 3, 6);
  });
});
