"""Could the detectors run on a small computer?

    python -m src.edge

Measures the size of the forest and the time to score one full day. Uses day 8,
a validation day, and opens no labels of the test days.
"""
import platform
import statistics
import tempfile
import time
from pathlib import Path

import joblib
import pandas as pd

from src import config
from src.models import iforest, rule

DAY = 8
REPEATS = 5


def seconds(work) -> float:
    """The middle one of 5 runs, so one slow run does not matter."""
    times = []
    for _ in range(REPEATS):
        start = time.perf_counter()
        work()
        times.append(time.perf_counter() - start)
    return statistics.median(times)


def size_mb(thing) -> float:
    """Size on disk."""
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "model.joblib"
        joblib.dump(thing, path)
        return path.stat().st_size / 1e6


def main() -> None:
    needed = [config.LABELS_FILE, *(config.features_file(day) for day in [*config.TRAIN_DAYS, DAY])]
    missing = [path.name for path in needed if not path.exists()]
    if missing:
        raise SystemExit(f"Missing in data/processed: {missing}")

    rows = iforest.training_rows(pd.read_parquet(config.LABELS_FILE))
    columns = iforest.VERSIONS["iforest"]
    start = time.perf_counter()
    forests = iforest.train(rows, columns)
    training = time.perf_counter() - start
    day = pd.read_parquet(config.features_file(DAY))

    lines = [
        ("Computer", f"{platform.system()} {platform.machine()}, Python {platform.python_version()}"),
        ("Forest: inputs", len(columns)),
        ("Forest: trees", iforest.TREES),
        ("Forest: file size", f"{size_mb(forests[0]):.1f} MB"),
        ("Forest: training time", f"{training / len(forests):.1f} s for {len(rows):,} rows"),
        ("User-hours in one day", f"{len(day):,}"),
        ("Rule: time to score the day", f"{seconds(lambda: rule.score(day)) * 1000:.1f} ms"),
        ("Forest: time to score the day", f"{seconds(lambda: iforest.score(forests[:1], day, columns)):.2f} s"),
        ("All 3 forests: time to score the day", f"{seconds(lambda: iforest.score(forests, day, columns)):.2f} s"),
    ]
    print()
    for name, value in lines:
        print(f"{name:38s} {value}")

    config.ensure_dirs()
    path = config.RESULTS / "edge.md"
    path.write_text("| Measured | Value |\n|---|---|\n" + "".join(f"| {n} | {v} |\n" for n, v in lines), encoding="utf-8")
    print(f"\nSaved to {path}")


if __name__ == "__main__":
    main()
