import './styles.css';
import {
  asymptote,
  createTrack,
  isLattice,
  lengthBiasedMean,
  longestStick,
  meanLength,
  record,
  rngOfRun,
  simulateRun,
  sticksOfRun,
  summarise,
  theoryOf,
  type Dist,
  type DistKind,
  type RunResult,
  type Summary,
  type Theory,
  type Track,
} from './sim';
import { buildControls } from './ui/controls';
import { CLASSIC_SD, DigitsView } from './ui/digitsview';
import { ExplorerView } from './ui/explorerview';
import { LANE_WORDS, fixed, int, list, metres, nameCount, plural } from './ui/format';
import { LANE_HISTORY, LaneView, type LaneFrame } from './ui/laneview';
import { ProofView } from './ui/proofview';
import { SettleView } from './ui/settleview';
import {
  DEFAULT_STATE,
  LIMITS,
  PRESETS,
  RATES,
  cloneState,
  decodeState,
  defaultDist,
  encodeState,
  type AppState,
} from './ui/state';
import { initTheme, readPalette } from './ui/theme';
import { WhyView } from './ui/whyview';
import type { BulkReply, BulkRequest } from './worker/bulk.worker';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
/** What a visitor who asked for no motion sees instead of a running animation. */
const STILL_RUNS = 1000;
const BATCH = 1000;

let state: AppState = decodeState(window.location.search);
let palette = readPalette();

let tracks: Track[] = [];
let theories: Theory[] = [];
let runsDone = 0;
/** The run being laid, one stick list per lane, or null between runs. */
let pending: number[][] | null = null;
let shown = 0;
/** Finished runs, newest first, each one stick list per lane. */
let finished: number[][][] = [];
let playing = false;
let stickDebt = 0;
let runDebt = 0;
let holdFor = 0;
let lastFrame = 0;
let lanesDirty = true;
let textDirty = true;
let panelsDirty = true;
let lastPanels = 0;
let lastText = 0;

const playButton = $<HTMLButtonElement>('play');
const seedInput = $<HTMLInputElement>('seed');
const rateOutput = $('rate');
const clockLine = $('clock');

const laneViews = [0, 1, 2].map(
  (i) =>
    new LaneView(i, (kind: DistKind) => {
      state.lanes[i] = defaultDist(kind, meanLength(state.lanes[i]));
      changed(true);
    }),
);
$('lanes').append(...laneViews.map((view) => view.root));

const whyView = new WhyView($('why-grid'));
const settleView = new SettleView($('settle-grid'));
const proofView = new ProofView(
  $<HTMLCanvasElement>('proof-square'),
  $<HTMLCanvasElement>('proof-cube'),
  $('proof-square-note'),
  $('proof-cube-note'),
  $<HTMLTableElement>('proof-table'),
  $('proof-note'),
  $('proof-status'),
);
const explorerView = new ExplorerView(
  $<HTMLCanvasElement>('explorer-canvas'),
  $('explorer-readout'),
);
const digitsView = new DigitsView($<HTMLCanvasElement>('digits-canvas'), {
  estimate: $('digits-estimate'),
  runs: $('digits-runs'),
  se: $('digits-se'),
  error: $('digits-error'),
  right: $('digits-right'),
});

const syncControls = buildControls(
  $<HTMLFormElement>('settings'),
  () => state,
  () => changed(true),
);

// The simulation

function resultOf(sticks: number[]): RunResult {
  let total = 0;
  for (const length of sticks) total += length;
  return { count: sticks.length, total, last: sticks[sticks.length - 1] };
}

function commit(): void {
  if (!pending) return;
  pending.forEach((sticks, i) => record(tracks[i], resultOf(sticks)));
  finished.unshift(pending);
  finished.length = Math.min(finished.length, LANE_HISTORY + 1);
  pending = null;
  shown = 0;
  runsDone += 1;
  textDirty = true;
  panelsDirty = true;
}

/** Lays one stick in every lane that still needs one; returns true when the run is over. */
function layStick(): boolean {
  if (!pending) {
    pending = state.lanes.map((dist) => sticksOfRun(dist, state.target, state.seed, runsDone));
    shown = 0;
  }
  shown += 1;
  lanesDirty = true;
  textDirty = true;
  if (shown >= Math.max(...pending.map((sticks) => sticks.length))) {
    commit();
    return true;
  }
  return false;
}

