"""Step 2: turn the logins into one row of numbers per user per hour.

    python -m src.features

For each hour in which a user was active, we count what they did: how many
computers they used, how many of those were new for them, and so on.
docs/schema.md explains every column.

"New" means this user has never used that computer before. The first days
(WARMUP_DAYS) only teach us which computers each user normally uses.
"""
import time

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

from src import config

MANY = 1_000_000        # more than the number of computers; joins two numbers into one
LONG_AGO = -1_000_000   # "first used" hour for everything seen in the warm-up days
ROW = ["user", "hour"]  # one row of the result = one user in one hour


class Past:
    """Everything we remember from earlier days."""

    def __init__(self):
        self.users, self.computers = {}, {}             # name -> number
        # user + computer -> hour of first use
        self.first_dst = pd.Series(dtype="int64")
        self.first_src = pd.Series(dtype="int64")
        self.first_pair = pd.Series(dtype="int64")
        # new computers per user and hour, for the 7-day and 14-day windows
        self.new_log = pd.DataFrame(columns=[*ROW, "n_new_dst", "n_new_src"], dtype="int64")
        # per user: total of n_dst, and number of active hours
        self.usual = pd.DataFrame(columns=["n_dst", "hours"], dtype="float64")


# ---------- Reading ----------

def to_numbers(names: pd.Series, known: dict) -> np.ndarray:
    """Replace names by numbers that stay the same on every day."""
    numbers = [known.setdefault(name, len(known)) for name in names.cat.categories]
    return np.array(numbers, dtype="int64")[names.cat.codes]


def to_types(names: pd.Series, types: list) -> pd.Categorical:
    """Keep the listed types. "?" becomes 'unknown', everything else 'other'."""
    def short(name):
        if name == "?":
            return "unknown"
        if name.startswith("MICROSOFT"):    # Windows' long name for NTLM, often cut off
            return "NTLM"
        return name if name in types else "other"

    kept = pd.Index([*types, "unknown", "other"])
    codes = kept.get_indexer([short(name) for name in names.cat.categories])
    return pd.Categorical.from_codes(codes[names.cat.codes], categories=kept)


def to_events(names: pd.DataFrame, past: Past) -> pd.DataFrame:
    """Logins with names -> logins with numbers (much smaller and faster)."""
    events = pd.DataFrame({
        "user": to_numbers(names["user"], past.users),
        "hour": names["time"].to_numpy() // config.SECONDS_PER_HOUR,
        "src": to_numbers(names["src_computer"], past.computers),
        "dst": to_numbers(names["dst_computer"], past.computers),
        "failed": (names["outcome"] != "Success").to_numpy(),
        "logon_type": to_types(names["logon_type"], config.LOGON_TYPES),
        "auth_type": to_types(names["auth_type"], config.AUTH_TYPES),
    })
    events["user_dst"] = events["user"] * MANY + events["dst"]
    events["user_src"] = events["user"] * MANY + events["src"]
    events["user_pair"] = events["user_src"] * MANY + events["dst"]
    return events


def same_person(users: pd.Series) -> pd.Categorical:
    """Failed Kerberos requests leave out the domain, so "U415@?" is counted as "U415@DOM1"."""
    names = users.cat.categories.str.replace("@?", "@DOM1", regex=False)
    codes, kept = pd.factorize(names)
    return pd.Categorical.from_codes(codes[users.cat.codes], categories=kept)


def read_day(day: int, past: Past) -> pd.DataFrame:
    columns = ["time", "user", "src_computer", "dst_computer", "logon_type", "auth_type", "outcome"]
    table = pq.read_table(config.events_file(day), columns=columns, read_dictionary=columns[1:])
    names = table.unify_dictionaries().to_pandas()
    return to_events(names.assign(user=same_person(names["user"])), past)


# ---------- Building ----------

def first_uses(events: pd.DataFrame, key: str, known: pd.Series) -> pd.DataFrame:
    """The first login for every `key` that is not known yet (events are sorted by hour)."""
    first = events.drop_duplicates(key)
    return first[~first[key].isin(known.index)]


def recent_average(log: pd.DataFrame, column: str, rows: pd.DataFrame, days: int) -> np.ndarray:
    """New computers per day, averaged over the last `days` days."""
    # `log` is sorted by user and hour, so a running total lets us add up any
    # window as: total at the end - total at the start
    place = (log["user"] * MANY + log["hour"]).to_numpy()
    total = np.append(0, log[column].cumsum())
    user, hour = rows["user"].to_numpy(), rows["hour"].to_numpy()
    end = np.searchsorted(place, user * MANY + hour, side="right")
    start = np.searchsorted(place, user * MANY + np.maximum(hour - 24 * days, -1), side="right")
    # early on, fewer than `days` days have passed since the warm-up
    passed = (hour + 1 - 24 * config.WARMUP_DAYS) / 24
    return (total[end] - total[start]) / np.clip(passed, 1, days)


