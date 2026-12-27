"""Measure how well each detector finds the attacks.

    python -m src.evaluate --fake     try it on made-up scores (nothing is saved)
    python -m src.evaluate            validation days: use while choosing settings
    python -m src.evaluate --final    test days: run once, at the very end

One alert is one user-hour. Each day we look only at the K highest scores
(K = the alert budget) and count how many of them are real attacks.
"""
import argparse

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score

from src import config

KEYS = ["user", "day", "hour"]
MODELS = ["rule", "iforest", "iforest_no_src"]


def join_labels(scores: pd.DataFrame, labels: pd.DataFrame, days: list) -> pd.DataFrame:
    """Every scored user-hour, with label 1 for an attack and 0 for normal."""
    scores = scores[scores["day"].isin(days)]
    labels = labels[labels["day"].isin(days)]
    table = scores.merge(labels, on=KEYS, how="outer", validate="one_to_one")
    table["label"] = table["label"].fillna(0).astype(int)

    # an attack without a score can never be an alert, so it counts as missed
    scored = int(table.loc[table["label"] == 1, "score"].notna().sum())
    if scored == 0:
        raise SystemExit("No attack has a score. Do day and hour follow docs/schema.md?")
    if scored < len(labels):
        print(f"Note: {len(labels) - scored} of {len(labels)} attacks have no score and count as missed")
    return table


def rank_in_day(table: pd.DataFrame, seed: int) -> pd.Series:
    """Place of each row within its day, 1 = most suspicious. Equal scores: random order."""
    shuffled = table.sample(frac=1, random_state=seed)
    return shuffled.groupby("day")["score"].rank(method="first", ascending=False)


def measure(table: pd.DataFrame, budget: int) -> dict:
    """All numbers for one alert budget. `table` needs the column `rank`."""
    attacks = table[table["label"] == 1]
    alerts = table[table["rank"] <= budget]
    caught = alerts[alerts["label"] == 1]

    # hours from a user's first attack to the first attack we caught
    first_attack = attacks.groupby("user")["hour"].min()
    first_caught = caught.groupby("user")["hour"].min()
    delay = (first_caught - first_attack).dropna()

    # with more attacks than alerts on one day, even a perfect detector misses some
    possible = attacks.groupby("day").size().clip(upper=budget).sum()
    return {
        "budget": budget,
        "recall": len(caught) / len(attacks),
        "max_recall": possible / len(attacks),
        "precision": len(caught) / len(alerts),
        "false_per_day": (len(alerts) - len(caught)) / table["day"].nunique(),
        "users_caught": len(delay),
        "users_attacked": len(first_attack),
        "delay_hours": delay.median(),
    }


def evaluate(scores: pd.DataFrame, labels: pd.DataFrame, days: list) -> tuple[pd.DataFrame, pd.DataFrame]:
    """One row per alert budget, and one row per attack day (main budget)."""
    table = join_labels(scores, labels, days)
    totals, daily = [], []
    # average of 3 runs: another order for equal scores, and another forest if there is one per seed
    for seed in config.SEEDS:
        if f"score_{seed}" in table:
            table["score"] = table[f"score_{seed}"]
        table["rank"] = rank_in_day(table, seed)
        pr_auc = average_precision_score(table["label"], table["score"].fillna(table["score"].min() - 1))
        totals += [measure(table, budget) | {"pr_auc": pr_auc} for budget in config.ALERT_BUDGETS]
        attacks = table[table["label"] == 1]
        caught = attacks["rank"] <= config.MAIN_BUDGET
        daily.append(caught.groupby(attacks["day"]).agg(attacks="size", caught="sum"))

    total = pd.DataFrame(totals).groupby("budget", as_index=False).mean()
    by_day = pd.concat(daily).groupby("day").mean().reset_index()
    return total, by_day


def fake_scores(labels: pd.DataFrame, days: list) -> dict:
    """Made-up scores for 300 made-up users: one useful detector and one that only guesses."""
    rng = np.random.default_rng(0)
    normal = pd.DataFrame([(f"FAKE{n}@DOM1", day, day * 24 + hour)
                           for day in days for n in range(300) for hour in range(8, 18)], columns=KEYS)
    rows = pd.concat([normal, labels[labels["day"].isin(days)]], ignore_index=True)
    is_attack = rows.pop("label").fillna(0)
    noise = rng.normal(size=len(rows))
    return {"fake_good": rows.assign(score=noise + 3 * is_attack),
            "fake_guess": rows.assign(score=rng.normal(size=len(rows)))}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fake", action="store_true", help="use made-up scores")
    parser.add_argument("--final", action="store_true", help="use the test days")
    args = parser.parse_args()

    if not config.LABELS_FILE.exists():
        raise SystemExit("No label file. First run:  python -m src.labels")
    labels = pd.read_parquet(config.LABELS_FILE)
    name, days = ("test", config.TEST_DAYS) if args.final else ("validation", config.VAL_DAYS)

    if args.fake:
        scores = fake_scores(labels, days)
    else:
        scores = {model: pd.read_parquet(config.scores_file(model))
                  for model in MODELS if config.scores_file(model).exists()}
    if not scores:
        raise SystemExit("No score files yet. Try:  python -m src.evaluate --fake")

    totals, by_days = [], []
    for model, table in scores.items():
        total, by_day = evaluate(table, labels, days)
        totals.append(total.assign(model=model).set_index("model"))
        by_days.append(by_day.assign(model=model).set_index("model"))
    total, by_day = pd.concat(totals), pd.concat(by_days)

    print(f"\nResults on the {name} days\n{total.round(3).to_string()}")
    print(f"\nAttacks caught per day with {config.MAIN_BUDGET} alerts\n{by_day.round(1).to_string()}")
    if not args.fake:
        config.ensure_dirs()
        total.to_csv(config.RESULTS / f"metrics_{name}.csv")
        by_day.to_csv(config.RESULTS / f"metrics_{name}_by_day.csv")
        print(f"\nSaved to {config.RESULTS}")


if __name__ == "__main__":
    main()
