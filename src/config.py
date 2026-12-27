"""Shared settings for CO2: Spot the Lateral-Movement Login.

Every script imports paths and settings from here.
Never hardcode a path anywhere else, so the same code runs on Windows and macOS.
"""
from pathlib import Path

# ---------- Paths ----------
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
PROCESSED = DATA / "processed"
RESULTS = ROOT / "results"
FIGURES = RESULTS / "figures"

AUTH_FILE = RAW / "auth.txt.gz"
REDTEAM_FILE = RAW / "redteam.txt.gz"
LABELS_FILE = PROCESSED / "labels.parquet"


def events_file(day: int) -> Path:
    """Cleaned logins for one day (written by load.py)."""
    return PROCESSED / f"events_day{day:02d}.parquet"


def features_file(day: int) -> Path:
    """Processed feature file for one day."""
    return PROCESSED / f"features_day{day:02d}.parquet"


def scores_file(model: str) -> Path:
    """Score file written by a model, e.g. scores_file('iforest')."""
    return RESULTS / f"scores_{model}.parquet"


# ---------- Time ----------
SECONDS_PER_HOUR = 3_600
SECONDS_PER_DAY = 86_400

# ---------- Dataset columns ----------
AUTH_COLUMNS = [
    "time", "src_user", "dst_user", "src_computer", "dst_computer",
    "auth_type", "logon_type", "auth_orientation", "outcome",
]
REDTEAM_COLUMNS = ["time", "user", "src_computer", "dst_computer"]

# ---------- Loading ----------
BLOCK_BYTES = 64 * 1024 * 1024  # text read at a time (safe for 8 GB RAM)

# ---------- Features ----------
HISTORY_DAYS = [7, 14]          # long windows that catch slow attackers

# ---------- Slow-attacker experiment ----------
SLOWDOWN = [1, 5, 20]           # 1 = original speed, 20 = 20x slower

# ---------- Splits (days count from 0; attacks happen on days 1 to 29) ----------
TRAIN_DAYS = list(range(0, 8))      # attack rows are removed before training
VAL_DAYS = list(range(8, 12))       # used to choose settings
TEST_DAYS = list(range(12, 30))     # used once, at the very end

# ---------- Evaluation ----------
ALERT_BUDGETS = [10, 25, 50, 100]   # alerts reviewed per day
MAIN_BUDGET = 50
SEEDS = [0, 1, 2]


def ensure_dirs() -> None:
    """Create output folders if they do not exist."""
    for folder in (RAW, PROCESSED, RESULTS, FIGURES):
        folder.mkdir(parents=True, exist_ok=True)
