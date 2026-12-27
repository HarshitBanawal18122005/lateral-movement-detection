"""Detector 1: the simple rule.

    python -m src.models.rule

Someone using a stolen password has to reach computers that the real owner has
never used. So the score is the number of computers this user logged in to for
the first time ever in this hour. More new computers = more suspicious.

Nothing is learned here, so there is no training. Isolation Forest has to beat
this rule to be worth using.
"""
import pandas as pd

from src import config

KEYS = ["user", "day", "hour"]


def score(features: pd.DataFrame) -> pd.Series:
    """One number per row, higher = more suspicious."""
    return features["n_new_dst"].astype("float64")


def main() -> None:
    days = config.VAL_DAYS + config.TEST_DAYS
    missing = [day for day in days if not config.features_file(day).exists()]
    if missing:
        raise SystemExit(f"No feature files for days {missing}. First run:  python -m src.features")

    parts = []
    for day in days:
        features = pd.read_parquet(config.features_file(day), columns=[*KEYS, "n_new_dst"])
        parts.append(features[KEYS].assign(score=score(features)))
    scores = pd.concat(parts, ignore_index=True)

    config.ensure_dirs()
    scores.to_parquet(config.scores_file("rule"), index=False)
    share = (scores["score"] > 0).mean()
    print(f"Saved {len(scores):,} scores to {config.scores_file('rule')}")
    print(f"{share:.1%} of the user-hours have at least one new computer")


if __name__ == "__main__":
    main()
