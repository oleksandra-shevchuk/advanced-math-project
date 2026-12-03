"""Event study: market returns around Fed rate hikes.

Reads the CSVs in data/. Runs twice:
day 0 = FRED hike date -> results/event_study_car.csv, figures/fig1_event_car.png;
day 0 = FOMC announcement -> results/event_study_car_fomc.csv, figures/fig1_event_car_fomc.png.
t-test of CAR(-5..+5) against 0 for both runs -> results/event_study_ttest.csv.

Run from the repo root:  .venv\\Scripts\\python -I src/event_study.py
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
PRE, POST = 5, 5   # event window: trading days -5 .. +5
EST_LEN = 250      # estimation window: trading days just before day -5


def load_market():
    """Daily market return in percent (Mkt-RF + RF), trading days only."""
    ff = pd.read_csv(DATA / "french_FF3_daily.csv", parse_dates=["date"], index_col="date")
    return ff["Mkt-RF"] + ff["RF"]


def load_target():
    """Fed target rate, one row per calendar day: DFEDTAR to 2008-12-15, DFEDTARU after."""
    old = pd.read_csv(DATA / "fred_DFEDTAR.csv", parse_dates=["date"], index_col="date")["DFEDTAR"]
    new = pd.read_csv(DATA / "fred_DFEDTARU.csv", parse_dates=["date"], index_col="date")["DFEDTARU"]
    return pd.concat([old, new]).sort_index()


def find_hikes(target):
    """Days when the target rate is higher than the day before."""
    return target.index[target.diff() > 0]


def load_announcements():
    """FOMC announcement date for each FRED hike date (FRED dates some hikes a day later)."""
    return pd.read_csv(DATA / "fomc_hike_announcements.csv", parse_dates=["fred_date", "announcement_date"])


def car_matrix(ret, hikes):
    """One row per hike: cumulative abnormal return for days -5..+5 (percent)."""
    dates = ret.index
    rows = []
    for hike in hikes:
        i = dates.searchsorted(hike)  # day 0: hike date, or next trading day
        assert i + POST < len(dates), f"event window past end of data for {hike.date()}"
        # first 6 hikes (1994) have fewer than 250 days: use the mean of the days available
        est = ret.iloc[max(0, i - PRE - EST_LEN): i - PRE]
        ar = ret.iloc[i - PRE: i + POST + 1].to_numpy() - est.mean()
        rows.append(ar.cumsum())
    return np.array(rows)


def summarize(car):
    n = len(car)
    mean = car.mean(axis=0)
    se = car.std(axis=0, ddof=1) / np.sqrt(n)
    return pd.DataFrame({
        "day": np.arange(-PRE, POST + 1),
        "mean_car": mean,
        "lower": mean - 1.96 * se,
        "upper": mean + 1.96 * se,
        "n_hikes": n,
    })


def plot(table, path, label):
    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.fill_between(table["day"], table["lower"], table["upper"], color="tab:blue", alpha=0.2,
                    label="95% confidence band")
    ax.plot(table["day"], table["mean_car"], color="tab:blue", marker="o", label="Average CAR")
    ax.axhline(0, color="grey", lw=0.8)
    ax.axvline(0, color="grey", lw=0.8, ls="--")
    ax.set_xticks(table["day"])
    ax.set_xlabel(f"Trading days relative to {label} (day 0)")
    ax.set_ylabel("Cumulative abnormal return (%)")
    ax.set_title(f"US market around Fed rate hikes (n = {table['n_hikes'].iloc[0]})")
    ax.legend(loc="best", frameon=False)
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    fig.savefig(path.with_suffix(".pdf"), metadata={"CreationDate": None})  # no timestamp: same file each run
    plt.close(fig)


def run(ret, day0, suffix, label):
    car = car_matrix(ret, day0)
    table = summarize(car)
    table.to_csv(ROOT / "results" / f"event_study_car{suffix}.csv", index=False, float_format="%.4f")
    plot(table, ROOT / "figures" / f"fig1_event_car{suffix}.png", label)

    print(f"\n=== Day 0 = {label} ===")
    print(table.to_string(index=False, float_format="%.3f"))
    t, p = stats.ttest_1samp(car[:, -1], 0)
    print(f"CAR(-5..+5): mean {car[:, -1].mean():.3f}%, t = {t:.2f}, p = {p:.3f}, n = {len(car)}")
    return {"day0": label, "mean_car": car[:, -1].mean(), "t": t, "p": p, "n_hikes": len(car)}


def main():
    ret = load_market()
    hikes = find_hikes(load_target())
    assert len(hikes) == 52, len(hikes)
    assert str(hikes[0].date()) == "1994-02-04" and str(hikes[-1].date()) == "2026-09-17"
    ann = load_announcements()
    assert (ann["fred_date"] == hikes).all(), "announcement file out of step with FRED hikes"

    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "figures").mkdir(exist_ok=True)
    tests = [
        run(ret, hikes, "", "Fed rate hike, FRED date"),
        run(ret, pd.DatetimeIndex(ann["announcement_date"]), "_fomc", "FOMC hike announcement"),
    ]
    pd.DataFrame(tests).to_csv(ROOT / "results" / "event_study_ttest.csv", index=False, float_format="%.4f")


if __name__ == "__main__":
    main()
