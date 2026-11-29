export interface AppState {
  /** How many runs each lane does before it stops. */
  budgets: [number, number, number];
  /** Target height in metres. */
  target: number;
  seed: number;
  /** Index into PACES. */
  rate: number;
}

/**
 * Playback is paced by the page: the first runs are stacked stick by stick, then whole runs
 * go by faster and faster. These are multipliers on that pace.
 */
export const PACES: readonly number[] = [0.25, 0.5, 1, 2, 4];

/** How many of the first runs are shown one stick at a time. */
export const VISIBLE_RUNS = 12;

/** Run budgets a lane can have: 10 to 10 million in 1-2-5 steps. */
export const BUDGETS: readonly number[] = Array.from({ length: 19 }, (_, i) => {
  const lead = [1, 2, 5][i % 3];
  return lead * Math.pow(10, 1 + Math.floor(i / 3));
});

export const LIMITS = {
  target: [0.1, 10],
  seed: [0, 999999],
} as const;

export const DEFAULT_STATE: AppState = {
  budgets: [10, 1000, 100000],
  target: 1,
  // The year the question was set as a Putnam problem.
  seed: 1958,
  rate: 2,
};

export function cloneState(state: AppState): AppState {
  return { ...state, budgets: [...state.budgets] as AppState['budgets'] };
}

const clamp = (value: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, value));

export function nearestBudget(value: number): number {
  return BUDGETS.reduce((best, b) =>
    Math.abs(Math.log(b / value)) < Math.abs(Math.log(best / value)) ? b : best,
  );
}

export function encodeState(state: AppState): string {
  const params = new URLSearchParams();
  params.set('n', state.budgets.join('-'));
  params.set('t', String(state.target));
  params.set('seed', String(state.seed));
  params.set('rate', String(state.rate));
  return params.toString();
}

/** Reads a query string; anything missing, malformed or unknown falls back to the default. */
export function decodeState(query: string): AppState {
  const params = new URLSearchParams(query);
  const d = DEFAULT_STATE;
  const number = (key: string, fallback: number, range: readonly [number, number]) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? clamp(value, range) : fallback;
  };
  const budgets = [...d.budgets] as AppState['budgets'];
  (params.get('n') ?? '').split('-').forEach((raw, i) => {
    const value = Number(raw);
    if (raw !== '' && Number.isFinite(value) && value > 0 && i < 3) {
      budgets[i] = nearestBudget(value);
    }
  });
  return {
    budgets,
    // Targets live on a centimetre grid, which keeps links short.
    target: Math.round(number('t', d.target, LIMITS.target) * 100) / 100,
    seed: Math.round(number('seed', d.seed, LIMITS.seed)),
    rate: Math.round(number('rate', d.rate, [0, PACES.length - 1])),
  };
}

export const PRESETS: Record<string, (state: AppState) => void> = {
  default: () => {},
  million: (state) => {
    state.budgets = [100, 10000, 1000000];
  },
  half: (state) => {
    state.target = 0.5;
  },
  long: (state) => {
    state.target = 10;
    state.budgets = [10, 1000, 10000];
  },
};
