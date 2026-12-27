"""Detector 2: Isolation Forest.

    python -m src.models.iforest

The forest splits the rows again and again at random values. A strange row is
cut off from the others after a few splits, a normal row needs many. Fewer
splits = more suspicious.

It gets only the counts that can show a stolen account: new computers and NTLM
logins (NTLM accepts a stolen password hash). With all columns it caught less
than half as many attacks on the validation days, see try_ideas.py. As in the
rule, new computers count only as far as the logins were successful.

It learns from the training days only, with the attack rows removed.
Every forest is random, so we train 3 of them (SEEDS in config.py), and
evaluate.py averages their results.

A second version also gets `n_users_on_src`. All red-team logins come from only
four computers, so that column could make the results look better than they
would be in real life. The main version does not use it.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from src import config

KEYS = ["user", "day", "hour"]      # never used as input: a model could memorise the users
TREES = 200
NEW = ["n_new_dst", "n_new_rare_dst", "n_new_src", "n_new_pairs", "n_new_src_to_new_dst"]
VERSIONS = {        # name -> columns the forest gets
    "iforest": [*NEW, "n_auth_ntlm"],
    "iforest_src": [*NEW, "n_auth_ntlm", "n_users_on_src"],
}


def training_rows(labels: pd.DataFrame) -> pd.DataFrame:
    """All rows of the training days, without the attacks."""
    rows = pd.concat([pd.read_parquet(config.features_file(day)) for day in config.TRAIN_DAYS])
    is_attack = rows[KEYS].merge(labels, on=KEYS, how="left")["label"].notna().to_numpy()
    print(f"Training on {(~is_attack).sum():,} rows ({is_attack.sum()} attack rows removed)", flush=True)
    return rows[~is_attack]


def to_input(table: pd.DataFrame, columns: list) -> np.ndarray:
    """The numbers the forest sees. The log keeps a few huge counts from hiding the rest."""
    values = table[columns].astype("float32")
    new = [column for column in columns if column in NEW]
    values[new] = values[new].mul(1 - table["fail_ratio"], axis=0)      # a failed login gives no access
    return np.log1p(values.to_numpy("float32"))


def train(rows: pd.DataFrame, columns: list) -> list:
    """One forest per seed."""
    if list(columns) not in VERSIONS.values():
        raise SystemExit("Wrong columns for the forest. Use a list from iforest.VERSIONS as it is.")
    values = to_input(rows, columns)
    return [IsolationForest(n_estimators=TREES, random_state=seed, n_jobs=-1).fit(values)
            for seed in config.SEEDS]


def score(forests: list, features: pd.DataFrame, columns: list) -> pd.DataFrame:
    """One score per forest (score_0, score_1, ...), and `score` = their average."""
    values = to_input(features, columns)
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
    for name, columns in VERSIONS.items():
        forests = train(rows, columns)
        # one day at a time, to save memory
        scores = pd.concat([score(forests, pd.read_parquet(config.features_file(day)), columns)
                            for day in days], ignore_index=True)
        scores.to_parquet(config.scores_file(name), index=False)
        print(f"{name}: {len(columns)} columns, saved {len(scores):,} scores", flush=True)


if __name__ == "__main__":
    main()
