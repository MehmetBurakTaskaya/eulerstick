# Eulerstick

**How many sticks of random length does it take to pass one metre?** Stack sticks until the stack is taller than a metre, count them, start over. With lengths spread evenly between 0 and 1 m the average count is not 2 but e = 2.71828…, and three lanes doing 10, 1,000 and 100,000 runs of the same experiment show how slowly the average gets there.

**English** | [Türkçe](README.tr.md)

![Three lanes stacking sticks against a centimetre scale until each stack passes the one-metre line; the 10-run lane stops first, the 1,000-run and 100,000-run lanes speed up, and the running average settles onto e in the chart below](docs/media/hero.gif)

**Live demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Why I built this

There is a known mathematical result: lay sticks of random length between 0 and 1 m end to end until they pass one metre, and the expected number of sticks is e. A proof tells you where the average ends up, but not how it gets there. I built this to try it: to see what the average looks like after 10 runs, after a thousand, after a hundred thousand, and how much it changes from one seed to the next.

## What is in it

- **Three lanes, one experiment.** Each lane stacks sticks against a vertical scale and starts a new stack when one has passed the target. By default all three draw uniform lengths between 0 and 1 m and differ only in how many runs they do: 10, 1,000 and 100,000 (adjustable from 10 to 10 million).
- **Nested runs.** Run number k is the same run in every lane, so with one seed the first 10 runs of every lane are the same 10 runs and the first 1,000 runs of the two longer lanes are the same 1,000. The three averages are one experiment read off at three moments.
- **Playback that speeds up.** The first dozen runs are stacked stick by stick; after that whole runs go by faster and faster. A lane stops at its budget and shows its final average, its distance from e and how many digits agree.
- **One chart under the lanes.** The running averages on a logarithmic axis, inside a funnel of two standard errors around the exact value, with a post where each lane stops.
- **Other ways to cut the sticks.** Every lane can be switched to uniform on (0, L), exponential, symmetric triangular, two fixed lengths with a chosen probability, or one fixed length, and lanes with different distributions still share their random numbers. "Three ways to cut the sticks" puts uniform, exponential and fixed half-metre sticks side by side.
- **Why is it not two?** Where the stacks actually end, and how long the stick that crosses the line is, measured against Wald's identity and the length-biased (inspection paradox) theory.
- **The average takes its time.** The same chart lane by lane, and a histogram of the count with the exact probabilities marked on the bars.
- **Where the e comes from.** The proof as a picture: two sticks fit under a metre when a random point of the unit square lies under the diagonal (1/2), three when a random point of the cube lies in a corner pyramid (1/6), n with probability 1/n!, and the sum of those is e.
- **Move the target.** The exact expected count for every target from 0 to 10 m with simulated points on top: e^t up to one metre, a corner there, and then the straight line 2t + 2/3.
- **A very slow way to compute e.** A Web Worker that does nothing but count sticks, with the estimate, its standard error and the number of correct digits.

![The lane-by-lane charts: running averages entering the funnel of two standard errors, with the histograms filling in below](docs/media/settle.gif)

## The model

Sticks $X_1, X_2, \dots$ are independent draws from one length distribution with mean $\mu$, and $S_n = X_1 + \dots + X_n$. For a target $t$ the count is the first $n$ at which the stack is strictly taller than the target:

$$N = \min\{\, n : S_n > t \,\}$$

A stack that lands exactly on the target has not passed it. With continuous lengths that never happens. With fixed lengths it decides the answer.

### Uniform lengths on (0, 1)

For a target $x \le 1$ the first $n$ sticks fit with the volume of a corner of the $n$-dimensional unit cube, and the mean of a count is the sum of its tail probabilities:

$$P(N > n) = P(S_n \le x) = \frac{x^n}{n!}, \qquad E[N] = \sum_{n \ge 0} \frac{x^n}{n!} = e^x$$

At $x = 1$ this gives $E[N] = e$, with

$$P(N = n) = \frac{n-1}{n!}, \qquad \operatorname{Var}(N) = 3e - e^2 \approx 0.766$$

For longer targets the expected count $m(t) = E[N]$ satisfies the renewal equation $m(t) = 1 + \int_0^1 m(t-u)\,du$ (with $m = 0$ for negative arguments), which solves to

$$m(t) = \sum_{k=0}^{\lfloor t \rfloor} \frac{(-1)^k (t-k)^k e^{\,t-k}}{k!}, \qquad m(2) = e^2 - e, \qquad m(t) \to 2t + \tfrac{2}{3}$$

The limit is a special case of $m(t) \to t/\mu + E[X^2]/(2\mu^2)$, which holds for every length distribution that is not concentrated on a grid.