def count_types(events: pd.DataFrame, column: str, prefix: str) -> pd.DataFrame:
    """One column per type, with the number of logins of that type."""
    counts = events.groupby([*ROW, column], observed=True).size().unstack(fill_value=0)
    counts.columns = counts.columns.astype(str)
    counts = counts.reindex(columns=events[column].cat.categories, fill_value=0)
    return counts.rename(columns=lambda name: prefix + name.lower())


def build_day(events: pd.DataFrame, past: Past, warmup: bool = False) -> pd.DataFrame | None:
    """Features for one day. Also updates `past`. Returns nothing in the warm-up."""
    # Which computers are new for the user?
    new_dst = first_uses(events, "user_dst", past.first_dst)
    new_src = first_uses(events, "user_src", past.first_src)
    new_pair = first_uses(events, "user_pair", past.first_pair)
    users_before = pd.Series(past.first_dst.index % MANY).value_counts()    # per computer

    def remember(known, new, key):
        hours = LONG_AGO if warmup else new["hour"].to_numpy()
        return pd.concat([known, pd.Series(hours, index=new[key].to_numpy())])

    past.first_dst = remember(past.first_dst, new_dst, "user_dst")
    past.first_src = remember(past.first_src, new_src, "user_src")
    past.first_pair = remember(past.first_pair, new_pair, "user_pair")

    # Simple counts
    f = events.groupby(ROW).agg(
        n_events=("failed", "size"), n_dst=("dst", "nunique"),
        n_src=("src", "nunique"), n_failed=("failed", "sum"))
    usual = past.usual["n_dst"] / past.usual["hours"]
    today = f.groupby("user")["n_dst"].agg(n_dst="sum", hours="size")
    past.usual = past.usual.add(today, fill_value=0)
    if warmup:
        return None
    f["fail_ratio"] = f["n_failed"] / f["n_events"]
    f["dst_vs_usual"] = (f["n_dst"] / usual.reindex(f.index.get_level_values("user")).to_numpy()).fillna(1)

    # New computers
    is_rare = new_dst["dst"].map(users_before).fillna(0) < config.RARE_USERS
    src_since = past.first_src.reindex(new_dst["user_src"]).to_numpy()
    src_is_new = src_since > new_dst["hour"].to_numpy() - 24 * 7
    for name, new in {
        "n_new_dst": new_dst, "n_new_src": new_src, "n_new_pairs": new_pair,
        "n_new_rare_dst": new_dst[is_rare], "n_new_src_to_new_dst": new_dst[src_is_new],
    }.items():
        f[name] = new.groupby(ROW).size()
    f = f.fillna(0)

    # How many people used the same source computer in this hour?
    people = events[["user", "hour", "src"]].drop_duplicates()
    people["n"] = people.groupby(["src", "hour"])["user"].transform("size")
    f["n_users_on_src"] = people.groupby(ROW)["n"].max()

    f = f.join(count_types(events, "logon_type", "n_logon_"))
    f = f.join(count_types(events, "auth_type", "n_auth_")).reset_index()

    # The last 7 and 14 days
    log = pd.concat([past.new_log, f.loc[f["n_new_dst"] + f["n_new_src"] > 0, past.new_log.columns]])
    log = log[log["hour"] > f["hour"].min() - 24 * max(config.HISTORY_DAYS)]
    past.new_log = log.astype("int64").sort_values(ROW, ignore_index=True)
    for days in config.HISTORY_DAYS:
        f[f"avg_new_dst_{days}d"] = recent_average(past.new_log, "n_new_dst", f, days)
    f["avg_new_src_7d"] = recent_average(past.new_log, "n_new_src", f, 7)

    # Back to names, and smaller number types
    f["user"] = np.array(list(past.users))[f["user"]]
    f.insert(1, "day", f["hour"] // 24)
    ratios = [c for c in f if c.startswith("avg_") or c in ("fail_ratio", "dst_vs_usual")]
    counts = [c for c in f if c.startswith("n_")]
    return f.astype({"day": "int32", "hour": "int32"} | dict.fromkeys(ratios, "float32")
                    | dict.fromkeys(counts, "int32"))


def main() -> None:
    last_day = config.TEST_DAYS[-1]
    missing = [day for day in range(last_day + 1) if not config.events_file(day).exists()]
    if missing:
        raise SystemExit(f"No logins for days {missing}. First run:  python -m src.load")

    past, start = Past(), time.time()
    for day in range(last_day + 1):
        known = len(past.first_dst)
        features = build_day(read_day(day, past), past, warmup=day < config.WARMUP_DAYS)
        new = len(past.first_dst) - known
        note = "warm-up, nothing saved"
        if features is not None:
            features.to_parquet(config.features_file(day), index=False)
            note = f"{len(features):>9,} rows"
        print(f"Day {day:2d} of {last_day}: {new:>9,} new user-computer pairs, {note}"
              f"  ({(time.time() - start) / 60:.1f} min)", flush=True)


if __name__ == "__main__":
    main()