/** Whole runs without drawing the sticks in between. */
function runMany(count: number, budgetMs = Infinity): number {
  if (count <= 0) return 0;
  const started = performance.now();
  let done = 0;
  if (pending) {
    commit();
    done += 1;
  }
  const scratch: RunResult = { count: 0, total: 0, last: 0 };
  while (done < count) {
    for (let i = 0; i < 3; i++) {
      record(
        tracks[i],
        simulateRun(state.lanes[i], state.target, rngOfRun(state.seed, runsDone), scratch),
      );
    }
    runsDone += 1;
    done += 1;
    if ((done & 63) === 0 && performance.now() - started > budgetMs) break;
  }
  // Only the last few runs are ever drawn, so only those are laid out stick by stick.
  finished = [];
  for (let run = runsDone - 1; run >= 0 && finished.length <= LANE_HISTORY; run--) {
    finished.push(state.lanes.map((dist) => sticksOfRun(dist, state.target, state.seed, run)));
  }
  lanesDirty = true;
  textDirty = true;
  panelsDirty = true;
  return done;
}

function reset(): void {
  tracks = state.lanes.map(() => createTrack());
  theories = state.lanes.map((dist) => theoryOf(dist, state.target));
  runsDone = 0;
  pending = null;
  shown = 0;
  finished = [];
  stickDebt = 0;
  runDebt = 0;
  holdFor = 0;
  if (reducedMotion.matches) {
    // Nothing starts moving by itself: the page opens on a finished batch instead.
    playing = false;
    runMany(STILL_RUNS);
  } else {
    playing = true;
  }
  lanesDirty = true;
  textDirty = true;
  panelsDirty = true;
}

/** Right edge of the lanes' scale: the target plus room for a typical overshoot. */
function scaleMax(): number {
  const room = Math.max(
    ...state.lanes.map((dist) => Math.min(longestStick(dist), 2.5 * lengthBiasedMean(dist))),
  );
  return Math.max(state.target * 1.12, Math.min(state.target + room, state.target * 2));
}

function summaries(): Summary[] {
  return tracks.map((track) => summarise(track.tally, state.target));
}

// Page furniture

function laneNames(): string[] {
  const kinds = state.lanes.map((dist) => dist.kind);
  const distinct = new Set(kinds).size === 3;
  return state.lanes.map((dist, i) => (distinct ? LANE_WORDS[dist.kind] : `lane ${i + 1}`));
}

function updateVerdict(): void {
  const sums = summaries();
  const names = laneNames();
  const exact = list(theories.map((theory) => nameCount(theory.meanCount)));
  const naive = state.lanes.map((dist) => state.target / meanLength(dist));
  const sameGuess = naive.every((value) => Math.abs(value - naive[0]) < 1e-9);
  const guess = sameGuess
    ? `Dividing the target by the average stick would give ${fixed(naive[0], 2).replace(/\.?0+$/, '')} in every lane.`
    : `Dividing the target by the average stick would give ${list(naive.map((value) => fixed(value, 2)))}.`;

  if (runsDone === 0) {
    $('verdict-line').textContent = 'No finished runs yet.';
    $('verdict-detail').textContent =
      `The exact averages for these three lanes are ${exact}. ${guess}`;
    return;
  }
  const parts = sums.map(
    (s, i) => `${fixed(s.meanCount, 2)}${i === 0 ? ' sticks' : ''} in ${names[i]}`,
  );
  $('verdict-line').textContent =
    runsDone === 1
      ? `The first run took ${list(sums.map((s, i) => `${plural(s.meanCount, 'stick')} in ${names[i]}`))}.`
      : `After ${plural(runsDone, 'run')} the average is ${list(parts)}.`;

  const beyond = theories.filter((theory, i) => theory.meanCount > naive[i] + 1e-9).length;
  const why =
    beyond === 3
      ? 'All three need more than that, because a run only stops once it is past the target'
      : beyond === 0
        ? 'None of these lanes needs more than that'
        : `${beyond === 1 ? 'One lane needs' : 'Two lanes need'} more than that`;
  $('verdict-detail').textContent =
    `Exact values: ${exact}. ${guess} ${why}: the rows end at ` +
    `${list(sums.map((s) => `${fixed(s.meanTotal, 2)} m`))} on average, and the stick that crosses the line averages ` +
    `${list(sums.map((s) => `${fixed(s.meanLast, 2)} m`))}.`;
}

