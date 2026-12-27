"""How slow must an attacker be to avoid detection?

    python -m src.evaluate_slow --final

Scores the slow-attacker versions of the test days (made by slow_attack.py) with
both detectors. For every waiting time it measures:
- how many attacked users get at least one alert
- how many computers the attacker reaches before the first alert

This uses the test days, so run it once, after the detectors are finished.
"""
import argparse
import time

import pandas as pd

from src import config
from src.evaluate import rank_in_day
from src.models import iforest, rule

KEYS = ["user", "day", "hour"]


# ---------- Measuring ----------

def attack_alerts(day: pd.DataFrame, labels: pd.DataFrame, budget: int, seed: int) -> pd.DataFrame:
    """The alerts of one day that are real attack hours."""
    day = day.assign(rank=rank_in_day(day, seed))
    return day[day["rank"] <= budget].merge(labels, on=KEYS)[["user", "hour"]]


def per_user(alerts: pd.DataFrame, attacks: pd.DataFrame) -> pd.DataFrame:
    """One row per attacked user. `attacks` has one row per computer."""
    done = attacks[attacks["day"] <= config.TEST_DAYS[-1]]      # the rest comes after the data ends
    first_alert = alerts.groupby("user")["hour"].min()
    # an alert is only seen when its hour is over, so that whole hour still counts
    before = done[done["hour"] <= done["user"].map(first_alert).fillna(float("inf"))]
    table = pd.DataFrame({
        "planned": attacks.groupby("user").size(),
        "reached": done.groupby("user").size(),
        "before_alert": before.groupby("user").size(),
    })
    table["caught"] = table.index.isin(first_alert.index)
    return table.rename_axis("user").reset_index()


def summary(users: pd.DataFrame) -> pd.DataFrame:
    """Waiting only changes something for users with two or more computers, so they get their own row."""
    groups = {"all": users, "2+ computers": users[users["planned"] >= 2]}
    return pd.DataFrame([{
        "group": name, "users": len(part), "caught": part["caught"].sum(), "caught_share": part["caught"].mean(),
        "before_alert": part["before_alert"].mean(), "reached": part["reached"].mean(),
    } for name, part in groups.items()])


# ---------- Scoring ----------

def detectors() -> dict:
    """Name -> function that gives one day of features the columns score_0, score_1, score_2."""
    rows = iforest.training_rows(pd.read_parquet(config.LABELS_FILE))
    found = {"rule": lambda day: day[KEYS].assign(
        **{f"score_{seed}": rule.score(day) for seed in config.SEEDS})}
    for name, left_out in iforest.VERSIONS.items():
        columns = [column for column in rows if column not in KEYS + left_out]
        forests = iforest.train(rows, columns)
        found[name] = lambda day, forests=forests, columns=columns: iforest.score(forests, day, columns)
    return found


def evaluate(models: dict, hours: int) -> pd.DataFrame:
    """The results for one waiting time, averaged over the 3 runs."""
    folder = config.slow_folder(hours)
    labels, attacks = pd.read_parquet(folder / "labels.parquet"), pd.read_parquet(folder / "attacks.parquet")
    alerts = {(name, seed): [] for name in models for seed in config.SEEDS}
    for day in config.TEST_DAYS:
        features = pd.read_parquet(config.features_file(day, hours))
        for name, score in models.items():
            scores = score(features)
            for seed in config.SEEDS:
                table = scores[KEYS].assign(score=scores[f"score_{seed}"])
                alerts[name, seed].append(attack_alerts(table, labels, config.MAIN_BUDGET, seed))
    runs = [summary(per_user(pd.concat(found), attacks)).assign(model=name)
            for (name, seed), found in alerts.items()]
    result = pd.concat(runs).groupby(["model", "group"], as_index=False, sort=False).mean()
    return result.assign(wait_hours=hours)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="really use the test days")
    if not parser.parse_args().final:
        raise SystemExit("This uses the test days. When both detectors are finished, run:"
                         "\npython -m src.evaluate_slow --final")
    missing = [hours for hours in config.WAIT_HOURS if not (config.slow_folder(hours) / "labels.parquet").exists()]
    if missing:
        raise SystemExit(f"No files for a wait of {missing} hours. First run:  python -m src.slow_attack")
    if not config.LABELS_FILE.exists():
        raise SystemExit("No label file. First run:  python -m src.labels")

    start, models, results = time.time(), detectors(), []
    for hours in config.WAIT_HOURS:
        results.append(evaluate(models, hours))
        print(f"Wait {hours:3d} h done  ({(time.time() - start) / 60:.1f} min)", flush=True)

    columns = ["model", "group", "wait_hours", "users", "caught", "caught_share", "before_alert", "reached"]
    table = pd.concat(results)[columns].sort_values(["group", "model", "wait_hours"], ignore_index=True)
    config.ensure_dirs()
    table.to_csv(config.RESULTS / "slow_attack.csv", index=False)
    print(f"\nWith {config.MAIN_BUDGET} alerts a day\n{table.round(2).to_string(index=False)}")
    print(f"\nSaved to {config.RESULTS / 'slow_attack.csv'}")


if __name__ == "__main__":
    main()
