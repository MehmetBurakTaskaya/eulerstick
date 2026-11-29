export interface Rng {
  /** Uniform on [0, 1), 53 random bits. */
  next(): number;
}

function scramble(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** The four words of sfc32 state for a (seed, stream) pair, already warmed up. */
export function seedState(seed: number, stream = 0): [number, number, number, number] {
  let a = scramble(seed >>> 0);
  let b = scramble((stream >>> 0) ^ 0x51ed270b);
  let c = scramble(a ^ Math.imul(b, 0x2c1b3c6d) ^ 0x297a2d39);
  let d = 1;
  for (let i = 0; i < 12; i++) {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
  }
  return [a, b, c, d];
}

/**
 * sfc32, seeded from a (seed, stream) pair. Every run of sticks gets a stream of its own, so
 * run 40 is the same run whether or not runs 1 to 39 were ever drawn, and all three lanes can
 * read the same numbers for it.
 */
export function createRng(seed: number, stream = 0): Rng {
  let [a, b, c, d] = seedState(seed, stream);
  const next32 = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  return {
    // Two outputs per number: 32 bits alone would put every stick length on a grid of 2^-32,
    // coarse enough to show in the far digits of a hundred million runs.
    next: () => (next32() * 2097152 + (next32() >>> 11)) / 9007199254740992,
  };
}
