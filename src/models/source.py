"""Detector 3: which computer is the attacker working from?

    python -m src.models.source             practice days (4 to 11)
    python -m src.models.source --final     all days up to 29

The rule (rule.py) asks: is one ACCOUNT reaching many new computers?
This detector asks: is one COMPUTER reaching many new computers, with any account?
So it also sees an attacker who changes accounts, and one who only visits
computers that the stolen account has used before.

    count = new and rare computers it logged in to with NTLM during the last 7 days
    usual = the same number on its busiest earlier day
    alert if count - usual >= 4

    new     this computer has never logged in to that one before
    rare    fewer than 10 people had used that one before today (as in rule.py)
    NTLM    the old login type that accepts a stolen password hash. Other logins do
            not count, they only teach the detector which computers belong together

The team can mark an alert as a false alarm: `mark_false(computer)`. From then on this
computer needs 4 more new computers for an alert. Its alerts are never switched off,
because an attacker could take over exactly this computer.

It reads one login at a time and answers at once, so the same class works for a
saved file and for a live feed. There is no list of 50 alerts per day: on a quiet
day it says nothing.

This detector was built AFTER the final test of the rule and Isolation Forest.
Its settings were chosen on days 4 to 11 only. It does not replace their results.
The first version counted every login type and gave an alert at 10. It found less and
gave more false alerts (results/source_first_version_test.csv).
"""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass, field

import pandas as pd
import pyarrow.parquet as pq

from src import config
from src.features import same_person

DAY = config.SECONDS_PER_DAY


@dataclass
class Alert:
    time: int                   # second at which the alert is given
    computer: str               # where the attacker may be working from
    count: int                  # new and rare computers it reached
    usual: int                  # its busiest earlier day
    reached: list = field(default_factory=list)     # (time, account, computer) for each of them
    accounts: list = field(default_factory=list)    # accounts that were used for it


class SourceDetector:
    """Feed it logins in the order of time: `login(...)` returns an Alert or None."""

    def __init__(self, limit=config.SOURCE_LIMIT, memory_days=config.SOURCE_MEMORY_DAYS,
                 rare_users=config.RARE_USERS, warmup_days=config.WARMUP_DAYS):
        self.limit, self.memory = limit, memory_days * DAY
        self.rare_users, self.warmup_days = rare_users, warmup_days
        self.first_day = self.day = None
        self.known = set()                      # (source, computer) that logged in before
        self.recent = defaultdict(list)         # source -> [(time, account, computer)], new and rare ones
        self.usual = Counter()                  # source -> its busiest earlier day
        self.people = Counter()                 # computer -> people who used it before today
        self.seen = set()                       # (account, computer), to count each person once
        self.marks = Counter()                  # source -> how often the team marked it as a false alarm
        self._start_day()

    def _start_day(self):
        self.today = Counter()                  # source -> new and rare computers today
        self.today_seen = set()
        self.alerted = set()

    def _end_day(self):
        """What happened today becomes the past."""
        if self.day != self.first_day:          # on the very first day everything is new
            for source, count in self.today.items():
                if source not in self.alerted:  # a day with an alert is not a normal day
                    self.usual[source] = max(self.usual[source], count)
        for account, computer in self.today_seen - self.seen:
            self.people[computer] += 1
        self.seen |= self.today_seen
        self._start_day()

    def mark_false(self, source: str) -> None:
        """The team checked an alert and it was normal work."""
        self.marks[source] += 1

    def limit_of(self, source: str) -> int:
        return self.limit * (1 + self.marks[source])

    def login(self, time: int, account: str, source: str, computer: str, ntlm: bool = True,
              worked: bool = True) -> Alert | None:
        day = time // DAY
        if self.day is None:
            self.first_day = self.day = day
        if day < self.day:
            raise ValueError("Logins must come in the order of time")
        if day > self.day:
            self._end_day()
            self.day = day

        if not worked or source == computer:    # no access, or nobody moved to another computer
            return None
        self.today_seen.add((account, computer))
        if (source, computer) in self.known:
            return None
        self.known.add((source, computer))
        if not ntlm:
            return None
        if self.people[computer] >= self.rare_users:
            return None

        self.today[source] += 1
        if day == self.first_day or source in self.alerted:
            return None
        recent = [visit for visit in self.recent[source] if visit[0] > time - self.memory]
        recent.append((time, account, computer))
        self.recent[source] = recent

        usual = self.usual[source]
        if day < self.first_day + self.warmup_days or len(recent) - usual < self.limit_of(source):
            return None
        self.alerted.add(source)                # one alert per computer and day, then the count starts again
        self.recent[source] = []
        return Alert(time, source, len(recent), usual, recent, sorted({visit[1] for visit in recent}))


def read_logins(day: int) -> pd.DataFrame:
    """The first login of each account from one computer to another, with NTLM and without.
    More of the same change nothing. Columns: time, user, src_computer, dst_computer, ntlm.

    A few rows name an account (like U7056) where the computer should be. They are left out."""
    columns = ["time", "user", "src_computer", "dst_computer", "auth_type", "outcome"]
    table = pq.read_table(config.events_file(day), columns=columns, read_dictionary=columns[1:])
    logins = table.unify_dictionaries().to_pandas()
    logins["user"] = same_person(logins["user"])
    logins["ntlm"] = logins["auth_type"] == config.SOURCE_LOGIN_TYPE
    logins = logins.loc[logins["outcome"] == "Success", [*columns[:4], "ntlm"]].drop_duplicates([*columns[1:4], "ntlm"])
    logins = logins.astype(dict.fromkeys(columns[1:4], str))
    return logins[logins["dst_computer"].str.startswith("C")]


def run(days, attacked=None) -> list:
    """All alerts for these days (the days before them are needed as well).

    With `attacked`, a set of (day, computer) from the attack list, a team is simulated
    that checks every alert and marks the false ones at once."""
    detector, alerts = SourceDetector(), []
    for day in days:
        logins = read_logins(day)
        found = []
        for login in logins.itertuples(index=False, name=None):
            if alert := detector.login(*login):
                found.append(alert)
                if attacked is not None and (day, alert.computer) not in attacked:
                    detector.mark_false(alert.computer)
        alerts += found
        print(f"Day {day:2d}: {len(found)} alerts  {', '.join(a.computer for a in found)}", flush=True)
    return alerts


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="use the test days too")
    last = config.TEST_DAYS[-1] if parser.parse_args().final else config.VAL_DAYS[-1]
    missing = [day for day in range(last + 1) if not config.events_file(day).exists()]
    if missing:
        raise SystemExit(f"No logins for days {missing}. First run:  python -m src.load")

    alerts = run(range(last + 1))
    config.ensure_dirs()
    pd.DataFrame([{
        "day": a.time // DAY, "time": a.time, "computer": a.computer, "count": a.count, "usual": a.usual,
        "accounts": " ".join(a.accounts), "reached": " ".join(computer for _, _, computer in a.reached),
    } for a in alerts]).to_csv(config.SOURCE_ALERTS_FILE, index=False)
    print(f"\n{len(alerts)} alerts saved to {config.SOURCE_ALERTS_FILE}")


if __name__ == "__main__":
    main()
