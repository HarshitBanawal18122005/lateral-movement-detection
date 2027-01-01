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


def features_file(day: int, wait: int | None = None) -> Path:
    """Feature file for one day. `wait` picks a slow-attacker version."""
    folder = PROCESSED if wait is None else slow_folder(wait)
    return folder / f"features_day{day:02d}.parquet"


def slow_folder(wait: int) -> Path:
    """Files for an attacker who waits `wait` hours between two computers."""
    return PROCESSED / f"slow_{wait:03d}h"


def scores_file(model: str) -> Path:
    """Score file written by a model, e.g. scores_file('iforest')."""
    return RESULTS / f"scores_{model}.parquet"


SOURCE_ALERTS_FILE = RESULTS / "alerts_source.csv"     # written by src/models/source.py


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
BLOCK_BYTES = 8 * 1024 * 1024   # text read at a time; about 40 pieces wait in memory, so keep it small

# ---------- Features ----------
WARMUP_DAYS = 4                 # days 0-3 only teach us which computers each user normally uses
HISTORY_DAYS = [7, 14]          # long windows that catch slow attackers
RARE_USERS = 10                 # a computer is "rare" if fewer people than this used it before
LOGON_TYPES = ["Network", "Interactive", "RemoteInteractive", "Batch", "Service", "Unlock", "NewCredentials"]
AUTH_TYPES = ["Kerberos", "NTLM", "Negotiate"]

# ---------- Splits (days count from 0; attacks happen on days 1 to 29) ----------
TRAIN_DAYS = list(range(WARMUP_DAYS, 8))    # attack rows are removed before training
VAL_DAYS = list(range(8, 12))               # used to choose settings
TEST_DAYS = list(range(12, 30))             # used once, at the very end

# ---------- Slow-attacker experiment ----------
WAIT_HOURS = [0, 1, 6, 24, 72, 168]         # pause between two computers; 0 = original speed

# ---------- Evaluation ----------
ALERT_BUDGETS = [10, 25, 50, 100]   # alerts reviewed per day
MAIN_BUDGET = 50
SEEDS = [0, 1, 2]


# ---------- Source detector (built after the final test, chosen on days 4 to 11) ----------
SOURCE_LIMIT = 4                # new and rare computers above the usual number (10 in the first version)
SOURCE_LOGIN_TYPE = "NTLM"      # only these logins count; the first version counted all of them
SOURCE_MEMORY_DAYS = 7


# ---------- Machines (HAI 21.03 dataset: boiler, turbine, water) ----------
MACHINE_DATA = RAW / "hai"
MACHINE_TRAIN = ["train1"]              # normal days: learn how the readings belong together
MACHINE_LIMITS = ["train2"]             # other normal days: how large a normal error can be
MACHINE_VAL = ["test1", "test2"]        # used to choose the settings
MACHINE_TEST = ["test3", "test4", "test5"]      # used once
MACHINE_FACTOR = 2                      # alert if an error is more than twice the largest normal one


def ensure_dirs() -> None:
    """Create output folders if they do not exist."""
    for folder in (RAW, PROCESSED, RESULTS, FIGURES):
        folder.mkdir(parents=True, exist_ok=True)