function updateText(): void {
  textDirty = false;
  const rate = RATES[state.rate];
  const inRun = pending !== null;
  clockLine.innerHTML =
    `<b>${plural(runsDone, 'run')}</b> finished` +
    (inRun ? `, run ${int(runsDone + 1)} under way` : '') +
    ` · target ${metres(state.target)} · seed ${state.seed}`;
  playButton.textContent = playing ? 'Pause' : 'Play';
  rateOutput.textContent = `${int(rate.value)} ${rate.per}s/s`;
  $<HTMLButtonElement>('slower').disabled = state.rate === 0;
  $<HTMLButtonElement>('faster').disabled = state.rate === RATES.length - 1;
  if (document.activeElement !== seedInput) seedInput.value = String(state.seed);
  laneViews.forEach((view, i) => view.updateText(frameOf(i)));
  updateVerdict();
}

function frameOf(lane: number): LaneFrame {
  const top = pending ? pending[lane] : (finished[0]?.[lane] ?? null);
  const history = (pending ? finished : finished.slice(1)).map((run) => run[lane]);
  const tally = tracks[lane].tally;
  return {
    dist: state.lanes[lane],
    target: state.target,
    xMax: scaleMax(),
    top,
    shown: top ? (pending ? Math.min(shown, top.length) : top.length) : 0,
    history,
    runs: tally.runs,
    meanCount: tally.runs > 0 ? tally.sumCount / tally.runs : NaN,
    theory: theories[lane],
  };
}

function updatePanels(): void {
  panelsDirty = false;
  const sums = summaries();
  whyView.update(
    state.lanes.map((dist, i) => ({
      dist,
      target: state.target,
      summary: sums[i],
      theory: theories[i],
    })),
  );
  settleView.update(
    state.lanes.map((dist, i) => ({
      dist,
      track: tracks[i],
      summary: sums[i],
      theory: theories[i],
    })),
    palette,
  );
  $('why-summary').textContent = whySummary(sums);
}

function whySummary(sums: Summary[]): string {
  if (runsDone === 0) return '';
  const names = laneNames();
  const longer = state.lanes
    .map((dist, i) => ({ i, ratio: theories[i].meanCrossing / meanLength(dist) }))
    .filter((entry) => entry.ratio > 1.0005);
  const first =
    `Over ${plural(runsDone, 'run')} the rows ended ` +
    `${list(sums.map((s, i) => `${fixed(s.meanOvershoot, 2)} m past the target in ${names[i]}`))}.`;
  const second =
    longer.length === 0
      ? 'With every stick the same length there is nothing for the line to pick out, and the crossing stick is an ordinary one.'
      : `In theory the crossing stick is ${list(
          longer.map(
            (entry) =>
              `${fixed((entry.ratio - 1) * 100, 0)}% longer than an average stick in ${names[entry.i]}`,
          ),
        )}.`;
  return `${first} ${second}`;
}

function changed(model: boolean): void {
  if (model) {
    reset();
    scheduleExplorer();
  }
  lanesDirty = true;
  textDirty = true;
  syncControls();
  scheduleUrl();
}

let urlTimer = 0;
function scheduleUrl(): void {
  window.clearTimeout(urlTimer);
  urlTimer = window.setTimeout(() => {
    const query = encodeState(state);
    const fresh = query === encodeState(DEFAULT_STATE);
    history.replaceState(null, '', fresh ? window.location.pathname : `?${query}`);
  }, 200);
}

// The worker panels

const spawn = () =>
  new Worker(new URL('./worker/bulk.worker.ts', import.meta.url), { type: 'module' });
const post = (worker: Worker, request: BulkRequest) => worker.postMessage(request);

const EXPLORE_RUNS = 20000;
const EXPLORE_TARGETS = [
  ...Array.from({ length: 12 }, (_, i) => (i + 1) / 4),
  ...Array.from({ length: 14 }, (_, i) => 3.5 + i / 2),
];
let exploreWorker: Worker | null = null;
let exploreId = 0;
let exploreSeen = false;
let exploreTimer = 0;
const exploreStatus = $('explorer-status');

