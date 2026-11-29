# Eulerstick

**How many sticks of random length does it take to pass one metre?** Stack sticks, each a random length between 0 and 1 m, until the stack is taller than a metre; count them; start over. The average count is not 2 but e = 2.71828…, and three lanes doing 10, 1,000 and 100,000 runs of the same experiment show how slowly the average gets there.

**English** | [Türkçe](README.tr.md)

![Three lanes stacking sticks against a centimetre scale until each stack passes the one-metre line; the 10-run lane stops first, the 1,000-run and 100,000-run lanes speed up, and the running average settles onto e in the chart below](docs/media/hero.gif)

**Live demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Why I built this

There is a known mathematical result: lay sticks of random length between 0 and 1 m end to end until they pass one metre, and the expected number of sticks is e. A proof tells you where the average ends up, but not how it gets there. I built this to try it: to see what the average looks like after 10 runs, after a thousand, after a hundred thousand, and how much it changes from one seed to the next.

## What is in it

- **Three lanes, one experiment.** Each lane stacks sticks against a vertical scale and starts a new stack when one has passed the target. The lanes differ only in how many runs they do: 10, 1,000 and 100,000 by default, adjustable from 10 to 10 million.
- **Nested runs.** Run number k is the same run in every lane, so with one seed the first 10 runs of every lane are the same 10 runs and the first 1,000 runs of the two longer lanes are the same 1,000. The three averages are one experiment read off at three moments.
- **Playback that speeds up.** The first dozen runs are stacked stick by stick; after that whole runs go by faster and faster. A lane stops at its budget and shows its final average, its distance from e and how many digits agree.
- **One chart under the lanes.** The running averages on a logarithmic axis, inside a funnel of two standard errors around the exact value, with a post where each lane stops.
- **Where the e comes from.** The argument in four short steps of school geometry and one formula (why the chances are 1, 1, 1/2, 1/6, 1/24 and why they are added up), the geometry behind 1/2 and 1/6 as sampled points in a square and a cube, and a table that puts each term 1/n! of the series and its running sum beside the measured share of runs that needed more than n sticks.
- **Why is it not two?** Where the stacks actually end, and how long the stick that crosses the line is, measured against Wald's identity and the length-biased (inspection paradox) theory.
- **The average takes its time.** The convergence chart lane by lane, and a histogram of the count with the exact probabilities marked on the bars.
- **Move the target.** The exact expected count for every target from 0 to 10 m with simulated points on top: e^t up to one metre, a corner there, and then the straight line 2t + 2/3.
- **A very slow way to compute e.** A Web Worker that does nothing but count sticks, with the estimate, its standard error and the number of correct digits, and a chart of the estimate wandering around e inside a band that narrows tenfold for every hundred times more runs.

![The lane-by-lane charts: running averages entering the funnel of two standard errors, with the histograms filling in below](docs/media/settle.gif)

## The model

Sticks $X_1, X_2, \dots$ are drawn independently and evenly between 0 and 1 m, and $S_n = X_1 + \dots + X_n$. For a target $t$ the count is the first $n$ at which the stack is taller than the target:

$$N = \min\{\, n : S_n > t \,\}$$

### Why the answer is e

Take a target of 1 m. The argument needs nothing beyond school geometry.

1. **Count the sticks one question at a time.** For each stick in turn, ask whether it gets laid at all. The first one always does. So does the second, because one stick is at most a metre and has not passed it. The third is laid only if the first two together are still under a metre, the fourth only if the first three are, and so on. The average number of sticks is these chances added up:

   $$E[N] = 1 + 1 + P(\text{two fit}) + P(\text{three fit}) + \dots$$

2. **Two sticks fit half the time.** Draw the first length along one side of a unit square and the second along the other, so that every pair of sticks is a point in the square. The two fit under a metre when the point lies under the diagonal. That region is a triangle: half of base times height.

   $$P(\text{two fit}) = \tfrac{1}{2} \times 1 \times 1 = \tfrac{1}{2}$$

3. **Three sticks fit one time in six.** With a third length the square becomes a cube, and the three fit when the point lies in the corner cut off by the plane where the lengths add up to exactly one metre. That corner is a pyramid whose base is the triangle from before (area 1/2) and whose height is 1: a third of base times height.

   $$P(\text{three fit}) = \tfrac{1}{3} \times \tfrac{1}{2} \times 1 = \tfrac{1}{6}$$

4. **Every further stick divides once more.** A fourth stick needs a fourth dimension, which cannot be drawn, but the rule carries on: the corner in $n$ dimensions is $1/n$ of base times height. So four sticks fit with chance $\tfrac14 \times \tfrac16 = \tfrac1{24}$, five with $\tfrac15 \times \tfrac1{24} = \tfrac1{120}$, and $n$ sticks with

   $$P(n \text{ fit}) = \frac{1}{2 \times 3 \times 4 \times \dots \times n} = \frac{1}{n!}$$

