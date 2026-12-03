# Federal Reserve Rate Hikes and US Stock Returns

Individual project for the course "Advanced Math".

**Website:** https://oleksandra-shevchuk.github.io/advanced-math-project/

**Research question:** Do US stocks fall in the days after the Federal Reserve raises interest rates?

## Why rates should matter: price as a geometric series

A stock's price can be modelled as the present value of all its future dividends. With next year's dividend $D$, dividends growing at rate $g$ each year, and discount rate $r$:

$$
P = \sum_{t=1}^{\infty} \frac{D(1+g)^{t-1}}{(1+r)^t}
  = \frac{D}{1+r} \sum_{k=0}^{\infty} q^k,
  \qquad q = \frac{1+g}{1+r}.
$$

This is a geometric series (course chapter 1, Infinite Series). It converges only when $|q| < 1$, i.e. $r > g$, and then sums to

$$
P = \frac{D}{r - g} \qquad \text{(Gordon growth model).}
$$

The price falls as $r$ rises: $\dfrac{\partial P}{\partial r} = -\dfrac{D}{(r-g)^2} < 0$. A Fed rate hike raises the discount rate, so the model predicts lower prices. This extends the present-value example in course chapter 2. The analyses below test the prediction against data. One caveat: markets often expect hikes in advance, so part of the price drop may come before the announcement.

## Data

- [FRED](https://fred.stlouisfed.org/): target rate series DFEDTARU (from Dec 2008) and DFEDTAR (before), to identify hike dates; FEDFUNDS (monthly effective rate), for the regression.
- [Kenneth French Data Library](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html): daily Fama/French 3 Factors; market return = Mkt-RF + RF.
- `data/fomc_hike_announcements.csv`: FOMC announcement date for each of the 52 FRED hike dates, used as an alternative day 0. From 2017 on, FRED dates a hike one day after the announcement. 50 dates come from [Federal Reserve](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm) rate-change tables and FOMC statements; the 2 hikes of 2015-12-16 and 2016-12-14 keep their FRED date, not checked against a Fed page.

## Analyses

1. **Event study:** average cumulative market return from 5 trading days before to 5 after each hike, with a t-test against normal days.
2. **Regression:** monthly market return on the monthly rate change.

## Figures

All figures are made by the scripts in `src/` and saved as PNG and PDF in `figures/`.

<p align="center">
  <img src="figures/fig1_event_car.png" alt="Event study, FRED dates" width="49%">
  <img src="figures/fig1_event_car_fomc.png" alt="Event study, FOMC dates" width="49%">
</p>
<p align="center">
  <img src="figures/fig2_rate_vs_return.png" alt="Rate change vs. return" width="49%">
</p>

- **Figure 1 (top left):** average cumulative abnormal return around hikes, day 0 = FRED hike date, with a 95% confidence band ([PDF](figures/fig1_event_car.pdf)).
- **Figure 1b (top right):** same, with day 0 = FOMC announcement ([PDF](figures/fig1_event_car_fomc.pdf)).
- **Figure 2 (bottom):** monthly change in the fed funds rate vs. monthly market return, with the fitted regression line ([PDF](figures/fig2_rate_vs_return.pdf)).

## Main findings

| Analysis | Estimate | p | Significant at 5%? |
|---|---|---|---|
| Event study, CAR(-5..+5), FRED date | -0.56% | 0.22 | No |
| Event study, CAR(-5..+5), FOMC date | -0.63% | 0.18 | No |
| Regression slope (% return per pp rate change) | +1.18 (R² = 0.002) | 0.36 | No |

- **Small dip, right direction.** Around the 52 hikes of 1994-2026 the market ends about 0.6% lower on average, as the present-value model predicts.
- **Not statistically significant.** The 95% band contains 0 on every day; reactions to single hikes vary too much for a 0.6% average to stand out.
- **Most of the drop comes after the hike.** The market dips by day -3 but is back to about -0.1% by day -1. Most of the 0.6% decline builds up from day 0 to day +5, after the decision.
- **No monthly link.** Rate changes explain 0.2% of monthly returns, and the slope even has the wrong sign. The Fed hikes when the economy is strong, which also raises expected dividends, hiding the discount-rate effect.

**Answer:** stocks drift slightly lower around Fed hikes, but the effect is small, builds up mostly in the days after the decision, and is not distinguishable from zero. Limitations: only 52 events, a simple mean-return benchmark, and no separation of expected from surprise rate changes.

## Repository structure

```
data/      raw data: FRED rate series, Fama/French daily factors, FOMC announcement dates
src/       event_study.py (analysis 1, Figure 1), regression.py (analysis 2, Figure 2)
results/   CSV outputs: CAR tables, t-tests, regression data and summary
figures/   figures as PNG and PDF
website/   project website: index.html, style.css, app.js, data.js (copied from the CSVs by build-data.mjs)
.github/   workflows/pages.yml: deploys website/ to GitHub Pages
requirements.txt   Python packages
```

## Setup and usage

Requires Python 3.11 or newer (tested on 3.13). Run from the repo root (Windows paths, as in the scripts).

```
python -m venv .venv

.venv\Scripts\python -m pip install -r requirements.txt

.venv\Scripts\python -I src/event_study.py

.venv\Scripts\python -I src/regression.py

node website/build-data.mjs
```

1. Create a virtual environment.
2. Install the Python packages.
3. Run the event study: writes the CAR tables, t-tests and Figure 1 to `results/` and `figures/`.
4. Run the regression: writes the regression data, summary and Figure 2.
5. Copy the result CSVs into `website/data.js` (needs Node.js); run after the results change.

To view the website locally, open `website/index.html` in a browser. Pushing changes in `website/` to `main` redeploys it to GitHub Pages via `.github/workflows/pages.yml`; it can also be started by hand from the Actions tab.
