import { int, metres } from './format';
import { BUDGETS, LIMITS, type AppState } from './state';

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

/** Builds the settings rail. The returned function re-reads the state into the controls. */
export function buildControls(
  form: HTMLFormElement,
  getState: () => AppState,
  onChange: () => void,
): () => void {
  const syncs: Array<() => void> = [];
  const group = (title: string, note?: string) => {
    const set = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    set.append(legend);
    if (note) {
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = note;
      set.append(hint);
    }
    form.append(set);
    return set;
  };

  const runs = group(
    'Runs per lane',
    'Every lane runs the same experiment. With one seed, a longer lane begins with the runs of a shorter one.',
  );
  for (let i = 0; i < 3; i++) {
    const budget = slider(
      {
        label: `Lane ${i + 1}`,
        min: 0,
        max: BUDGETS.length - 1,
        step: 1,
        get: () => Math.max(0, BUDGETS.indexOf(getState().budgets[i])),
        set: (index) => (getState().budgets[i] = BUDGETS[index]),
        show: (index) => int(BUDGETS[index]),
      },
      onChange,
    );
    budget.row.style.setProperty('--lane-colour', `var(--lane-${i + 1})`);
    budget.row.classList.add('field-lane');
    runs.append(budget.row);
    syncs.push(budget.sync);
  }

  const target = slider(
    {
      label: 'Stack must pass',
      min: LIMITS.target[0],
      max: LIMITS.target[1],
      step: 0.05,
      get: () => getState().target,
      set: (value) => (getState().target = Math.round(value * 100) / 100),
      show: metres,
      hint: 'The same for all three lanes. Sticks are always between 0 and 1 m long.',
    },
    onChange,
  );
  group('Target').append(target.row);
  syncs.push(target.sync);

  return () => syncs.forEach((sync) => sync());
}
