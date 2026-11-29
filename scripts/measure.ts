/**
 * Prints the figures quoted in the README.
 * Usage: npm run measure -- [runs per case]
 */
import {
  advanceTrack,
  asymptote,
  createTrack,
  countClassic,
  createRng,
  matchingDigits,
  simulateMany,
  summarise,
  theoryOf,
  uniformMeanCount,
  type Dist,
} from '../src/sim';

const runs = Number(process.argv[2] ?? 1_000_000);
const SEED = 1958;

const title = (text: string) => console.log(`\n${text}\n${'-'.repeat(text.length)}`);
const f = (x: number, digits = 4) => x.toFixed(digits);
const pad = (text: string | number, width: number) => String(text).padStart(width);

const UNIFORM: Dist = { kind: 'uniform', max: 1 };
const DEFAULTS: Array<[string, Dist]> = [
  ['uniform (0, 1)', UNIFORM],
  ['exponential 0.5', { kind: 'exponential', mean: 0.5 }],
  ['fixed 0.5', { kind: 'fixed', length: 0.5 }],
];

function table(cases: Array<[string, Dist]>, target: number, stream: number): void {
  console.log(
    '  lengths              sticks   ± se     exact     ends at  exact    crossing  exact    mean stick',
  );
  cases.forEach(([name, dist], i) => {
    const s = summarise(simulateMany(dist, target, createRng(SEED, stream + i), runs), target);
    const t = theoryOf(dist, target);
    console.log(
      `  ${name.padEnd(18)} ${pad(f(s.meanCount), 8)}  ${f(s.seCount)}  ${pad(f(t.meanCount), 8)}  ${pad(f(s.meanTotal), 7)}  ${pad(f(t.meanTotal), 7)}  ${pad(f(s.meanLast), 7)}  ${pad(f(t.meanCrossing), 7)}  ${pad(f(t.meanStick, 3), 7)}`,
    );
  });
}

title(`1. The page's default: one experiment after 10 up to a million runs (seed ${SEED})`);
{
  const sd = Math.sqrt(theoryOf(UNIFORM, 1).varCount);
  const track = createTrack();
  console.log('       runs   average    off by    standard error   digits right');
  for (const budget of [10, 100, 1000, 10_000, 100_000, 1_000_000]) {
    advanceTrack(track, UNIFORM, 1, SEED, budget);
    const mean = track.tally.sumCount / budget;
    console.log(
      `  ${pad(budget, 9)}   ${f(mean, 5)}   ${pad(f(mean - Math.E, 5), 8)}   ${f(sd / Math.sqrt(budget), 5)}          ${matchingDigits(mean, Math.E)}`,
    );
  }
}

title('2. How often a lane lands close to e: seeds 0 to 19,999 for each budget');
{
  const sd = Math.sqrt(theoryOf(UNIFORM, 1).varCount);
  const seeds = 20000;
  console.log(
    '   runs   within 0.1   within 0.01   within 2 SE   sd of averages   0.875/sqrt(runs)   furthest',
  );
  for (const budget of [10, 1000]) {
    let near = 0;
    let nearer = 0;
    let inside = 0;
    let sum = 0;
    let sum2 = 0;
    let worst = 0;
    for (let seed = 0; seed < seeds; seed++) {
      const track = createTrack();
      advanceTrack(track, UNIFORM, 1, seed, budget);
      const off = track.tally.sumCount / budget - Math.E;
      if (Math.abs(off) <= 0.1) near += 1;
      if (Math.abs(off) <= 0.01) nearer += 1;
      if (Math.abs(off) <= (2 * sd) / Math.sqrt(budget)) inside += 1;
      sum += off;
      sum2 += off * off;
      worst = Math.max(worst, Math.abs(off));
    }
    const spread = Math.sqrt(sum2 / seeds - (sum / seeds) ** 2);
    console.log(
      `  ${pad(budget, 5)}   ${pad(f((100 * near) / seeds, 1), 9)}%   ${pad(f((100 * nearer) / seeds, 1), 10)}%   ${pad(f((100 * inside) / seeds, 1), 10)}%   ${pad(f(spread, 4), 14)}   ${pad(f(sd / Math.sqrt(budget), 4), 16)}   ${f(worst, 3)}`,
    );
  }
}

