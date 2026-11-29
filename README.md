# Eulerstick

**How many sticks of random length does it take to pass one metre?** Lay sticks end to end until the row is longer than a metre, count them, start over. If the lengths are spread evenly between 0 and 1 m, the average stick is half a metre long and the average count is not 2. It is e = 2.71828…

**English** | [Türkçe](README.tr.md)

![Three lanes laying sticks along the same scale until each row passes the one-metre line; the stick that crosses is drawn in orange and the running average of each lane is shown above it](docs/media/hero.gif)

**Live demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Why I built this

I had seen the statement "keep adding random numbers between 0 and 1 until the sum exceeds 1; on average you need e of them" several times and never really believed it. My head kept saying two: the average number is a half, two halves make one.

So I wanted to watch it happen, and then to find out exactly where the "two" argument goes wrong. It turned out to go wrong in two separate places, both of which have names, and the answer turned out to depend on how the lengths are distributed in a way I did not expect at all. A stick that is always exactly half a metre needs three. One that is always 51 cm needs two.

## What is in it

- **Three lanes, one target.** Each lane lays its own row of sticks along the same scale. The default three are uniform lengths between 0 and 1 m, exponential lengths with a mean of 0.5 m, and sticks of exactly 0.5 m. All of them average half a metre per stick. Every lane can be switched to uniform on (0, L), exponential, symmetric triangular, two fixed lengths with a chosen probability, or one fixed length.
- **The same luck in every lane.** A run draws one sequence of random numbers and every lane turns it into lengths through its own distribution, so the lanes differ only in what they make of the same numbers.
- **Why is it not two?** Where the rows actually end, and how long the stick that crosses the line is, measured against Wald's identity and the length-biased (inspection paradox) theory.
- **The average takes its time.** For each lane the running average against the number of runs on a logarithmic axis, inside a funnel of two standard errors around the exact value, and a histogram of the count with the exact probabilities marked on the bars.
- **Where the e comes from.** The proof as a picture: two sticks fit under a metre when a random point of the unit square lies under the diagonal (1/2), three when a random point of the cube lies in a corner pyramid (1/6), n with probability 1/n!, and the sum of those is e.
- **Move the target.** The exact expected count for every target from 0 to 10 m with simulated points on top: e^t up to one metre, a corner there, and then the straight line 2t + 2/3.
- **A very slow way to compute e.** A Web Worker that does nothing but count sticks, with the estimate, its standard error and the number of correct digits.

![The running averages of the three lanes entering the funnel of two standard errors, with the histograms filling in below](docs/media/settle.gif)

## The model

Sticks $X_1, X_2, \dots$ are independent draws from one length distribution with mean $\mu$, and $S_n = X_1 + \dots + X_n$. For a target $t$ the count is the first $n$ at which the row is strictly longer than the target:

$$N = \min\{\, n : S_n > t \,\}$$

A row that lands exactly on the target has not passed it. With continuous lengths that never happens. With fixed lengths it decides the answer.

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

### Where the row ends, and the stick that crosses

Wald's identity gives the mean length of a finished row, and with it the mean overshoot:

$$E[S_N] = E[N]\,\mu, \qquad E[S_N] - t = \text{mean overshoot}$$

For a length density $f$ the mean length of the stick that crosses the line is

$$E[X_N] = \mu\, m(t) - \int_0^t r f(r)\, m(t-r)\, dr$$

which is $2 - e/2 \approx 0.641$ m for uniform sticks and a 1 m target, and $\mu\,(2 - e^{-t/\mu})$ for exponential ones. On a long row it tends to the length-biased mean $E[X^2]/\mu$.

### What it leaves out

- Sticks are independent, have no width and lie perfectly end to end; nothing is measured with error.
- "Passing" has a tolerance of $10^{-9}$ m, so that ten sticks of 0.1 m count as exactly one metre in floating point.
- The triangular distribution is symmetric only. Fixed and two-length sticks live on a centimetre grid.
- The funnel is a statement about each run count separately (about 95% there), not about the whole path at once.
- The three lanes share their random numbers and are therefore not independent of each other. Each one on its own is exact.

## Things I found

All figures are from `npm run measure`: one million runs per case, seed 1958, unless stated.

1. **It really is e, and the other two lanes say 3.** Uniform sticks: 2.7190 ± 0.0009 sticks per run (exact: 2.7183). Exponential sticks with the same mean: 2.9975 ± 0.0014 (exact: 3). Sticks of exactly 0.5 m: 3 every time, because two of them only reach the line. With 0.49 m it is still 3; with 0.51 m it is 2.
2. **"Two" fails in two places.** The uniform rows ended at 1.3591 m on average, not at 1 m (Wald: e/2 = 1.3591), and the stick lying across the line averaged 0.6407 m (theory: 2 − e/2 = 0.6409) against 0.5 m for a stick picked blindly. For exponential sticks the crossing stick averaged 0.9323 m (theory 0.9323), nearly twice the mean.
3. **Spread alone does not order the answers.** Four distributions with a mean of 0.5 m and a 1 m target: triangular 2.5866 (exact 2.5870), uniform 2.7179 (2.7183), a coin flip between 0.1 m and 0.9 m 2.9981 (2.9990), exponential 2.9996 (3). The least spread-out of all, the fixed 0.5 m stick, also gives 3.
4. **The straight line takes over almost at once.** The exact count for uniform sticks is above 2t + 2/3 by 0.052 at 1 m, by 0.0041 at 2 m, below it by 0.0001 at 3 m and within 2 × 10⁻¹⁰ of it at 10 m. Simulated at 2 m: 4.6721 ± 0.0012 against e² − e = 4.6708.
5. **As a way to compute e it is hopeless.** With the page's default seed the uniform lane reads 2.90 after 10 runs, 2.87 after 100, 2.741 after 1,000, 2.7274 after 10,000 and 2.7191 after a million. The worker's 200 million runs give 2.71834: four correct digits. The error follows 0.875/√runs, so ten digits would need about 3 × 10¹⁸ runs.

![The proof panel: sampled points in the unit square and the unit cube, and the table of 1/n!](docs/media/proof-dark.png)

![The stage in the light theme after a thousand runs](docs/media/run-light.png)

![The expected count against the target for the first three metres](docs/media/explorer-light.png)

## Controls

| Control                          | What it does                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Play / Pause, One stick, One run | run by itself, or lay a single stick, or finish a single run                      |
| 1,000 more runs                  | add a thousand runs at once                                                       |
| − / +                            | speed, from 2 sticks a second to 10,000 runs a second                             |
| Restart, Seed, New seed          | start again from zero runs; the same seed always gives the same runs              |
| Lane menus and the settings rail | length distribution and its parameters for each lane; the target from 0.1 to 10 m |
| Try                              | six prepared setups                                                               |
| Copy link                        | the whole setup is in the query string                                            |

| Key     | Action              |
| ------- | ------------------- |
| `Space` | play or pause       |
| `.`     | lay one stick       |
| `/`     | finish one run      |
| `K`     | 1,000 more runs     |
| `[` `]` | slower, faster      |
| `R`     | restart             |
| `N`     | new seed            |
| `T`     | light or dark theme |
| `?`     | list of shortcuts   |

With `prefers-reduced-motion` nothing plays by itself: the page opens paused on a finished batch of a thousand runs.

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
