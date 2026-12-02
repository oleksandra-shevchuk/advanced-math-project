"""Regression: monthly market return on the monthly change in the fed funds rate.

Reads the CSVs in data/ (does not import get_data.py) and writes
results/regression_monthly.csv, results/regression_summary.csv and
figures/fig2_rate_vs_return.png.

Run from the repo root:  .venv\\Scripts\\python -I src/regression.py
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def load_monthly_return():
    """Market return (Mkt-RF + RF) compounded within each calendar month, in percent."""
    ff = pd.read_csv(DATA / "french_FF3_daily.csv", parse_dates=["date"], index_col="date")
    daily = (ff["Mkt-RF"] + ff["RF"]) / 100
    monthly = (1 + daily).groupby(daily.index.to_period("M")).prod() - 1
    return 100 * monthly


def load_rate_change():
    """Month-on-month change in FEDFUNDS (monthly average effective rate), in percentage points."""
    ff = pd.read_csv(DATA / "fred_FEDFUNDS.csv", parse_dates=["date"], index_col="date")["FEDFUNDS"]
    ff.index = ff.index.to_period("M")
    return ff.diff().dropna()


def plot(df, fit, path):
    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.scatter(df["rate_change"], df["market_return"], s=14, alpha=0.6, color="tab:blue", label="Month")
    x = pd.Series([df["rate_change"].min(), df["rate_change"].max()])
    ax.plot(x, fit.intercept + fit.slope * x, color="tab:red",
            label=f"Fitted line: slope {fit.slope:.2f} (p = {fit.pvalue:.2f})")
    ax.axhline(0, color="grey", lw=0.8)
    ax.axvline(0, color="grey", lw=0.8)
    ax.set_xlabel("Monthly change in fed funds rate (percentage points)")
    ax.set_ylabel("Monthly market return (%)")
    ax.set_title(f"Rate changes and US market returns (n = {len(df)} months)")
    ax.legend(loc="best", frameon=False)
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    fig.savefig(path.with_suffix(".pdf"), metadata={"CreationDate": None})  # no timestamp: same file each run
    plt.close(fig)


def main():
    df = pd.concat({"rate_change": load_rate_change(), "market_return": load_monthly_return()},
                   axis=1, join="inner")
    assert len(df) == 393, len(df)
    assert str(df.index[0]) == "1994-01" and str(df.index[-1]) == "2026-09"

    fit = stats.linregress(df["rate_change"], df["market_return"])
    summary = pd.DataFrame({
        "slope": [fit.slope], "slope_se": [fit.stderr], "t": [fit.slope / fit.stderr],
        "p": [fit.pvalue], "intercept": [fit.intercept], "intercept_se": [fit.intercept_stderr],
        "r2": [fit.rvalue ** 2], "n_months": [len(df)],
    })

    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "figures").mkdir(exist_ok=True)
    df.rename_axis("month").to_csv(ROOT / "results" / "regression_monthly.csv", float_format="%.4f")
    summary.to_csv(ROOT / "results" / "regression_summary.csv", index=False, float_format="%.4f")
    plot(df, fit, ROOT / "figures" / "fig2_rate_vs_return.png")

    print(summary.to_string(index=False, float_format="%.3f"))


if __name__ == "__main__":
    main()