Adding these up gives the series for e:

$$E[N] = 1 + 1 + \frac{1}{2!} + \frac{1}{3!} + \frac{1}{4!} + \dots = e = 2.71828\ldots$$

The partial sums are 1, 2, 2.5, 2.6667, 2.7083, 2.7167, 2.7181, 2.71825, 2.71828. The page shows them term by term next to what the runs give; from a million runs (`npm run measure`):

| $n$ | Chance that stick $n + 1$ is laid, $1/n!$ | Sum so far | Share of runs that laid stick $n + 1$ |
| --: | ----------------------------------------: | ---------: | ------------------------------------: |
|   0 |                                         1 |          1 |                               1.00000 |
|   1 |                                         1 |          2 |                               1.00000 |
|   2 |                                   0.50000 |    2.50000 |                               0.49926 |
|   3 |                                   0.16667 |    2.66667 |                               0.16583 |
|   4 |                                   0.04167 |    2.70833 |                               0.04119 |
|   5 |                                   0.00833 |    2.71667 |                               0.00831 |
|   6 |                                   0.00139 |    2.71806 |                               0.00139 |
|   7 |                                   0.00020 |    2.71825 |                               0.00020 |
|   8 |                                   0.00002 |    2.71828 |                               0.00002 |

The count itself has the distribution $P(N = n) = (n-1)/n!$ and variance $3e - e^2 \approx 0.766$.

### How close after how many runs

The average of $n$ runs misses the exact value by about one standard error:

$$\mathrm{SE} = \frac{\sigma}{\sqrt{n}}, \qquad \sigma = \sqrt{3e - e^2} \approx 0.875$$

That is 0.28 for 10 runs, 0.028 for 1,000 and 0.0028 for 100,000: a hundred times the runs for one more digit.

### Other targets

For a target $x \le 1$ the same argument gives $P(N > n) = x^n/n!$ and $E[N] = e^x$. For longer targets the expected count $m(t) = E[N]$ satisfies the renewal equation $m(t) = 1 + \int_0^1 m(t-u)\,du$ (with $m = 0$ for negative arguments), which solves to

$$m(t) = \sum_{k=0}^{\lfloor t \rfloor} \frac{(-1)^k (t-k)^k e^{\,t-k}}{k!}, \qquad m(2) = e^2 - e, \qquad m(t) \to 2t + \tfrac{2}{3}$$

The alternating sum loses its digits to cancellation beyond ten metres or so, and the same happens much earlier for the distribution of the count. `src/sim/theory.ts` therefore keeps the distribution function of $S_n$ as one polynomial per metre in Bernstein form and gets the next one by integration, which involves no cancellation. The tests check this against the closed form up to 10 m.

### Where the stack ends, and the stick that crosses

Wald's identity gives the mean height of a finished stack, and with it the mean overshoot:

$$E[S_N] = E[N] \cdot \tfrac{1}{2}, \qquad \text{at 1 m: } \frac{e}{2} \approx 1.359 \text{ m}$$

The mean length of the stick that crosses the line is

$$E[X_N] = \frac{m(t)}{2} - \int_0^{\min(t,1)} r\, m(t-r)\, dr$$

which is $2 - e/2 \approx 0.641$ m at 1 m and tends to the length-biased mean $E[X^2]/E[X] = 2/3$ m on a tall stack.

### What it leaves out

- Sticks are independent, have no width and sit perfectly on top of each other; nothing is measured with error.
- The funnel is a statement about each run count separately (about 95% there), not about the whole path at once.
- The three lanes share their random numbers and are therefore not independent of each other. Each one on its own is exact.
- After the first dozen runs only the latest stack of each batch is drawn; every run is still counted.

## Things I found

All figures are from `npm run measure`; one million runs per case and seed 1958 unless stated.

1. **The average gets to e, slowly.** The page's default seed, one experiment read off along the way:

   |      Runs | Average |   Off by | Standard error | Digits right |
   | --------: | ------: | -------: | -------------: | -----------: |
   |        10 | 2.90000 | +0.18172 |        0.27673 |            1 |
   |     1,000 | 2.74100 | +0.02272 |        0.02767 |            2 |
   |   100,000 | 2.71905 | +0.00077 |        0.00277 |            3 |
   | 1,000,000 | 2.71911 | +0.00083 |        0.00088 |            3 |

   Ten times more runs between the last two rows bought nothing: the average moved slightly away from e, still inside its standard error.

