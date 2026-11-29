import { DIST_KINDS, meanLength, type Dist, type DistKind } from '../sim';
import { KIND_NAMES, metres } from './format';
import { int } from './format';
import { BUDGETS, LIMITS, defaultDist, sanitise, type AppState } from './state';

interface SliderSpec {
  label: string;
  min: number;
  max: number;
  step: number;
  get: () => number;
  set: (value: number) => void;
  show: (value: number) => string;
  hint?: string;
}

let uid = 0;

function slider(spec: SliderSpec, onInput: () => void): { row: HTMLElement; sync: () => void } {
  const id = `field-${uid++}`;
  const row = document.createElement('div');
  row.className = 'field';
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = spec.label;
  const output = document.createElement('output');
  output.htmlFor = id;
  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.min = String(spec.min);
  input.max = String(spec.max);
  input.step = String(spec.step);
  row.append(label, output, input);
  if (spec.hint) {
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = spec.hint;
    row.append(hint);
  }
  const sync = () => {
    input.value = String(spec.get());
    output.textContent = spec.show(spec.get());
  };
  input.addEventListener('input', () => {
    spec.set(Number(input.value));
    output.textContent = spec.show(spec.get());
    onInput();
  });
  sync();
  return { row, sync };
}

function distSliders(dist: Dist, replace: (next: Dist) => void): SliderSpec[] {
  const length = (
    label: string,
    range: readonly [number, number],
    step: number,
    get: () => number,
    apply: (value: number) => Dist,
    hint?: string,
  ): SliderSpec => ({
    label,
    min: range[0],
    max: range[1],
    step,
    get,
    set: (value) => replace(sanitise(apply(value))),
    show: metres,
    hint,
  });
  switch (dist.kind) {
    case 'uniform':
      return [
        length(
          'Longest stick',
          LIMITS.uniformMax,
          0.05,
          () => dist.max,
          (max) => ({ ...dist, max }),
        ),
      ];
    case 'triangular':
      return [
        length(
          'Longest stick',
          LIMITS.triangularMax,
          0.05,
          () => dist.max,
          (max) => ({ ...dist, max }),
          'Symmetric, with the peak halfway.',
        ),
      ];
    case 'exponential':
      return [
        length(
          'Average stick',
          LIMITS.mean,
          0.05,
          () => dist.mean,
          (mean) => ({ ...dist, mean }),
          'Mostly short sticks and now and then a very long one.',
        ),
      ];
    case 'fixed':
      return [
        length(
          'Length',
          LIMITS.length,
          0.01,
          () => dist.length,
          (value) => ({ ...dist, length: value }),
        ),
      ];
    case 'twopoint':
      return [
        length(
          'First length',
          LIMITS.length,
          0.01,
          () => dist.short,
          (short) => ({ ...dist, short }),
        ),
        length(
          'Second length',
          LIMITS.length,
          0.01,
          () => dist.long,
          (long) => ({ ...dist, long }),
        ),
        {
          label: 'Chance of the first',
          min: LIMITS.share[0],
          max: LIMITS.share[1],
          step: 0.05,
          get: () => dist.pShort,
          set: (pShort) => replace(sanitise({ ...dist, pShort })),
          show: (value) => `${Math.round(value * 100)}%`,
        },
      ];
  }
}

/** Builds the settings rail. The returned function re-reads the state into the controls. */
export function buildControls(
  form: HTMLFormElement,
  getState: () => AppState,
  onChange: () => void,
): () => void {
  const syncs: Array<() => void> = [];

  const targetSet = document.createElement('fieldset');
  const targetLegend = document.createElement('legend');
  targetLegend.textContent = 'Target';
  const target = slider(
    {
      label: 'Stack must pass',
      min: LIMITS.target[0],
      max: LIMITS.target[1],
      step: 0.05,
      get: () => getState().target,
      set: (value) => (getState().target = Math.round(value * 100) / 100),
      show: metres,
      hint: 'The same for all three lanes. Landing exactly on it does not count as passing.',
    },
    onChange,
  );
  targetSet.append(targetLegend, target.row);
  form.append(targetSet);
  syncs.push(target.sync);

  for (let i = 0; i < 3; i++) {
    const set = document.createElement('fieldset');
    set.style.setProperty('--lane-colour', `var(--lane-${i + 1})`);
    const legend = document.createElement('legend');
    legend.append(document.createElement('i'), `Lane ${i + 1}`);

    const kindRow = document.createElement('div');
    kindRow.className = 'field';
    const kindId = `kind-${i}`;
    const kindLabel = document.createElement('label');
    kindLabel.htmlFor = kindId;
    kindLabel.textContent = 'Lengths';
    const kind = document.createElement('select');
    kind.id = kindId;
    for (const k of DIST_KINDS) kind.append(new Option(KIND_NAMES[k], k));
    kindRow.append(kindLabel, kind);

    const budget = slider(
      {
        label: 'Runs',
        min: 0,
        max: BUDGETS.length - 1,
        step: 1,
        get: () => Math.max(0, BUDGETS.indexOf(getState().budgets[i])),
        set: (index) => (getState().budgets[i] = BUDGETS[index]),
        show: (index) => int(BUDGETS[index]),
      },
      onChange,
    );
    syncs.push(budget.sync);

    const body = document.createElement('div');
    const mean = document.createElement('p');
    mean.className = 'hint';
    set.append(legend, budget.row, kindRow, body, mean);
    form.append(set);

    let built: DistKind | null = null;
    let inner: Array<() => void> = [];
    const showMean = () => {
      mean.textContent = `Average stick ${metres(meanLength(getState().lanes[i]))}.`;
    };
    const rebuild = () => {
      const dist = getState().lanes[i];
      built = dist.kind;
      kind.value = dist.kind;
      const replace = (next: Dist) => {
        // The sliders hold on to the object they were built for, so it is updated in place.
        Object.assign(getState().lanes[i], next);
        showMean();
      };
      const made = distSliders(dist, replace).map((spec) => slider(spec, onChange));
      body.replaceChildren(...made.map((m) => m.row));
      inner = made.map((m) => m.sync);
      showMean();
    };
    kind.addEventListener('change', () => {
      const state = getState();
      state.lanes[i] = defaultDist(kind.value as DistKind, meanLength(state.lanes[i]));
      rebuild();
      onChange();
    });
    syncs.push(() => {
      // A preset or a lane's own menu may have replaced the object the sliders were bound
      // to, so they are rebuilt unless one of them is being dragged right now.
      if (getState().lanes[i].kind !== built || !body.contains(document.activeElement)) rebuild();
      else inner.forEach((sync) => sync());
    });
    rebuild();
  }

  return () => syncs.forEach((sync) => sync());
}
