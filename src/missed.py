"""Why were attacks missed? Count how many of them reached a computer that was new.

    python -m src.missed

Both detectors look for new computers. An attack that only goes to computers the
account has used before gives them nothing to see. This script explains the final
results and changes nothing in the detectors. It writes results/missed_attacks.csv.
"""
import pandas as pd

from src import config

KEYS = ["user", "day", "hour"]


def count_day(day: int, labels: pd.DataFrame) -> dict:
    """The attacked user-hours of one day, and how many reached a new computer."""
    attacks = labels[labels["day"] == day]
    features = pd.read_parquet(config.features_file(day), columns=KEYS + ["n_new_dst", "n_new_rare_dst"])
    found = attacks.merge(features, on=KEYS, how="left")
    return {
        "day": day,
        "user_hours": len(features),
        "attacks": len(attacks),
        "reached_new": int((found["n_new_dst"] > 0).sum()),
        "reached_new_and_rare": int((found["n_new_rare_dst"] > 0).sum()),
    }


def main() -> None:
    labels = pd.read_parquet(config.LABELS_FILE)
    table = pd.DataFrame([count_day(day, labels) for day in config.VAL_DAYS + config.TEST_DAYS])
    config.ensure_dirs()
    path = config.RESULTS / "missed_attacks.csv"
    table.to_csv(path, index=False)

    print("Attacked user-hours that reached a computer the account had never used\n")
    periods = [("Validation, days 8 to 11", 8, 11), ("Test, days 12 and 13", 12, 13), ("Test, days 14 to 29", 14, 29)]
    for name, first, last in periods:
        part = table[table["day"].between(first, last)].sum()
        print(f"{name:25} {part['reached_new']:3} of {part['attacks']:3} new ({part['reached_new'] / part['attacks']:.0%}), "
              f"{part['reached_new_and_rare']:3} new and rare ({part['reached_new_and_rare'] / part['attacks']:.0%})")
    print(f"\nSaved {path}")


if __name__ == "__main__":
    main()
