"""How many trap computers does a network need?

    python -m src.evaluate_trap

This is a calculation, not a test: nobody put a trap into these networks. It assumes that
the attacker cannot tell the trap from the other computers and picks them in random order.

Small network, attacker wants one target: the chance that one of k traps is touched before
the target is k / (k + 1), for any number of computers.

Los Alamos: an attacking computer reached n different computers on days 12 to 29. The chance
that at least one of k traps would have been among them, in a network of N real computers:
1 - (N / (N + k)) * ((N - 1) / (N + k - 1)) * ... with n factors.
"""
import pandas as pd

from src import config
from src.evaluate_source import attack_logins
from src.models.source import read_logins


def before_target(traps: int) -> float:
    return traps / (traps + 1)


def touched(computers: int, reached: int, traps: int) -> float:
    missed = 1.0
    for i in range(reached):
        missed *= (computers - i) / (computers + traps - i)
    return 1 - missed


def main() -> None:
    small = pd.DataFrame([{"traps": k, "touched_before_target": before_target(k)} for k in (1, 2, 3, 5, 9)])
    print(f"One target\n{small.round(2).to_string(index=False)}")

    computers = set()
    for day in range(config.TEST_DAYS[0]):
        computers |= set(read_logins(day)["dst_computer"])
    red = attack_logins(config.TEST_DAYS)
    reached = red.groupby("src_computer")["dst_computer"].nunique().sort_values(ascending=False)
    large = pd.DataFrame([{"attacking_computer": source, "reached": n, "traps": k, "touched": touched(len(computers), n, k)}
                          for source, n in reached.items() for k in (1, 10, 50, 100)])
    print(f"\nLos Alamos, {len(computers)} computers\n{large.round(3).to_string(index=False)}")
    config.ensure_dirs()
    small.to_csv(config.RESULTS / "trap_one_target.csv", index=False)
    large.to_csv(config.RESULTS / "trap_los_alamos.csv", index=False)


if __name__ == "__main__":
    main()
