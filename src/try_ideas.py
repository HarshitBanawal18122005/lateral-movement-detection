"""Try many detector ideas on the validation days and compare them.

    python -m src.try_ideas

Needs the feature files of days 4 to 11. The test days are never opened here,
so they stay unseen until the final run.

Every idea is measured exactly like the real detectors (see evaluate.py).
Almost all validation attacks are on day 8, so a small difference between two
ideas can be luck. Pick a simple idea that is clearly better, not the top row
at any price.

Chosen: "rare, successful" for the rule and "new + NTLM, successful" for the
forest. Asking for NTLM in the rule as well adds only about 2 more attacks, and
the rule would then never see an attacker who does not use NTLM.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from src import config
from src.evaluate import KEYS, evaluate
from src.models.iforest import NEW, TREES, training_rows

# ---------- Rules: one formula per idea ----------
RULES = {
    "new computers (old rule)": lambda f: f["n_new_dst"],
    "new and rare": lambda f: f["n_new_rare_dst"],
    "new, from a new source": lambda f: f["n_new_src_to_new_dst"],
    "rare + from a new source": lambda f: f["n_new_rare_dst"] + f["n_new_src_to_new_dst"],
    "rare, equal scores by new source": lambda f: f["n_new_rare_dst"] + 0.01 * f["n_new_src_to_new_dst"].clip(upper=99),
    "rare, equal scores by new pairs": lambda f: f["n_new_rare_dst"] + 0.01 * f["n_new_pairs"].clip(upper=99),
    "rare, only from a new source": lambda f: f["n_new_rare_dst"] * (f["n_new_src_to_new_dst"] > 0),
    "rare, only with NTLM": lambda f: f["n_new_rare_dst"] * (f["n_auth_ntlm"] > 0),
    "rare / usual new per day": lambda f: f["n_new_rare_dst"] / (1 + f["avg_new_dst_14d"]),
    "(rare + new source) / usual new per day":
        lambda f: (f["n_new_rare_dst"] + f["n_new_src_to_new_dst"]) / (1 + f["avg_new_dst_14d"]),
    "rare share of this hour": lambda f: f["n_new_rare_dst"] / f["n_dst"],
    "rare, successful": lambda f: f["n_new_rare_dst"] * (1 - f["fail_ratio"]),
    "rare, successful, only with NTLM": lambda f: f["n_new_rare_dst"] * (1 - f["fail_ratio"]) * (f["n_auth_ntlm"] > 0),
    "rare, successful / usual new per day":
        lambda f: f["n_new_rare_dst"] * (1 - f["fail_ratio"]) / (1 + f["avg_new_dst_14d"]),
}

# ---------- Forests: name -> columns, count only successful logins, log, rows per tree ----------
HISTORY = ["dst_vs_usual", "avg_new_dst_7d", "avg_new_dst_14d", "avg_new_src_7d"]
LOGIN = ["n_failed", "fail_ratio", "n_auth_ntlm"]
FORESTS = {
    "all columns (old forest)": (None, False, False, 256),
    "all columns, log": (None, False, True, 256),
    "all columns, successful": (None, True, True, 256),
    "new": (NEW, False, True, 256),
    "new + history": (NEW + HISTORY, False, True, 256),
    "new + login": (NEW + LOGIN, False, True, 256),
    "new, successful": (NEW, True, True, 256),
    "new, successful, bigger trees": (NEW, True, True, 4096),
    "new + history, successful": (NEW + HISTORY, True, True, 256),
    "new + NTLM, successful": ([*NEW, "n_auth_ntlm"], True, True, 256),
    "new + NTLM + shared source, successful": ([*NEW, "n_auth_ntlm", "n_users_on_src"], True, True, 256),
}


def forest_scores(rows: pd.DataFrame, features: pd.DataFrame, columns, successful: bool,
                  use_log: bool, per_tree: int) -> pd.DataFrame:
    """Train one forest per seed on `rows`, then score `features`."""
    columns = columns or [column for column in rows if column not in KEYS]

    def values(table):
        numbers = table[columns].astype("float32")
        if successful:
            numbers[NEW] = numbers[NEW].mul(1 - table["fail_ratio"], axis=0)
        numbers = numbers.to_numpy("float32")
        return np.log1p(numbers) if use_log else numbers

    scores = {}
    for seed in config.SEEDS:
        forest = IsolationForest(n_estimators=TREES, max_samples=min(per_tree, len(rows)),
                                 random_state=seed, n_jobs=-1).fit(values(rows))
        scores[f"score_{seed}"] = -forest.score_samples(values(features))
    return pd.DataFrame(scores, index=features.index)


def main() -> None:
    days = config.TRAIN_DAYS + config.VAL_DAYS
    missing = [day for day in days if not config.features_file(day).exists()]
    if missing:
        raise SystemExit(f"No feature files for days {missing}. Unzip features.zip into data/processed")
    if not config.LABELS_FILE.exists():
        raise SystemExit("No label file. First run:  python -m src.labels")

    labels = pd.read_parquet(config.LABELS_FILE)
    rows = training_rows(labels)
    features = pd.concat([pd.read_parquet(config.features_file(day)) for day in config.VAL_DAYS], ignore_index=True)
    print(f"Comparing {len(RULES)} rules and {len(FORESTS)} forests on {len(features):,} validation rows", flush=True)

    results = []

    def add(kind, name, scores):
        total, _ = evaluate(features[KEYS].join(scores), labels, config.VAL_DAYS)
        recall = total.set_index("budget")["recall"]
        results.append({"kind": kind, "idea": name} | {f"recall_{b}": recall[b] for b in config.ALERT_BUDGETS}
                       | {"users_caught": total["users_caught"].iloc[2], "pr_auc": total["pr_auc"].iloc[0]})
        print(f"  {kind:7s} {name:42s} {recall[config.MAIN_BUDGET]:.1%} at {config.MAIN_BUDGET} alerts", flush=True)

    for name, formula in RULES.items():
        add("rule", name, formula(features).astype("float64").rename("score"))
    for name, settings in FORESTS.items():
        runs = forest_scores(rows, features, *settings)
        add("forest", name, runs.assign(score=runs.mean(axis=1)))

    table = pd.DataFrame(results).sort_values(f"recall_{config.MAIN_BUDGET}", ascending=False, ignore_index=True)
    config.ensure_dirs()
    table.to_csv(config.RESULTS / "ideas_validation.csv", index=False)
    print(f"\nBest first (users_caught is at {config.MAIN_BUDGET} alerts)\n{table.round(3).to_string()}")
    print(f"\nSaved to {config.RESULTS / 'ideas_validation.csv'}")


if __name__ == "__main__":
    main()
