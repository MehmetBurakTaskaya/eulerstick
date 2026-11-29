/// <reference lib="webworker" />
import { countClassic, createRng, createTally, simulateMany, summarise, type Dist } from '../sim';

export type BulkRequest =
  | { type: 'digits'; id: number; seed: number; from: number; runs: number }
  | { type: 'explore'; id: number; seed: number; lanes: Dist[]; targets: number[]; runs: number }
  | { type: 'cancel'; job: 'digits' | 'explore' };

export type BulkReply =
  | {
      type: 'digits';
      id: number;
      /** Index of the next chunk, to resume from. */
      next: number;
      runs: number;
      sumCount: number;
      sumCount2: number;
      done: boolean;
    }
  | {
      type: 'explore';
      id: number;
      lane: number;
      target: number;
      mean: number;
      se: number;
      done: boolean;
    };

const DIGIT_STREAM = 1_000_000_000;
const EXPLORE_STREAM = 2_000_000_000;

/**
 * Chunks start small so the first estimates arrive at once, double until a million runs and
 * stay there. The size depends only on the index, so a paused job resumes on the same numbers.
 */
function chunkSize(index: number): number {
  return Math.min(1_000_000, 1000 * Math.pow(2, Math.floor(index / 2)));
}

const active = { digits: 0, explore: 0 };
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const send = (reply: BulkReply) => (self as DedicatedWorkerGlobalScope).postMessage(reply);

async function digits(request: Extract<BulkRequest, { type: 'digits' }>): Promise<void> {
  let index = request.from;
  let left = request.runs;
  while (left > 0 && active.digits === request.id) {
    const size = Math.min(left, chunkSize(index));
    const tally = countClassic(request.seed, DIGIT_STREAM + index, size);
    index += 1;
    left -= size;
    send({
      type: 'digits',
      id: request.id,
      next: index,
      runs: tally.runs,
      sumCount: tally.sumCount,
      sumCount2: tally.sumCount2,
      done: left <= 0,
    });
    // Lets a cancel message through between chunks.
    await pause();
  }
}

async function explore(request: Extract<BulkRequest, { type: 'explore' }>): Promise<void> {
  const { lanes, targets } = request;
  for (let k = 0; k < targets.length; k++) {
    for (let lane = 0; lane < lanes.length; lane++) {
      if (active.explore !== request.id) return;
      const rng = createRng(request.seed, EXPLORE_STREAM + lane * 10_000 + k);
      const tally = simulateMany(lanes[lane], targets[k], rng, request.runs, createTally());
      const summary = summarise(tally, targets[k]);
      send({
        type: 'explore',
        id: request.id,
        lane,
        target: targets[k],
        mean: summary.meanCount,
        se: summary.seCount,
        done: k === targets.length - 1 && lane === lanes.length - 1,
      });
      await pause();
    }
  }
}

self.addEventListener('message', (event: MessageEvent<BulkRequest>) => {
  const request = event.data;
  if (request.type === 'cancel') {
    active[request.job] = 0;
  } else if (request.type === 'digits') {
    active.digits = request.id;
    void digits(request);
  } else {
    active.explore = request.id;
    void explore(request);
  }
});
