# Federal Reserve Rate Hikes and US Stock Returns

Individual project for the course "Advanced Math".

**Research question:** Do US stocks fall in the days after the Federal Reserve raises interest rates?

## Data

- [FRED](https://fred.stlouisfed.org/): target rate series DFEDTARU (from Dec 2008) and DFEDTAR (before), to identify hike dates; FEDFUNDS (monthly effective rate), for the regression.
- [Kenneth French Data Library](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html): daily Fama/French 3 Factors; market return = Mkt-RF + RF.

## Analyses

1. **Event study:** average cumulative market return from 5 trading days before to 5 after each hike, with a t-test against normal days.
2. **Regression:** monthly market return on the monthly rate change.

## Figures

1. Average cumulative return around hikes, with a 95% confidence band.
2. Monthly rate change vs. return, with a fitted line.
