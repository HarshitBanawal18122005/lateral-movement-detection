"""A machine gives strange numbers. Is it broken, or is somebody attacking it?

The machine check (src/machines.py) cannot tell. The logins can: this looks at the
computer that controls the machine, and asks who logged in there during the last 7 days.

    attack   somebody logged in there from a computer that had never done so before,
             or from a computer that has an alert
    fault    only the usual logins

So two weak signs become one strong one. A single new login is far below the limit of the
login detector, but together with a machine that misbehaves it is enough.

We have no dataset with both logins and machines, so this rule is only checked on made-up
logins (tests/test_trap.py). It still has to be tested in a real lab.
"""
from collections import defaultdict
from dataclasses import dataclass, field

from src import config

DAY = config.SECONDS_PER_DAY


@dataclass
class Source:
    computer: str
    time: int           # of its first login, or of its last one if it has an alert
    account: str
    first: bool         # it had never logged in there before


@dataclass
class MachineAlert:
    time: int
    computer: str       # the computer that controls the machine
    sources: list = field(default_factory=list)     # empty: probably a fault


class JoinedCheck:
    def __init__(self, memory_days=config.SOURCE_MEMORY_DAYS, warmup_days=config.WARMUP_DAYS):
        self.memory, self.warmup_days = memory_days * DAY, warmup_days
        self.first_day = None
        self.first = defaultdict(dict)          # computer -> {source: its first login there}
        self.last = defaultdict(dict)           # computer -> {source: its last login there}
        self.alerts = {}                        # source -> time of its last alert

    def login(self, time: int, account: str, source: str, computer: str) -> None:
        if self.first_day is None:
            self.first_day = time // DAY
        if source != computer:
            self.first[computer].setdefault(source, (time, account))
            self.last[computer][source] = (time, account)

    def hacked(self, time: int, source: str) -> None:
        """Another detector gave an alert for this computer."""
        self.alerts[source] = time

    def machine(self, time: int, computer: str) -> MachineAlert:
        """The machine check gave an alert for the machine of this computer."""
        recent, learned = lambda t: t > time - self.memory, ((self.first_day or 0) + self.warmup_days) * DAY
        found = [Source(source, *visit, True) for source, visit in self.first[computer].items()
                 if recent(visit[0]) and visit[0] >= learned]
        new = {s.computer for s in found}
        found += [Source(source, *visit, False) for source, visit in self.last[computer].items()
                  if source not in new and recent(visit[0]) and recent(self.alerts.get(source, -self.memory + time))]
        return MachineAlert(time, computer, sorted(found, key=lambda s: -s.time))
