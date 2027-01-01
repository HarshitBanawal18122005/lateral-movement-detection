"""A trap: a computer and an account that nobody needs.

The trap computer does no work, and nobody is told to use it. The trap account has no
owner. Normal work never touches them, so one login is enough for an alert: on any day,
with any login type, also if the login fails. This sees what the other detectors miss:

    a patient attacker            there is no count, so waiting does not help
    an attacker without NTLM      every login type counts
    familiar computers only       the trap account gives an alert on every computer
    an attack on the first days   there is nothing to learn first

It only works if the attacker touches the trap. Somebody who goes straight to the target
does not. Programs that visit every computer, like a virus scanner, must be in `allowed`.
"""
from dataclasses import dataclass

DAY = 86_400


@dataclass
class TrapAlert:
    time: int
    computer: str       # where the attacker may be working from
    trap: str           # the trap computer or the trap account
    account: str
    target: str         # the computer of this login


class TrapDetector:
    """Feed it logins: `login(...)` returns a TrapAlert or None. One per computer and day."""

    def __init__(self, computers=(), accounts=(), allowed=()):
        self.computers, self.accounts, self.allowed = ({name.lower() for name in names} for names in (computers, accounts, allowed))
        self.alerted = set()                    # (source, day)

    def login(self, time: int, account: str, source: str, computer: str, ntlm: bool = True,
              worked: bool = True) -> TrapAlert | None:
        if source == computer or source.lower() in self.allowed or (source, time // DAY) in self.alerted:
            return None
        if computer.lower() in self.computers:
            trap = computer
        elif account.lower() in self.accounts:
            trap = account
        else:
            return None
        self.alerted.add((source, time // DAY))
        return TrapAlert(time, source, trap, account, computer)
