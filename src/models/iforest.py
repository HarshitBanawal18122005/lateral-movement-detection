"""Detector 2: Isolation Forest.

    python -m src.models.iforest

The forest splits the rows again and again at random values. A strange row is
cut off from the others after a few splits, a normal row needs many. Fewer
splits = more suspicious.

It learns from the training days only, with the attack rows removed.
Every forest is random, so we train 3 of them (SEEDS in config.py), and
evaluate.py averages their results.

We also train a second version without `n_users_on_src`. All red-team logins
come from only four computers, so that column could make the results look
better than they would be in real life.
"""
import pandas as pd
from sklearn.ensemble import IsolationForest

from src import config

KEYS = ["user", "day", "hour"]      # never used as input: a model could memorise the users
TREES = 200
VERSIONS = {"iforest": [], "iforest_no_src": ["n_users_on_src"]}     # name -> columns left out


def training_rows(labels: pd.DataFrame) -> pd.DataFrame:
    """All rows of the training days, without the attacks."""
    rows = pd.concat([pd.read_parquet(config.features_file(day)) for day in config.TRAIN_DAYS])
    is_attack = rows[KEYS].merge(labels, on=KEYS, how="left")["label"].notna().to_numpy()
    print(f"Training on {(~is_attack).sum():,} rows ({is_attack.sum()} attack rows removed)", flush=True)
    return rows[~is_attack]


def train(rows: pd.DataFrame, columns: list) -> list:
    """One forest per seed."""
    values = rows[columns].to_numpy("float32")
    return [IsolationForest(n_estimators=TREES, random_state=seed, n_jobs=-1).fit(values)
            for seed in config.SEEDS]


def score(forests: list, features: pd.DataFrame, columns: list) -> pd.DataFrame:
    """One score per forest (score_0, score_1, ...), and `score` = their average."""
    values = features[columns].to_numpy("float32")
    runs = pd.DataFrame({f"score_{seed}": -forest.score_samples(values)     # minus: higher = more suspicious
                         for seed, forest in zip(config.SEEDS, forests)}, index=features.index)
    return features[KEYS].assign(score=runs.mean(axis=1)).join(runs)


def main() -> None:
    days = config.VAL_DAYS + config.TEST_DAYS
    missing = [day for day in config.TRAIN_DAYS + days if not config.features_file(day).exists()]
    if missing:
        raise SystemExit(f"No feature files for days {missing}. First run:  python -m src.features")
    if not config.LABELS_FILE.exists():
        raise SystemExit("No label file. First run:  python -m src.labels")

    config.ensure_dirs()
    rows = training_rows(pd.read_parquet(config.LABELS_FILE))
    for name, left_out in VERSIONS.items():
        columns = [column for column in rows if column not in KEYS + left_out]
        forests = train(rows, columns)
        # one day at a time, to save memory
        scores = pd.concat([score(forests, pd.read_parquet(config.features_file(day)), columns)
                            for day in days], ignore_index=True)
        scores.to_parquet(config.scores_file(name), index=False)
        print(f"{name}: {len(columns)} columns, saved {len(scores):,} scores", flush=True)


if __name__ == "__main__":
    main()
