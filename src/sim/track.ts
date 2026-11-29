import type { Dist } from './lengths';
import { addRun, createTally, rngOfRun, simulateRun, type RunResult, type Tally } from './runs';

/** Run counts up to this are all kept; after that the trace thins out geometrically. */
const DENSE = 256;
const GROWTH = 1.02;

/** A lane's totals plus the running average as it stood along the way. */
export interface Track {
  tally: Tally;
  /** Number of runs at each recorded point. */
  at: number[];
  /** Mean count after that many runs. */
  mean: number[];
  nextAt: number;
}

export function createTrack(): Track {
  return { tally: createTally(), at: [], mean: [], nextAt: 1 };
}

export function record(track: Track, run: RunResult): void {
  addRun(track.tally, run);
  const n = track.tally.runs;
  if (n < track.nextAt) return;
  track.at.push(n);
  track.mean.push(track.tally.sumCount / n);
  // On a logarithmic axis evenly spaced points are a waste: fifty per factor of e is plenty.
  track.nextAt = n < DENSE ? n + 1 : Math.ceil(n * GROWTH);
}

/**
 * Brings a track up to `upTo` finished runs, drawing each run from its own numbered stream.
 * Run k is therefore the same run in every lane that shares the seed and the distribution:
 * a lane with a budget of 1,000 runs starts with exactly the ten runs of a 10-run lane.
 */
export function advanceTrack(
  track: Track,
  dist: Dist,
  target: number,
  seed: number,
  upTo: number,
): void {
  const scratch: RunResult = { count: 0, total: 0, last: 0 };
  for (let run = track.tally.runs; run < upTo; run++) {
    record(track, simulateRun(dist, target, rngOfRun(seed, run), scratch));
  }
}