function startExplorer(): void {
  exploreId += 1;
  explorerView.setLanes(state.lanes, state.target);
  $('explorer-summary').textContent = explorerSummary();
  exploreStatus.textContent = 'Simulating…';
  exploreWorker ??= spawn();
  exploreWorker.onmessage = (event: MessageEvent<BulkReply>) => {
    const reply = event.data;
    if (reply.type !== 'explore' || reply.id !== exploreId) return;
    explorerView.addPoint(reply.lane, { target: reply.target, mean: reply.mean, se: reply.se });
    if (reply.done) {
      exploreStatus.textContent = `${int(EXPLORE_TARGETS.length * 3)} simulated points, seed ${state.seed}.`;
    }
  };
  post(exploreWorker, {
    type: 'explore',
    id: exploreId,
    seed: state.seed,
    lanes: state.lanes,
    targets: EXPLORE_TARGETS,
    runs: EXPLORE_RUNS,
  });
}

/** Sliders fire many times a second; the curves are recomputed once they come to rest. */
function scheduleExplorer(): void {
  if (!exploreSeen) return;
  window.clearTimeout(exploreTimer);
  exploreTimer = window.setTimeout(startExplorer, 250);
}

function explorerSummary(): string {
  const names = laneNames();
  const sentences = state.lanes.map((dist: Dist, i) => {
    const name = names[i].charAt(0).toUpperCase() + names[i].slice(1);
    if (dist.kind === 'fixed') {
      return `${name}: a staircase, one more stick every ${metres(dist.length)}.`;
    }
    if (isLattice(dist)) {
      return `${name}: steps wherever some mix of the two lengths adds up to the target.`;
    }
    const line = asymptote(dist);
    const formula = `${fixed(line.slope, 2)}t + ${fixed(line.intercept, 3)}`;
    if (dist.kind === 'exponential')
      return `${name}: the straight line ${formula} from the very start.`;
    if (dist.kind === 'uniform') {
      return `${name}: e to the power t/${fixed(dist.max, 2)} up to ${metres(dist.max)} (dotted beyond), then towards the line ${formula} (dashed).`;
    }
    return `${name}: a smooth curve towards the line ${formula} (dashed).`;
  });
  return sentences.join(' ');
}

const DIGIT_BUDGET = 200_000_000;
let digitsWorker: Worker | null = null;
let digitsId = 0;
let digitsNext = 0;
let digitsGoal = 0;
let digitsRunning = false;
let digitsSeen = false;
let digitsStarted = 0;
let digitsElapsed = 0;
const digitsToggle = $<HTMLButtonElement>('digits-toggle');
const digitsStatus = $('digits-status');

function digitsGo(): void {
  const left = digitsGoal - digitsView.total;
  if (left <= 0) return;
  digitsId += 1;
  digitsRunning = true;
  digitsStarted = performance.now();
  digitsWorker ??= spawn();
  digitsWorker.onmessage = (event: MessageEvent<BulkReply>) => {
    const reply = event.data;
    if (reply.type !== 'digits' || reply.id !== digitsId) return;
    digitsView.add(reply.runs, reply.sumCount, reply.sumCount2);
    digitsNext = reply.next;
    if (reply.done) {
      digitsElapsed += performance.now() - digitsStarted;
      digitsRunning = false;
    }
    syncDigits();
  };
  post(digitsWorker, {
    type: 'digits',
    id: digitsId,
    seed: state.seed,
    from: digitsNext,
    runs: left,
  });
  syncDigits();
}

function digitsHalt(): void {
  if (!digitsRunning) return;
  digitsElapsed += performance.now() - digitsStarted;
  digitsRunning = false;
  // Replies still in flight carry the old id and are dropped.
  digitsId += 1;
  if (digitsWorker) post(digitsWorker, { type: 'cancel', job: 'digits' });
  syncDigits();
}

function digitsRestart(): void {
  digitsHalt();
  digitsView.reset();
  digitsNext = 0;
  digitsElapsed = 0;
  digitsGoal = DIGIT_BUDGET;
  digitsGo();
}

