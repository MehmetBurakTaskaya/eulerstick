import { describe, expect, it } from 'vitest';
import {
  advanceTrack,
  countClassic,
  createRng,
  createTally,
  createTrack,
  matchingDigits,
  mergeTally,
  rngOfRun,
  simulateMany,
  simulateRun,
  sticksOfRun,
  summarise,
} from '../src/sim';

describe('seeded runs', () => {
  it('gives the same sticks for the same seed and run number', () => {
    expect(sticksOfRun(1, 2718, 41)).toEqual(sticksOfRun(1, 2718, 41));
    const a = simulateMany(1, createRng(5, 1), 5000);
    const b = simulateMany(1, createRng(5, 1), 5000);
    expect(a.sumCount).toBe(b.sumCount);
    expect(a.sumTotal).toBe(b.sumTotal);
    expect(Array.from(a.hist)).toEqual(Array.from(b.hist));
  });

  it('gives different sticks for another seed or another run', () => {
    const base = sticksOfRun(3, 2718, 0);
    expect(sticksOfRun(3, 2719, 0)).not.toEqual(base);
    expect(sticksOfRun(3, 2718, 1)).not.toEqual(base);
  });

  it('agrees between the stick list and the summary of the same run', () => {
    for (let run = 0; run < 200; run++) {
      const sticks = sticksOfRun(2, 9, run);
      const result = simulateRun(2, rngOfRun(9, run));
      expect(result.count).toBe(sticks.length);
      expect(result.last).toBe(sticks[sticks.length - 1]);
      expect(result.total).toBeCloseTo(
        sticks.reduce((a, b) => a + b, 0),
        12,
      );
    }
  });

  it('stops with the first stick that passes the target and not before', () => {
    for (let run = 0; run < 500; run++) {
      const sticks = sticksOfRun(2.5, 77, run);
      const total = sticks.reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(2.5);
      expect(total - sticks[sticks.length - 1]).toBeLessThanOrEqual(2.5);
    }
  });

  it('draws stick lengths evenly between 0 and 1 m', () => {
    const rng = createRng(11, 4);
    const n = 400000;
    const tenths = new Array<number>(10).fill(0);
    let s1 = 0;
    let s2 = 0;
    for (let i = 0; i < n; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      tenths[Math.floor(x * 10)] += 1;
      s1 += x;
      s2 += x * x;
    }
    expect(Math.abs(s1 / n - 0.5)).toBeLessThan(5 * Math.sqrt(1 / 12 / n));
    expect(s2 / n).toBeCloseTo(1 / 3, 2);
    for (const count of tenths) expect(Math.abs(count / n - 0.1)).toBeLessThan(0.003);
  });

  it('counts with the inlined generator exactly as the general loop does', () => {
    const general = simulateMany(1, createRng(1958, 12345), 20000);
    const fast = countClassic(1958, 12345, 20000);
    expect(fast.sumCount).toBe(general.sumCount);
    expect(fast.sumCount2).toBe(general.sumCount2);
  });

  it('merges tallies by adding them', () => {
    const a = simulateMany(1, createRng(1, 1), 1000);
    const b = simulateMany(1, createRng(1, 2), 500);
    const both = createTally();
    mergeTally(both, a);
    mergeTally(both, b);
    expect(both.runs).toBe(1500);
    expect(both.sumCount).toBe(a.sumCount + b.sumCount);
    expect(summarise(both, 1).meanTotal).toBeCloseTo((a.sumTotal + b.sumTotal) / 1500, 12);
  });
});

describe('lanes with a run budget', () => {
  const lane = (budget: number, seed = 1958) => {
    const track = createTrack();
    advanceTrack(track, 1, seed, budget);
    return track;
  };

  it('does exactly as many runs as the budget', () => {
    for (const budget of [10, 1000, 20000]) {
      const track = lane(budget);
      expect(track.tally.runs).toBe(budget);
      expect(track.at[track.at.length - 1]).toBeLessThanOrEqual(budget);
      // Asking again for the same number of runs adds nothing.
      advanceTrack(track, 1, 1958, budget);
      expect(track.tally.runs).toBe(budget);
    }
  });

  it('nests: a longer lane starts with the runs of a shorter one', () => {
    const short = lane(10);
    const middle = lane(1000);
    const long = createTrack();
    advanceTrack(long, 1, 1958, 10);
    expect(long.tally.sumCount).toBe(short.tally.sumCount);
    expect(long.tally.sumTotal).toBe(short.tally.sumTotal);
    expect(Array.from(long.tally.hist)).toEqual(Array.from(short.tally.hist));
    advanceTrack(long, 1, 1958, 1000);
    expect(long.tally.sumCount).toBe(middle.tally.sumCount);
    expect(long.tally.sumTotal).toBe(middle.tally.sumTotal);
    advanceTrack(long, 1, 1958, 20000);
    // The running average recorded along the way passes through the shorter lanes' results.
    expect(long.mean[long.at.indexOf(10)]).toBe(short.tally.sumCount / 10);
  });

  it('is the same in one go or in pieces, and different for another seed', () => {
    const whole = lane(5000);
    const pieces = createTrack();
    for (const stop of [1, 7, 300, 4999, 5000]) advanceTrack(pieces, 1, 1958, stop);
    expect(pieces.tally.sumCount).toBe(whole.tally.sumCount);
    expect(pieces.tally.sumCount2).toBe(whole.tally.sumCount2);
    expect(pieces.mean).toEqual(whole.mean);
    expect(lane(5000, 1959).tally.sumCount).not.toBe(whole.tally.sumCount);
  });

  it('matches the list of sticks run by run', () => {
    const track = lane(50);
    let sticks = 0;
    for (let run = 0; run < 50; run++) sticks += sticksOfRun(1, 1958, run).length;
    expect(track.tally.sumCount).toBe(sticks);
  });

  it('lands within two standard errors of e about as often as it should', () => {
    // 400 seeds of a 1,000-run lane: the funnel is a 95% statement at any one run count.
    const sd = Math.sqrt(3 * Math.E - Math.E * Math.E);
    let inside = 0;
    for (let seed = 0; seed < 400; seed++) {
      const mean = lane(1000, seed).tally.sumCount / 1000;
      if (Math.abs(mean - Math.E) < (2 * sd) / Math.sqrt(1000)) inside += 1;
    }
    expect(inside / 400).toBeGreaterThan(0.91);
    expect(inside / 400).toBeLessThan(0.99);
  });
});

describe('counting correct digits', () => {
  it('compares digit by digit without rounding', () => {
    expect(matchingDigits(2.7179, Math.E)).toBe(3);
    expect(matchingDigits(2.71828, Math.E)).toBe(6);
    expect(matchingDigits(2.8, Math.E)).toBe(1);
    expect(matchingDigits(3.1, Math.E)).toBe(0);
    expect(matchingDigits(NaN, Math.E)).toBe(0);
  });
});