The alternating sum loses its digits to cancellation beyond ten metres or so, and the same happens much earlier for the distribution of the count. `src/sim/theory.ts` therefore keeps the distribution function of $S_n$ as one polynomial per unit interval in Bernstein form and gets the next one by integration, which involves no cancellation. The tests check this against the closed form up to 10 m.

### The other distributions

| Lengths                          | Count                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Exponential, mean $\mu$          | $N - 1$ is Poisson with mean $t/\mu$, so $E[N] = 1 + t/\mu$ for every target                                    |
| Fixed, $c$                       | $N = \lfloor t/c \rfloor + 1$, every time                                                                       |
| Symmetric triangular on $(0, W)$ | such a stick is the sum of two uniform sticks on $(0, W/2)$, so $P(N > n)$ is the uniform tail with $2n$ sticks |
| Two lengths                      | a finite sum over the binomial number of sticks of the first length                                             |

### How close after how many runs

The average of $n$ runs misses the exact value by about one standard error:

$$\mathrm{SE} = \frac{\sigma}{\sqrt{n}}, \qquad \sigma = \sqrt{3e - e^2} \approx 0.875$$

That is 0.28 for 10 runs, 0.028 for 1,000 and 0.0028 for 100,000: a hundred times the runs for one more digit.

### Where the stack ends, and the stick that crosses

Wald's identity gives the mean height of a finished stack, and with it the mean overshoot:

$$E[S_N] = E[N]\,\mu, \qquad E[S_N] - t = \text{mean overshoot}$$

For a length density $f$ the mean length of the stick that crosses the line is

$$E[X_N] = \mu\, m(t) - \int_0^t r f(r)\, m(t-r)\, dr$$

which is $2 - e/2 \approx 0.641$ m for uniform sticks and a 1 m target, and $\mu\,(2 - e^{-t/\mu})$ for exponential ones. On a tall stack it tends to the length-biased mean $E[X^2]/\mu$.

### What it leaves out

- Sticks are independent, have no width and sit perfectly on top of each other; nothing is measured with error.
- "Passing" has a tolerance of $10^{-9}$ m, so that ten sticks of 0.1 m count as exactly one metre in floating point.
- The triangular distribution is symmetric only. Fixed and two-length sticks live on a centimetre grid.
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
3. **"Two" fails in two places.** Uniform stacks ended at 1.3591 m on average, not at 1 m (Wald: e/2 = 1.3591), and the stick lying across the line averaged 0.6407 m (theory: 2 − e/2 = 0.6409) against 0.5 m for a stick picked blindly.
4. **How the sticks are cut matters, and spread alone does not order the answers.** With a mean of 0.5 m and a 1 m target: triangular 2.5866 (exact 2.5870), uniform 2.7179 (2.7183), a coin flip between 0.1 m and 0.9 m 2.9981 (2.9990), exponential 2.9996 (3). Sticks of exactly 0.5 m need 3 every time, because two of them only reach the line; 0.49 m still gives 3 and 0.51 m gives 2.
5. **The straight line takes over almost at once.** The exact count for uniform sticks is above 2t + 2/3 by 0.052 at 1 m, by 0.0041 at 2 m, below it by 0.0001 at 3 m and within 2 × 10⁻¹⁰ of it at 10 m. Simulated at 2 m: 4.6721 ± 0.0012 against e² − e = 4.6708.
6. **As a way to compute e it is hopeless.** The worker's 200 million runs give 2.71834: four correct digits. The error follows 0.875/√runs, so ten digits would need about 3 × 10¹⁸ runs.

![The finished default run in the light theme: 2.90 after 10 runs, 2.741 after 1,000 and 2.7191 after 100,000](docs/media/run-light.png)

![Three ways to cut the sticks: uniform, exponential and fixed half-metre sticks after 1,000 runs each](docs/media/cuts-dark.png)

![The proof panel: sampled points in the unit square and the unit cube, and the table of 1/n!](docs/media/proof-dark.png)

![The expected count against the target for the first three metres](docs/media/explorer-light.png)

## Controls

| Control                          | What it does                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| Play / Pause, One stick, One run | run by itself, or stack a single stick, or finish a single run                          |
| 1,000 more runs, Skip to the end | jump ahead by a thousand runs, or straight to the end of every lane                     |
| − / +                            | playback speed, from a quarter to four times the normal pace                            |
| Restart, Seed, New seed          | start again from zero runs; the same seed always gives the same runs                    |
| Lane menus and the settings rail | runs, length distribution and its parameters for each lane; the target from 0.1 to 10 m |
| Try                              | eight prepared setups                                                                   |
| Copy link                        | the whole setup is in the query string                                                  |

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

- An asymmetric triangular distribution and a free-form histogram of lengths.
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