function syncDigits(): void {
  const total = digitsView.total;
  const finishedGoal = total >= digitsGoal && total > 0;
  digitsToggle.textContent = digitsRunning
    ? 'Pause'
    : finishedGoal
      ? `${int(DIGIT_BUDGET / 1e6)} million more`
      : 'Resume';
  digitsStatus.textContent = digitsRunning
    ? `Running to ${int(digitsGoal)} runs…`
    : finishedGoal
      ? `Stopped at ${int(total)} runs, seed ${state.seed}.`
      : total > 0
        ? 'Paused.'
        : '';
  if (total === 0) {
    $('digits-note').textContent = '';
    return;
  }
  const elapsed = digitsElapsed + (digitsRunning ? performance.now() - digitsStarted : 0);
  const perSecond = total / Math.max(elapsed / 1000, 1e-3);
  // One standard error equal to half a unit in the tenth digit.
  const needed = (CLASSIC_SD / 5e-10) ** 2;
  const years = needed / perSecond / (365.25 * 86400);
  $('digits-note').textContent =
    `This browser manages about ${int(perSecond / 1e6)} million runs a second. For ten reliable digits the standard error has to come down to 0.0000000005, which takes about ${(needed / 1e18).toFixed(1)} × 10¹⁸ runs: roughly ${int(Math.max(1, Math.round(years / 100) * 100))} years at this speed. Adding up 1 + 1 + 1/2 + 1/6 + … gets there in fourteen terms.`;
}

digitsToggle.addEventListener('click', () => {
  if (digitsRunning) digitsHalt();
  else {
    if (digitsView.total >= digitsGoal) digitsGoal += DIGIT_BUDGET;
    digitsGo();
  }
});
$('digits-restart').addEventListener('click', digitsRestart);

const watch = (id: string, onFirstSight: () => void) => {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onFirstSight();
    },
    { rootMargin: '100px' },
  );
  observer.observe($(id));
};
watch('explorer', () => {
  exploreSeen = true;
  startExplorer();
});
watch('digits', () => {
  digitsSeen = true;
  digitsRestart();
});

let proofOnScreen = false;
new IntersectionObserver((entries) => {
  proofOnScreen = entries.some((entry) => entry.isIntersecting);
}).observe($('proof'));

// Controls

function setPlaying(next: boolean): void {
  playing = next;
  stickDebt = 0;
  runDebt = 0;
  holdFor = 0;
  textDirty = true;
}

function stepStick(): void {
  setPlaying(false);
  layStick();
}

function stepRun(): void {
  setPlaying(false);
  while (!layStick()) {
    // Lays the rest of the run in one go.
  }
}

function moreRuns(): void {
  runMany(BATCH);
}

function setRate(next: number): void {
  state.rate = Math.min(RATES.length - 1, Math.max(0, next));
  stickDebt = 0;
  runDebt = 0;
  changed(false);
}

function setSeed(seed: number): void {
  state.seed = Math.min(LIMITS.seed[1], Math.max(LIMITS.seed[0], Math.round(seed)));
  proofView.reset(state.seed, 1000);
  if (digitsSeen) digitsRestart();
  changed(true);
}

playButton.addEventListener('click', () => setPlaying(!playing));
$('step-stick').addEventListener('click', stepStick);
$('step-run').addEventListener('click', stepRun);
$('more-runs').addEventListener('click', moreRuns);
$('slower').addEventListener('click', () => setRate(state.rate - 1));
$('faster').addEventListener('click', () => setRate(state.rate + 1));
$('restart').addEventListener('click', () => changed(true));
$('reseed').addEventListener('click', () => setSeed(Math.floor(Math.random() * 1e6)));
seedInput.addEventListener('change', () => {
  const value = Number(seedInput.value);
  if (Number.isFinite(value)) setSeed(value);
  else seedInput.value = String(state.seed);
});

document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
  button.addEventListener('click', () => {
    const next = cloneState(DEFAULT_STATE);
    next.seed = state.seed;
    PRESETS[button.dataset.preset ?? 'default']?.(next);
    state = next;
    changed(true);
  });
});

$('reset').addEventListener('click', () => {
  state = cloneState(DEFAULT_STATE);
  proofView.reset(state.seed, 1000);
  if (digitsSeen) digitsRestart();
  changed(true);
});

const copyButton = $<HTMLButtonElement>('copy-link');
copyButton.addEventListener('click', async () => {
  const url = `${window.location.origin}${window.location.pathname}?${encodeState(state)}`;
  let label = 'Link copied';
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // No clipboard access: the address bar already holds the same link.
    history.replaceState(null, '', url);
    label = 'Link is in the address bar';
  }
  copyButton.textContent = label;
  window.setTimeout(() => (copyButton.textContent = 'Copy link to this setup'), 1600);
});

$('proof-more').addEventListener('click', () => proofView.add(500));
$('proof-clear').addEventListener('click', () => proofView.reset(state.seed, 0));

