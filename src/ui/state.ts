import type { Dist, DistKind } from '../sim';

export interface AppState {
  lanes: [Dist, Dist, Dist];
  /** Target length in metres. */
  target: number;
  seed: number;
  /** Index into RATES. */
  rate: number;
}

/**
 * Speeds. The slow ones lay one stick at a time; the fast ones finish whole runs, because
 * nobody can follow a stick that is on screen for a hundredth of a second.
 */
export const RATES: ReadonlyArray<{ per: 'stick' | 'run'; value: number }> = [
  { per: 'stick', value: 2 },
  { per: 'stick', value: 4 },
  { per: 'stick', value: 8 },
  { per: 'stick', value: 20 },
  { per: 'run', value: 20 },
  { per: 'run', value: 100 },
  { per: 'run', value: 1000 },
  { per: 'run', value: 10000 },
];

export const LIMITS = {
  target: [0.1, 10],
  uniformMax: [0.2, 5],
  triangularMax: [0.2, 5],
  mean: [0.05, 5],
  length: [0.05, 5],
  share: [0.05, 0.95],
  seed: [0, 999999],
} as const;

export const DEFAULT_STATE: AppState = {
  lanes: [
    { kind: 'uniform', max: 1 },
    { kind: 'exponential', mean: 0.5 },
    { kind: 'fixed', length: 0.5 },
  ],
  target: 1,
  // The year the uniform case was set as a Putnam problem.
  seed: 1958,
  rate: 2,
};

export function cloneState(state: AppState): AppState {
  return { ...state, lanes: state.lanes.map((lane) => ({ ...lane })) as AppState['lanes'] };
}

const clamp = (value: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, value));

/** Lengths live on a centimetre grid, which keeps links short and fixed lengths exact. */
const cm = (value: number) => Math.round(value * 100) / 100;

/** A distribution of the given kind with sensible parameters, keeping the mean where possible. */
export function defaultDist(kind: DistKind, mean = 0.5): Dist {
  switch (kind) {
    case 'uniform':
      return { kind, max: cm(clamp(2 * mean, LIMITS.uniformMax)) };
    case 'triangular':
      return { kind, max: cm(clamp(2 * mean, LIMITS.triangularMax)) };
    case 'exponential':
      return { kind, mean: cm(clamp(mean, LIMITS.mean)) };
    case 'fixed':
      return { kind, length: cm(clamp(mean, LIMITS.length)) };
    case 'twopoint':
      return {
        kind,
        short: cm(clamp(mean * 0.2, LIMITS.length)),
        long: cm(clamp(mean * 1.8, LIMITS.length)),
        pShort: 0.5,
      };
  }
}

export function sanitise(dist: Dist): Dist {
  switch (dist.kind) {
    case 'uniform':
      return { kind: 'uniform', max: cm(clamp(dist.max, LIMITS.uniformMax)) };
    case 'triangular':
      return { kind: 'triangular', max: cm(clamp(dist.max, LIMITS.triangularMax)) };
    case 'exponential':
      return { kind: 'exponential', mean: cm(clamp(dist.mean, LIMITS.mean)) };
    case 'fixed':
      return { kind: 'fixed', length: cm(clamp(dist.length, LIMITS.length)) };
    case 'twopoint':
      return {
        kind: 'twopoint',
        short: cm(clamp(dist.short, LIMITS.length)),
        long: cm(clamp(dist.long, LIMITS.length)),
        pShort: cm(clamp(dist.pShort, LIMITS.share)),
      };
  }
}

const CODES: Record<DistKind, string> = {
  uniform: 'u',
  exponential: 'e',
  triangular: 't',
  twopoint: 'p',
  fixed: 'f',
};

function encodeDist(dist: Dist): string {
  switch (dist.kind) {
    case 'uniform':
    case 'triangular':
      return `${CODES[dist.kind]}${dist.max}`;
    case 'exponential':
      return `e${dist.mean}`;
    case 'fixed':
      return `f${dist.length}`;
    case 'twopoint':
      return `p${dist.short}_${dist.long}_${dist.pShort}`;
  }
}

function decodeDist(raw: string | null, fallback: Dist): Dist {
  if (!raw) return fallback;
  const values = raw.slice(1).split('_').map(Number);
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) return fallback;
  const [a, b, c] = values;
  switch (raw[0]) {
    case 'u':
      return sanitise({ kind: 'uniform', max: a });
    case 't':
      return sanitise({ kind: 'triangular', max: a });
    case 'e':
      return sanitise({ kind: 'exponential', mean: a });
    case 'f':
      return sanitise({ kind: 'fixed', length: a });
    case 'p':
      return values.length === 3
        ? sanitise({ kind: 'twopoint', short: a, long: b, pShort: c })
        : fallback;
    default:
      return fallback;
  }
}

const LANE_KEYS = ['a', 'b', 'c'] as const;

export function encodeState(state: AppState): string {
  const params = new URLSearchParams();
  state.lanes.forEach((lane, i) => params.set(LANE_KEYS[i], encodeDist(lane)));
  params.set('t', String(state.target));
  params.set('seed', String(state.seed));
  params.set('rate', String(state.rate));
  return params.toString();
}

export function decodeState(query: string): AppState {
  const params = new URLSearchParams(query);
  const d = DEFAULT_STATE;
  const number = (key: string, fallback: number, range: readonly [number, number]) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? clamp(value, range) : fallback;
  };
  return {
    lanes: d.lanes.map((lane, i) => decodeDist(params.get(LANE_KEYS[i]), { ...lane })) as [
      Dist,
      Dist,
      Dist,
    ],
    target: cm(number('t', d.target, LIMITS.target)),
    seed: Math.round(number('seed', d.seed, LIMITS.seed)),
    rate: Math.round(number('rate', d.rate, [0, RATES.length - 1])),
  };
}

export const PRESETS: Record<string, (state: AppState) => void> = {
  default: () => {},
  spread: (state) => {
    // Three ways to average half a metre.
    state.lanes = [
      { kind: 'triangular', max: 1 },
      { kind: 'uniform', max: 1 },
      { kind: 'twopoint', short: 0.1, long: 0.9, pShort: 0.5 },
    ];
  },
  widths: (state) => {
    state.lanes = [
      { kind: 'uniform', max: 0.5 },
      { kind: 'uniform', max: 1 },
      { kind: 'uniform', max: 2 },
    ];
  },
  tie: (state) => {
    // A centimetre either side of the tie.
    state.lanes = [
      { kind: 'fixed', length: 0.49 },
      { kind: 'fixed', length: 0.5 },
      { kind: 'fixed', length: 0.51 },
    ];
  },
  half: (state) => {
    state.target = 0.5;
  },
  long: (state) => {
    state.target = 10;
    state.rate = 4;
  },
};
