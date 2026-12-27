"""Make the label file: one row per user-hour with at least one attack login.

    python -m src.labels

Format: docs/schema.md, section 3. Days and hours count from 0, from the start
of the data, so the file joins to the feature files on user, day and hour.
"""
from src import config
from src.load import read_redteam


def main() -> None:
    config.ensure_dirs()
    red = read_redteam().to_pandas()

    red["day"] = red["time"] // config.SECONDS_PER_DAY      # first day is 0
    red["hour"] = red["time"] // config.SECONDS_PER_HOUR    # hours since the start, not 0 to 23

    labels = red[["user", "day", "hour"]].drop_duplicates()     # each user-hour only once
    labels = labels.sort_values(["hour", "user"], ignore_index=True).assign(label=1)
    labels.to_parquet(config.LABELS_FILE, index=False)

    print(f"Saved {len(labels)} attacked user-hours to {config.LABELS_FILE}")
    print(f"{labels['user'].nunique()} users, days {labels['day'].min()} to {labels['day'].max()}")
    for name, days in [("Warm-up", range(config.WARMUP_DAYS)), ("Training", config.TRAIN_DAYS),
                       ("Validation", config.VAL_DAYS), ("Test", config.TEST_DAYS)]:
        part = labels[labels["day"].isin(days)]
        print(f"{name:10s} {len(part):3d} user-hours, {part['user'].nunique():2d} users")


if __name__ == "__main__":
    main()
