/// <reference lib="webworker" />
import { countClassic } from '../sim';

export type BulkRequest =
  { type: 'digits'; id: number; seed: number; from: number; runs: number } | { type: 'cancel' };

export interface BulkReply {
  id: number;
  /** Index of the next chunk, to resume from. */
  next: number;
  runs: number;
  sumCount: number;
  sumCount2: number;
  done: boolean;
}

const DIGIT_STREAM = 1_000_000_000;

/**
 * Chunks start small so the first estimates arrive at once, double until a million runs and
 * stay there. The size depends only on the index, so a paused job resumes on the same numbers.
 */
function chunkSize(index: number): number {
  return Math.min(1_000_000, 1000 * Math.pow(2, Math.floor(index / 2)));
}

let active = 0;
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const send = (reply: BulkReply) => (self as DedicatedWorkerGlobalScope).postMessage(reply);

async function digits(request: Extract<BulkRequest, { type: 'digits' }>): Promise<void> {
  let index = request.from;
  let left = request.runs;
  while (left > 0 && active === request.id) {
    const size = Math.min(left, chunkSize(index));
    const tally = countClassic(request.seed, DIGIT_STREAM + index, size);
    index += 1;
    left -= size;
    send({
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

self.addEventListener('message', (event: MessageEvent<BulkRequest>) => {
  const request = event.data;
  if (request.type === 'cancel') {
    active = 0;
  } else {
    active = request.id;
    void digits(request);
  }
});
