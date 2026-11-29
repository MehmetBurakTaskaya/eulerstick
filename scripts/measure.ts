/**
 * Prints the figures quoted in the README.
 * Usage: npm run measure -- [runs per case]
 */
import {
  ASYMPTOTE,
  advanceTrack,
  closedFormMeanCount,
  countClassic,
  createRng,
  createTrack,
  matchingDigits,
  simulateMany,
  summarise,
  theoryOf,
} from '../src/sim';

const runs = Number(process.argv[2] ?? 1_000_000);
const SEED = 1958;

const title = (text: string) => console.log(`\n${text}\n${'-'.repeat(text.length)}`);
const f = (x: number, digits = 4) => x.toFixed(digits);
const pad = (text: string | number, width: number) => String(text).padStart(width);
const SD = Math.sqrt(theoryOf(1).varCount);

title(`1. The page's default: one experiment after 10 up to a million runs (seed ${SEED})`);
{
  const track = createTrack();
  console.log('       runs   average    off by    standard error   digits right');
  for (const budget of [10, 100, 1000, 10_000, 100_000, 1_000_000]) {
    advanceTrack(track, 1, SEED, budget);
    const mean = track.tally.sumCount / budget;
    console.log(
      `  ${pad(budget, 9)}   ${f(mean, 5)}   ${pad(f(mean - Math.E, 5), 8)}   ${f(SD / Math.sqrt(budget), 5)}          ${matchingDigits(mean, Math.E)}`,
    );
  }
}

title('2. How often a lane lands close to e: seeds 0 to 19,999 for each budget');
{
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
      advanceTrack(track, 1, seed, budget);
      const off = track.tally.sumCount / budget - Math.E;
      if (Math.abs(off) <= 0.1) near += 1;
      if (Math.abs(off) <= 0.01) nearer += 1;
      if (Math.abs(off) <= (2 * SD) / Math.sqrt(budget)) inside += 1;
      sum += off;
      sum2 += off * off;
      worst = Math.max(worst, Math.abs(off));
    }
    const spread = Math.sqrt(sum2 / seeds - (sum / seeds) ** 2);
    console.log(
      `  ${pad(budget, 5)}   ${pad(f((100 * near) / seeds, 1), 9)}%   ${pad(f((100 * nearer) / seeds, 1), 10)}%   ${pad(f((100 * inside) / seeds, 1), 10)}%   ${pad(f(spread, 4), 14)}   ${pad(f(SD / Math.sqrt(budget), 4), 16)}   ${f(worst, 3)}`,
    );
  }
}

title(`3. The series against the runs, 1 m target (${runs} runs, seed ${SEED})`);
{
  const tally = simulateMany(1, createRng(SEED, 200), runs);
  const theory = theoryOf(1);
  const s = summarise(tally, 1);
  console.log(
    '  n   1/n!      sum so far   share needing more than n   share needing exactly n   (n - 1)/n!',
  );
  let partial = 0;
  let atMost = 0;
  for (let n = 0; n <= 8; n++) {
    partial += theory.tails[n];
    atMost += tally.hist[n];
    console.log(
      `  ${n}   ${f(theory.tails[n], 5)}   ${f(partial, 5)}      ${f(1 - atMost / runs, 5)}                     ${f(tally.hist[n] / runs, 5)}                   ${f(theory.pmf[n], 5)}`,
    );
  }
  console.log(`  average ${f(s.meanCount)} ± ${f(s.seCount)}   exact e = ${f(Math.E)}`);
  console.log(`  variance ${f(s.varCount)}   exact 3e - e^2 = ${f(3 * Math.E - Math.E ** 2)}`);
  console.log(`  stacks end at ${f(s.meanTotal)} m   exact e/2 = ${f(theory.meanTotal)}`);
  console.log(`  crossing stick ${f(s.meanLast)} m   exact 2 - e/2 = ${f(theory.meanCrossing)}`);
}

title(`4. Other targets (${runs} runs each)`);
{
  console.log('  target   sticks    ± se     closed form   2t + 2/3   closed form - line');
  [0.5, 1, 2, 3, 3.5, 5, 10].forEach((t, i) => {
    const s = summarise(simulateMany(t, createRng(SEED, 300 + i), runs), t);
    const exact = closedFormMeanCount(t);
    const straight = ASYMPTOTE.slope * t + ASYMPTOTE.intercept;
    console.log(
      `  ${pad(t, 6)}   ${pad(f(s.meanCount), 7)}   ${f(s.seCount)}   ${pad(f(exact, 5), 9)}   ${pad(f(straight, 5), 8)}   ${(exact - straight).toExponential(2)}`,
    );
  });
}

title('5. Computing e the slow way (1 m target, the stream the page uses)');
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
      `  ${pad(total, 11)}   ${f(estimate, 8)}   ${pad(f(estimate - Math.E, 8), 11)}   ${f(SD / Math.sqrt(total), 8)}         ${matchingDigits(estimate, Math.E)}`,
    );
  }
  const seconds = (performance.now() - started) / 1000;
  console.log(`  ${(total / seconds / 1e6).toFixed(0)} million runs per second under Node`);
}