2. **Ten runs are a lottery.** Over 20,000 different seeds a 10-run lane landed within 0.1 of e 27.2% of the time, and the furthest one was off by 1.38. The spread of those 10-run averages was 0.2770 (theory: 0.875/√10 = 0.2767), and 95.7% lay within two standard errors. A 1,000-run lane was within 0.1 of e in all but a handful of the 20,000 seeds (furthest: 0.118) and within 0.01 in 28.4%.
3. **The series shows up line by line.** In a million runs, 49.93% needed more than two sticks (1/2! = 50%), 16.58% more than three (1/3! = 16.67%), 4.12% more than four (4.17%) and 0.83% more than five (0.83%). That batch averaged 2.7162 ± 0.0009, a little over two standard errors below e, which roughly one batch in fifty does.
4. **"Two" fails in two places.** In the same batch the stacks ended at 1.3588 m on average, not at 1 m (Wald: e/2 = 1.3591), and the stick lying across the line averaged 0.6405 m (theory: 2 − e/2 = 0.6409) against 0.5 m for a stick picked blindly.
5. **The straight line takes over almost at once.** The exact count is above 2t + 2/3 by 0.052 at 1 m, by 0.0041 at 2 m, below it by 0.0001 at 3 m and within 2 × 10⁻¹⁰ of it at 10 m. Simulated at 2 m: 4.6721 ± 0.0012 against e² − e = 4.6708.
6. **As a way to compute e it is hopeless.** The worker's 200 million runs give 2.71834: four correct digits. The error follows 0.875/√runs, so ten digits would need about 3 × 10¹⁸ runs.

![The finished default run in the light theme: 2.90 after 10 runs, 2.741 after 1,000 and 2.7191 after 100,000](docs/media/run-light.png)

![The proof panel: the three steps, sampled points in the unit square and the unit cube, and the series term by term](docs/media/proof-dark.png)

![The expected count against the target for the first three metres](docs/media/explorer-light.png)

## Controls

| Control                          | What it does                                                         |
| -------------------------------- | -------------------------------------------------------------------- |
| Play / Pause, One stick, One run | run by itself, or stack a single stick, or finish a single run       |
| 1,000 more runs, Skip to the end | jump ahead by a thousand runs, or straight to the end of every lane  |
| − / +                            | playback speed, from a quarter to four times the normal pace         |
| Restart, Seed, New seed          | start again from zero runs; the same seed always gives the same runs |
| Settings rail                    | the number of runs for each lane; the target from 0.1 to 10 m        |
| Try                              | four prepared setups                                                 |
| Copy link                        | the whole setup is in the query string                               |

| Key     | Action                               |
| ------- | ------------------------------------ |
| `Space` | play or pause (replay when finished) |
| `.`     | stack one stick                      |
| `/`     | finish one run                       |
| `K`     | 1,000 more runs                      |
| `S`     | skip to the end                      |
| `[` `]` | slower, faster                       |
| `R`     | restart                              |
| `N`     | new seed                             |
| `T`     | light or dark theme                  |
| `?`     | list of shortcuts                    |

With `prefers-reduced-motion` no sticks are animated: the lanes are computed straight to the end and the page shows the result.

## Running it locally

```sh
npm install
npm run dev        # development server
npm test           # model against theory
npm run lint
npm run build      # production build in dist/
npm run measure    # the figures quoted above
npm run capture    # re-record the media (needs Chrome and ffmpeg)
```

The model is in `src/sim` and has no access to the page (an ESLint rule keeps it that way), so the same code runs in the page, in the worker, in the tests and in `scripts/measure.ts`.

## Roadmap

- Other length distributions as an optional extension.
- The distribution of the overshoot, not only its mean.
- The same question for products instead of sums.

## References

- 18th William Lowell Putnam Mathematical Competition (1958), problem A3: show that the expected number of random numbers from [0, 1] needed for the sum to exceed 1 is e.
- ProofWiki, [Number of Random Fractional Reals whose Total Exceeds 1](https://www.proofwiki.org/wiki/Number_of_Random_Fractional_Reals_whose_Total_Exceeds_1) (statement of the result).
- K. G. Russell, "On the number of uniform random variables which must be added to exceed a given level", _Journal of Applied Probability_ 20 (1983), 172–177.
- B. Ćurgus and R. I. Jewett, "An unexpected limit of expected values", _Expositiones Mathematicae_ 25 (2007), 1–20.
- J. Geneson, "Asymptotic bounds on renewal process stopping times", [arXiv:1605.00277](https://arxiv.org/abs/1605.00277) (2016), which quotes the closed form and the limit 2t + 2/3.

## Licence

MIT © 2026 Mehmet Burak Taşkaya