const zoomButton = $<HTMLButtonElement>('explorer-zoom');
zoomButton.addEventListener('click', () => {
  const zoomed = zoomButton.getAttribute('aria-pressed') !== 'true';
  zoomButton.setAttribute('aria-pressed', String(zoomed));
  zoomButton.textContent = zoomed ? 'Show all 10 m' : 'Zoom to the first 3 m';
  explorerView.setZoom(zoomed);
});

const shortcuts = $<HTMLDialogElement>('shortcuts');
$('shortcuts-open').addEventListener('click', () => shortcuts.showModal());

const themeLabel = $('theme-label');
const toggleTheme = initTheme(() => {
  palette = readPalette();
  themeLabel.textContent = document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark';
  lanesDirty = true;
  panelsDirty = true;
  proofView.dirty = true;
  explorerView.dirty = true;
  digitsView.dirty = true;
});
$('theme-toggle').addEventListener('click', toggleTheme);

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target as HTMLElement;
  const typing =
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && target.type !== 'range');
  if (typing || shortcuts.open) return;
  switch (event.key) {
    case ' ':
      // A focused button already reacts to the space bar.
      if (target instanceof HTMLButtonElement) return;
      event.preventDefault();
      setPlaying(!playing);
      break;
    case '.':
      stepStick();
      break;
    case '/':
      event.preventDefault();
      stepRun();
      break;
    case 'k':
    case 'K':
      moreRuns();
      break;
    case '[':
      setRate(state.rate - 1);
      break;
    case ']':
      setRate(state.rate + 1);
      break;
    case 'r':
    case 'R':
      changed(true);
      break;
    case 'n':
    case 'N':
      setSeed(Math.floor(Math.random() * 1e6));
      break;
    case 't':
    case 'T':
      toggleTheme();
      break;
    case '?':
      shortcuts.showModal();
      break;
  }
});

// The frame loop

function frame(now: number): void {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  if (playing) {
    const rate = RATES[state.rate];
    if (rate.per === 'stick') {
      if (holdFor > 0) holdFor -= dt;
      else {
        stickDebt += dt * rate.value;
        while (stickDebt >= 1) {
          stickDebt -= 1;
          if (layStick()) {
            // A finished run stays up for a moment before the next one starts over it.
            holdFor = Math.min(0.7, Math.max(0.2, 3 / rate.value));
            stickDebt = 0;
            break;
          }
        }
      }
    } else {
      runDebt += dt * rate.value;
      const whole = Math.floor(runDebt);
      if (whole > 0) runDebt -= runMany(whole, 10);
      // On a slow machine the debt is dropped rather than paid back in a burst later.
      runDebt = Math.min(runDebt, rate.value / 10);
    }
  }

  if (lanesDirty) {
    lanesDirty = false;
    laneViews.forEach((view, i) => view.draw(frameOf(i), palette));
  }
  // Text and charts are not worth redrawing sixty times a second.
  if (textDirty && (!playing || now - lastText > 120)) {
    lastText = now;
    updateText();
  }
  if (panelsDirty && (!playing || now - lastPanels > 160)) {
    lastPanels = now;
    updatePanels();
  }
  if (proofOnScreen && !reducedMotion.matches) proofView.spin(dt);
  if (proofView.dirty) proofView.draw(palette);
  if (explorerView.dirty) explorerView.draw(palette);
  if (digitsView.dirty) digitsView.draw(palette);

  requestAnimationFrame(frame);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    lanesDirty = true;
    panelsDirty = true;
    proofView.dirty = true;
    explorerView.dirty = true;
    digitsView.dirty = true;
  }, 80);
});

// The rail folds away on narrow screens and stays open beside the stage on wide ones.
const settingsDetails = $<HTMLDetailsElement>('settings-details');
const wide = window.matchMedia('(min-width: 62rem)');
const placeSettings = () => (settingsDetails.open = wide.matches);
wide.addEventListener('change', placeSettings);
placeSettings();

$('explorer-runs').textContent = int(EXPLORE_RUNS);
proofView.reset(state.seed, 1000);
changed(true);
document.fonts.ready.then(() => {
  lanesDirty = true;
  panelsDirty = true;
  proofView.dirty = true;
  explorerView.dirty = true;
  digitsView.dirty = true;
});
requestAnimationFrame((now) => {
  lastFrame = now;
  frame(now);
});
