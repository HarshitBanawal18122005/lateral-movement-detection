"""Measure the source detector (src/models/source.py).

    python -m src.evaluate_source             practice days (8 to 11)
    python -m src.evaluate_source --final     days 12 to 29

It was built after the final test of the rule and Isolation Forest, so these
numbers are reported separately. The days 12 to 29 are not a blind test for it:
its settings come from days 4 to 11 only, but we already knew the old results.

One alert is one computer on one day. An alert is right if an attack login came
from that computer on that day. An attacked user-hour counts as found if the
computer it came from got an alert on the same day.
"""
import argparse

import pandas as pd

from src import config
from src.load import read_redteam
from src.models.source import DAY, SourceDetector, run

ATTACK = ["user", "hour"]


def attack_logins(days) -> pd.DataFrame:
    red = read_redteam().to_pandas().drop_duplicates()
    red["day"], red["hour"] = red["time"] // DAY, red["time"] // config.SECONDS_PER_HOUR
    return red[red["day"].isin(list(days))]


def add_alerts(red: pd.DataFrame, alerts: pd.DataFrame) -> pd.DataFrame:
    """For every attack login: did its computer get an alert that day, and was the alert there before it?"""
    when = alerts[["day", "computer", "time"]].rename(columns={"computer": "src_computer", "time": "alert"})
    red = red.merge(when, on=["day", "src_computer"], how="left")
    return red.assign(found=red["alert"].notna(), after=red["time"] > red["alert"])


def measure(red: pd.DataFrame, alerts: pd.DataFrame, days) -> dict:
    red, alerts = red[red["day"].isin(list(days))], alerts[alerts["day"].isin(list(days))]
    red = add_alerts(red, alerts)
    right = alerts.merge(red[["day", "src_computer"]].drop_duplicates(),
                         left_on=["day", "computer"], right_on=["day", "src_computer"])
    hours, accounts = red.groupby(ATTACK)["found"].max(), red.groupby("user")["found"].max()
    return {
        "days": len(list(days)), "alerts": len(alerts), "alerts_per_day": len(alerts) / len(list(days)),
        "right": len(right), "precision": len(right) / max(len(alerts), 1),
        "hours_attacked": len(hours), "hours_found": int(hours.sum()), "recall": hours.mean(),
        "users_attacked": len(accounts), "users_found": int(accounts.sum()),
        "logins_attacked": len(red), "logins_found": int(red["found"].sum()), "logins_after_alert": int(red["after"].sum()),
    }


def slow_attack(wait_hours: int, computers: int = 100) -> dict:
    """One hacked computer visits 100 new and rare computers, with a pause between two of them."""
    detector, start = SourceDetector(), config.WARMUP_DAYS * DAY + 9 * config.SECONDS_PER_HOUR
    for day in range(config.WARMUP_DAYS):
        detector.login(day * DAY, "U1", "C1", "C2")
    pause = max(wait_hours * config.SECONDS_PER_HOUR, 60)
    for i in range(computers):
        if detector.login(start + i * pause, "U7", "C69", f"C{1000 + i}"):
            return {"wait_hours": wait_hours, "caught_at_computer": i + 1, "hours_until_alert": i * pause / 3600}
    return {"wait_hours": wait_hours, "caught_at_computer": None, "hours_until_alert": None}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="use the test days")
    name, days = ("test", config.TEST_DAYS) if parser.parse_args().final else ("validation", config.VAL_DAYS)
    if not config.SOURCE_ALERTS_FILE.exists():
        raise SystemExit("No alerts yet. First run:  python -m src.models.source" + (" --final" if name == "test" else ""))
    alerts = pd.read_csv(config.SOURCE_ALERTS_FILE)
    if alerts["day"].max() < days[0]:
        raise SystemExit("The alerts stop too early. First run:  python -m src.models.source --final")

    red = attack_logins(days)
    result = measure(red, alerts, days)
    print(f"Source detector on the {name} days (built after the final test)\n{pd.Series(result).round(3).to_string()}")

    # if the team disconnects a computer after its first right alert, everything that came from it later is stopped
    checked = add_alerts(red, alerts)
    first = checked[checked["found"]].groupby("src_computer")["alert"].min()
    stopped = red["time"] > red["src_computer"].map(first)
    result["logins_stopped"] = int(stopped.sum())
    print(f"\nIf each hacked computer is disconnected after its first alert: "
          f"{stopped.sum()} of {len(red)} attack logins are stopped")

    table = add_alerts(red, alerts).groupby("day").agg(
        attack_logins=("found", "size"), found=("found", "sum"), after_alert=("after", "sum"))
    table.insert(0, "alerts", alerts.groupby("day").size())
    table = table.reindex(days).fillna({"alerts": 0, "attack_logins": 0, "found": 0, "after_alert": 0}).astype(int)
    table["alerts"] = [int((alerts["day"] == day).sum()) for day in table.index]
    print(f"\n{table.to_string()}")

    print("\nThe same days again, with a team that marks every false alert")
    known = attack_logins(range(days[-1] + 1))
    marked = pd.DataFrame([{"day": a.time // DAY, "time": a.time, "computer": a.computer}
                           for a in run(range(days[-1] + 1), set(zip(known["day"], known["src_computer"])))])
    team = measure(red, marked, days)
    print(pd.Series(team).round(3).to_string())

    slow = pd.DataFrame([slow_attack(hours) for hours in (0, 1, 6, 12, 24, 33, 36, 48)])
    print(f"\nA slow attacker on one computer that is normally quiet\n{slow.to_string(index=False)}")

    config.ensure_dirs()
    pd.DataFrame([result]).to_csv(config.RESULTS / f"source_{name}.csv", index=False)
    pd.DataFrame([team]).to_csv(config.RESULTS / f"source_marks_{name}.csv", index=False)
    table.to_csv(config.RESULTS / f"source_{name}_by_day.csv", index_label="day")
    slow.to_csv(config.RESULTS / "source_slow.csv", index=False)


if __name__ == "__main__":
    main()