title(`3. Three ways to cut the sticks, 1 m target (${runs} runs each, seed ${SEED})`);
table(DEFAULTS, 1, 100);

title(`4. Uniform (0, 1), 1 m: how often each count comes up (${runs} runs)`);
{
  const tally = simulateMany(UNIFORM, 1, createRng(SEED, 200), runs);
  const theory = theoryOf(UNIFORM, 1);
  console.log('  n   share     (n - 1)/n!');
  for (let n = 2; n <= 8; n++) {
    console.log(`  ${n}   ${f(tally.hist[n] / runs, 5)}   ${f(theory.pmf[n], 5)}`);
  }
  const s = summarise(tally, 1);
  console.log(`  variance ${f(s.varCount)}   exact 3e - e^2 = ${f(3 * Math.E - Math.E ** 2)}`);
}

title(`5. Uniform (0, 1), other targets (${runs} runs each)`);
{
  const line = asymptote(UNIFORM);
  console.log('  target   sticks    ± se     closed form   2t + 2/3   closed form - line');
  [0.5, 1, 2, 3, 3.5, 5, 10].forEach((t, i) => {
    const s = summarise(simulateMany(UNIFORM, t, createRng(SEED, 300 + i), runs), t);
    const exact = uniformMeanCount(t);
    const straight = line.slope * t + line.intercept;
    console.log(
      `  ${pad(t, 6)}   ${pad(f(s.meanCount), 7)}   ${f(s.seCount)}   ${pad(f(exact, 5), 9)}   ${pad(f(straight, 5), 8)}   ${(exact - straight).toExponential(2)}`,
    );
  });
}

title(`6. Three ways to average half a metre, 1 m target (${runs} runs each)`);
table(
  [
    ['triangular (0, 1)', { kind: 'triangular', max: 1 }],
    ['uniform (0, 1)', UNIFORM],
    ['0.1 or 0.9, 50:50', { kind: 'twopoint', short: 0.1, long: 0.9, pShort: 0.5 }],
    ['exponential 0.5', { kind: 'exponential', mean: 0.5 }],
  ],
  1,
  400,
);

title('7. A centimetre either side of the tie, 1 m target');
for (const length of [0.49, 0.5, 0.51]) {
  const dist: Dist = { kind: 'fixed', length };
  const s = summarise(simulateMany(dist, 1, createRng(SEED, 500), 1000), 1);
  console.log(
    `  fixed ${f(length, 2)} m: ${s.meanCount} sticks every time (exact ${theoryOf(dist, 1).meanCount}), rows end at ${f(s.meanTotal, 2)} m`,
  );
}

title('8. Computing e the slow way (uniform (0, 1), 1 m, the stream the page uses)');
{
  // The same chunk sizes and streams as the worker, so these are the numbers the page shows.
  const chunk = (index: number) => Math.min(1_000_000, 1000 * Math.pow(2, Math.floor(index / 2)));
  const marks = [1e4, 1e6, 1e7, 1e8, 2e8];
  let total = 0;
  let sum = 0;
  let index = 0;
  const started = performance.now();
  console.log('         runs   estimate      off by      0.875/sqrt(runs)   digits right');
  for (const mark of marks) {
    while (total < mark) {
      const size = Math.min(chunk(index), 2e8 - total);
      const part = countClassic(SEED, 1_000_000_000 + index, size);
      total += part.runs;
      sum += part.sumCount;
      index += 1;
    }
    const estimate = sum / total;
    console.log(
      `  ${pad(total, 11)}   ${f(estimate, 8)}   ${pad(f(estimate - Math.E, 8), 11)}   ${f(Math.sqrt(3 * Math.E - Math.E ** 2) / Math.sqrt(total), 8)}         ${matchingDigits(estimate, Math.E)}`,
    );
  }
  const seconds = (performance.now() - started) / 1000;
  console.log(`  ${(total / seconds / 1e6).toFixed(0)} million runs per second under Node`);
}
