# Federal Reserve Rate Hikes and US Stock Returns

Individual project for the course "Advanced Math".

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

1. Average cumulative return around hikes, with a 95% confidence band.
2. Monthly rate change vs. return, with a fitted line.
