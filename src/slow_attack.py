"""Step 3: the same attacks, but by a patient attacker.

    python -m src.slow_attack

Main question: how slow must an attacker be to avoid detection?
In the test days, we take the real attack logins out and put them back with a
pause between one computer and the next (WAIT_HOURS in config.py).
All other logins stay the same, and the original files are not changed.

Each waiting time gets its own folder, e.g. data/processed/slow_024h/ with
    features_dayXX.parquet   same columns as the normal feature files
    labels.parquet           the user-hours with an attack login
    attacks.parquet          every attack login with its new time
"""
import copy
import time

import pandas as pd
import pyarrow.parquet as pq

from src import config
from src.features import Past, build_day, read_day, to_events
from src.load import read_redteam

FIRST_DAY, LAST_DAY = config.TEST_DAYS[0], config.TEST_DAYS[-1]


def attack_logins() -> pd.DataFrame:
    """The first attack login on each computer, for every attacked user (test days)."""
    red = read_redteam().to_pandas().drop_duplicates()
    red = red[(red["time"] // config.SECONDS_PER_DAY).between(FIRST_DAY, LAST_DAY)]
    found = []
    for day, attacks in red.groupby(red["time"] // config.SECONDS_PER_DAY):
        logins = pq.read_table(config.events_file(day),
                               filters=[("user", "in", attacks["user"].unique().tolist())])
        found.append(logins.to_pandas().merge(attacks, on=config.REDTEAM_COLUMNS))
    logins = pd.concat(found).sort_values("time", kind="stable")
    return logins.drop_duplicates(["user", "dst_computer"]).reset_index(drop=True)


def add_waiting(attacks: pd.DataFrame, hours: int) -> pd.DataFrame:
    """The same logins, with at least `hours` between two computers of one user."""
    pause, last, times = hours * config.SECONDS_PER_HOUR, {}, []
    for user, moment in zip(attacks["user"], attacks["time"]):      # sorted by time
        if user in last:
            moment = max(moment, last[user] + pause)
        last[user] = moment
        times.append(moment)
    return attacks.assign(time=times)


def swap_attacks(events: pd.DataFrame, attacks: pd.DataFrame, new: pd.DataFrame, past: Past) -> pd.DataFrame:
    """Remove the real attack logins from one day and add the `new` ones."""
    # everything an attacked user did from one of the attacker's computers
    users = [past.users[name] for name in attacks["user"].unique() if name in past.users]
    computers = [past.computers[name] for name in attacks["src_computer"].unique() if name in past.computers]
    real = events["user"].isin(users) & events["src"].isin(computers)

    names = ["user", "src_computer", "dst_computer", "logon_type", "auth_type", "outcome"]
    new = to_events(new.astype(dict.fromkeys(names, "category")), past)
    # one step at a time, because every step needs a second copy of the day in RAM
    events = events[~real]
    events = pd.concat([events, new])
    return events.sort_values("hour", kind="stable", ignore_index=True)


def main() -> None:
    missing = [day for day in range(LAST_DAY + 1) if not config.events_file(day).exists()]
    if missing:
        raise SystemExit(f"No logins for days {missing}. First run:  python -m src.load")

    start, attacks = time.time(), attack_logins()
    print(f"{attacks['user'].nunique()} attacked users, {len(attacks)} computers to reach")

    before = Past()     # the days before the test are the same for every waiting time
    for day in range(FIRST_DAY):
        build_day(read_day(day, before), before, warmup=day < config.WARMUP_DAYS)

    for hours in config.WAIT_HOURS:
        folder = config.slow_folder(hours)
        folder.mkdir(parents=True, exist_ok=True)
        moved = add_waiting(attacks, hours)
        moved["day"] = moved["time"] // config.SECONDS_PER_DAY
        moved["hour"] = moved["time"] // config.SECONDS_PER_HOUR

        past = copy.deepcopy(before)
        for day in config.TEST_DAYS:
            events = swap_attacks(read_day(day, past), attacks, moved[moved["day"] == day], past)
            build_day(events, past).to_parquet(config.features_file(day, hours), index=False)

        done = moved[moved["day"] <= LAST_DAY]      # with long waits, the data ends before the attack does
        labels = done[["user", "day", "hour"]].drop_duplicates().assign(label=1)
        labels.to_parquet(folder / "labels.parquet", index=False)
        moved.to_parquet(folder / "attacks.parquet", index=False)
        print(f"Wait {hours:3d} h: {len(done)} of {len(moved)} computers reached by day {LAST_DAY}"
              f"  ({(time.time() - start) / 60:.1f} min)", flush=True)


if __name__ == "__main__":
    main()
