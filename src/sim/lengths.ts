/** How the length of one stick is drawn. All lengths are in metres. */
export type Dist =
  | { kind: 'uniform'; max: number }
  | { kind: 'exponential'; mean: number }
  | { kind: 'triangular'; max: number }
  | { kind: 'twopoint'; short: number; long: number; pShort: number }
  | { kind: 'fixed'; length: number };

export type DistKind = Dist['kind'];

export const DIST_KINDS: readonly DistKind[] = [
  'uniform',
  'exponential',
  'triangular',
  'twopoint',
  'fixed',
];

/**
 * Turns one uniform number into a stick length by inverting the distribution function.
 * Every lane feeds the same uniform numbers through its own inverse, so the n-th stick of a
 * run sits at the same quantile in all three lanes.
 */
export function lengthFrom(dist: Dist, u: number): number {
  switch (dist.kind) {
    case 'uniform':
      return dist.max * u;
    case 'exponential':
      return -dist.mean * Math.log(1 - u);
    case 'triangular':
      return u < 0.5 ? dist.max * Math.sqrt(u / 2) : dist.max * (1 - Math.sqrt((1 - u) / 2));
    case 'twopoint':
      return u < dist.pShort ? dist.short : dist.long;
    case 'fixed':
      return dist.length;
  }
}

export function meanLength(dist: Dist): number {
  switch (dist.kind) {
    case 'uniform':
    case 'triangular':
      return dist.max / 2;
    case 'exponential':
      return dist.mean;
    case 'twopoint':
      return dist.pShort * dist.short + (1 - dist.pShort) * dist.long;
    case 'fixed':
      return dist.length;
  }
}

/** E[X²]. */
export function secondMoment(dist: Dist): number {
  switch (dist.kind) {
    case 'uniform':
      return (dist.max * dist.max) / 3;
    case 'triangular':
      // Variance of the symmetric triangle on (0, W) is W²/24.
      return (dist.max * dist.max * 7) / 24;
    case 'exponential':
      return 2 * dist.mean * dist.mean;
    case 'twopoint':
      return dist.pShort * dist.short ** 2 + (1 - dist.pShort) * dist.long ** 2;
    case 'fixed':
      return dist.length ** 2;
  }
}

/**
 * The mean of the length-biased distribution, E[X²]/E[X]: what the stick covering a point far
 * down the row averages, because long sticks cover more points than short ones.
 */
export function lengthBiasedMean(dist: Dist): number {
  return secondMoment(dist) / meanLength(dist);
}

/** The longest stick the distribution can produce, or Infinity. */
export function longestStick(dist: Dist): number {
  switch (dist.kind) {
    case 'uniform':
    case 'triangular':
      return dist.max;
    case 'exponential':
      return Infinity;
    case 'twopoint':
      return Math.max(dist.short, dist.long);
    case 'fixed':
      return dist.length;
  }
}

/** True if the total can land exactly on the target with positive probability. */
export function isLattice(dist: Dist): boolean {
  return dist.kind === 'fixed' || dist.kind === 'twopoint';
}
