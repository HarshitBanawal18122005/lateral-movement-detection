"""Show the alerts a security team would see on one day.

    python -m src.demo                            day 8, Isolation Forest, top 10
    python -m src.demo --day 9 --model rule --top 20

Each line is one alert: who, when, and why it looks strange. The last column
tells whether it was a real attack. A real team would not have that column.
"""
import argparse

import pandas as pd

from src import config
from src.evaluate import KEYS, MODELS, rank_in_day

REASONS = {     # column -> words for one, words for more
    "n_new_dst": ("new computer", "new computers"),
    "n_new_rare_dst": ("of them rare", "of them rare"),
    "n_new_src": ("new source", "new sources"),
    "n_failed": ("failed login", "failed logins"),
}


def why(row: pd.Series) -> str:
    """The unusual counts of one user-hour, in words."""
    parts = [f"{int(row[column])} {one if row[column] == 1 else more}"
             for column, (one, more) in REASONS.items() if row[column] > 0]
    return ", ".join(parts) or f"{int(row['n_events'])} logins to {int(row['n_dst'])} computers"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--day", type=int, default=8)
    parser.add_argument("--model", choices=MODELS, default="iforest")
    parser.add_argument("--top", type=int, default=10, help="number of alerts to show")
    parser.add_argument("--final", action="store_true", help="allow the test days")
    args = parser.parse_args()

    allowed = config.VAL_DAYS + (config.TEST_DAYS if args.final else [])
    if args.day not in allowed:
        hint = "" if args.final else ". Test days need --final, only after the final run"
        raise SystemExit(f"Choose a day from {allowed[0]} to {allowed[-1]}{hint}")
    for path in (config.LABELS_FILE, config.features_file(args.day), config.scores_file(args.model)):
        if not path.exists():
            raise SystemExit(f"Missing file: {path}")

    labels = pd.read_parquet(config.LABELS_FILE)
    scores = pd.read_parquet(config.scores_file(args.model), filters=[("day", "==", args.day)])
    table = scores.merge(pd.read_parquet(config.features_file(args.day)), on=KEYS).merge(labels, on=KEYS, how="left")
    table["rank"] = rank_in_day(table, config.SEEDS[0])
    alerts = table[table["rank"] <= config.MAIN_BUDGET].sort_values("rank")

    print(f"\nDay {args.day}, {args.model}: top {args.top} of {len(table):,} user-hours\n")
    print(f"{'#':>3}  {'User':16} {'Hour':5} {'Real attack':12} Why")
    for _, row in alerts.head(args.top).iterrows():
        attack = "YES" if row["label"] == 1 else "-"
        print(f"{int(row['rank']):>3}  {row['user']:16} {int(row['hour']) % 24:<5} {attack:12} {why(row)}")

    caught = int(alerts["label"].notna().sum())
    total = int((labels["day"] == args.day).sum())
    print(f"\nAll {len(alerts)} alerts of the day contain {caught} real attacks. There were {total} that day.")


if __name__ == "__main__":
    main()
