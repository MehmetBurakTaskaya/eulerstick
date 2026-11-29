import { describe, expect, it } from 'vitest';
import { MEAN_STICK, THEORY, createRng, simulateMany, summarise } from '../src/sim';

const E = Math.E;

function simulate(runs: number, stream: number) {
  const tally = simulateMany(createRng(1958, stream), runs);
  return { tally, summary: summarise(tally) };
}

describe('the exact values', () => {
  it('has P(N > n) = 1/n! and P(N = n) = (n − 1)/n!', () => {
    let factorial = 1;
    expect(THEORY.tails[0]).toBe(1);
    expect(THEORY.pmf[1]).toBe(0);
    for (let n = 1; n <= 12; n++) {
      factorial *= n;
      expect(THEORY.tails[n]).toBeCloseTo(1 / factorial, 15);
      expect(THEORY.pmf[n]).toBeCloseTo((n - 1) / factorial, 15);
    }
  });

  it('has partial sums of the series that climb to e', () => {
    const expected = [1, 2, 2.5, 2.66667, 2.70833, 2.71667, 2.71806, 2.71825, 2.71828];
    let partial = 0;
    expected.forEach((value, n) => {
      partial += THEORY.tails[n];
      expect(partial).toBeCloseTo(value, 5);
    });
  });

  it('has mean e and variance 3e − e²', () => {
    expect(THEORY.meanCount).toBeCloseTo(E, 14);
    expect(THEORY.varCount).toBeCloseTo(3 * E - E * E, 12);
  });

  it('has probabilities that add up to one', () => {
    expect(THEORY.pmf.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 14);
  });

  it('ends at e/2 metres on average, with a crossing stick of 2 − e/2', () => {
    expect(THEORY.meanTotal).toBeCloseTo(E / 2, 14);
    expect(THEORY.meanOvershoot).toBeCloseTo(E / 2 - 1, 14);
    expect(THEORY.meanCrossing).toBeCloseTo(2 - E / 2, 14);
    expect(THEORY.meanCrossing).toBeGreaterThan(MEAN_STICK);
  });

  it('has a crossing-stick mean that agrees with integrating over where the stack stood', () => {
    // A stack passes through height s below the line with density e^s; from there the next
    // stick crosses with probability s and then averages 1 − s/2. Simpson's rule on that.
    const steps = 2000;
    const h = 1 / steps;
    let integral = 0;
    for (let i = 0; i <= steps; i++) {
      const s = i * h;
      const f = Math.exp(s) * s * (1 - s / 2);
      integral += f * (i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2);
    }
    expect((integral * h) / 3).toBeCloseTo(THEORY.meanCrossing, 9);
  });
});

describe('the simulation against the exact values', () => {
  it('matches the mean, the variance and every P(N = n)', () => {
    const runs = 2_000_000;
    const { tally, summary } = simulate(runs, 1);
    expect(Math.abs(summary.meanCount - E)).toBeLessThan(4 * Math.sqrt(THEORY.varCount / runs));
    expect(summary.varCount).toBeCloseTo(3 * E - E * E, 2);
    expect(tally.hist[0]).toBe(0);
    expect(tally.hist[1]).toBe(0);
    for (let n = 2; n <= 9; n++) {
      const p = THEORY.pmf[n];
      const se = Math.sqrt((p * (1 - p)) / runs);
      expect(Math.abs(tally.hist[n] / runs - p)).toBeLessThan(4.5 * se);
    }
  });

  it('matches 1/n! for the share of runs that needed more than n sticks', () => {
    const runs = 2_000_000;
    const { tally } = simulate(runs, 3);
    let atMost = 0;
    for (let n = 0; n <= 8; n++) {
      atMost += tally.hist[n];
      const p = THEORY.tails[n];
      const se = Math.sqrt((p * (1 - p)) / runs);
      expect(Math.abs(1 - atMost / runs - p)).toBeLessThan(4.5 * se + 1e-12);
    }
  });

  it("obeys Wald's identity and the crossing-stick mean", () => {
    const { summary } = simulate(1_000_000, 2);
    expect(summary.meanTotal).toBeCloseTo(E / 2, 2);
    expect(summary.meanTotal / (summary.meanCount * MEAN_STICK)).toBeCloseTo(1, 2);
    expect(summary.meanOvershoot).toBeCloseTo(E / 2 - 1, 2);
    expect(summary.meanLast).toBeCloseTo(2 - E / 2, 2);
  });
});
