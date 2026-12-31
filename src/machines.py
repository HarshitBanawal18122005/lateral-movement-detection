"""Do the readings of a machine still fit together?

    python get_machine_data.py              only once
    python -m src.machines                  practice files (test1, test2)
    python -m src.machines --final          test files (test3 to test5)

Whoever reaches the computer of a machine can change its orders or fake its
readings. Then the numbers no longer fit together: the pump should be running,
but the water does not rise.

For every reading we learn from normal days how it follows from the other
readings and orders of the same machine (a linear model). An alert comes if the
error is more than twice the largest error on other normal days. The alert names
the machine and the reading.

This part uses another dataset than the logins (HAI 21.03), because no public
dataset that we know of has both. So the two parts are tested separately.
"""
import argparse

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge

from src import config

MACHINES = {"P1": "Boiler", "P2": "Turbine", "P3": "Water"}     # P4 simulates the power grid for all three
SMOOTH = 15             # seconds; a single wrong second is no alert
JOIN = 600              # alerts less than 10 minutes apart are one alert
AFTER_ATTACK = 1_200    # after an attack the machine needs up to 20 minutes to settle; not a false alert
LATE = 60               # an alert up to one minute after the end still counts


def read(name: str) -> pd.DataFrame:
    return pd.read_csv(config.MACHINE_DATA / f"{name}.csv.gz", parse_dates=["time"])


class MachineModel:
    def fit(self, normal: pd.DataFrame, more_normal: pd.DataFrame) -> "MachineModel":
        columns = [c for c in normal if c[:2] in (*MACHINES, "P4")]
        moving = [c for c in columns if normal[c].std() > 0 and pd.concat([normal[c], more_normal[c]]).std() > 0]
        self.mean, self.spread = normal[moving].mean(), normal[moving].std()
        self.columns, self.readings = moving, [c for c in moving if c[:2] in MACHINES]
        values, self.models = self._scale(normal), {}
        for reading in self.readings:
            self.models[reading] = Ridge(1.0).fit(self._inputs(values, reading)[::4], values[reading].to_numpy()[::4])
        self.limit = self.errors(more_normal).max()
        return self

    def _scale(self, table):
        return ((table[self.columns] - self.mean) / self.spread).astype("float32")

    def _inputs(self, values, reading):
        """The other numbers of this machine now, on average over 20 seconds and a minute ago, and its own value 2 minutes ago."""
        others = values[[c for c in self.columns if c != reading and c[:2] in (reading[:2], "P4")]]
        return np.hstack([others, others.rolling(20, min_periods=1).mean(), others.shift(60).bfill(),
                          values[[reading]].shift(120).bfill()])

    def expected(self, table, reading):
        """What this reading should be, in its own unit."""
        return self.models[reading].predict(self._inputs(self._scale(table), reading)) * self.spread[reading] + self.mean[reading]

    def errors(self, table) -> pd.DataFrame:
        values = self._scale(table)
        errors = {r: np.abs(pd.Series(values[r].to_numpy() - self.models[r].predict(self._inputs(values, r)))
                            .rolling(SMOOTH, min_periods=1).mean()) for r in self.readings}
        return pd.DataFrame(errors)

    def ratios(self, table) -> pd.DataFrame:
        """1 = as large as the largest normal error."""
        return self.errors(table) / self.limit


def periods(flags: np.ndarray, join: int = 1) -> list:
    """(first, last) second of every stretch of True; gaps of up to `join` seconds are closed."""
    seconds = np.flatnonzero(flags)
    if not len(seconds):
        return []
    breaks = np.flatnonzero(np.diff(seconds) > join)
    return list(zip(seconds[np.r_[0, breaks + 1]], seconds[np.r_[breaks, len(seconds) - 1]]))


def check(name: str, table: pd.DataFrame, ratios: pd.DataFrame) -> tuple[list, list]:
    """Every attack of one file with its alert, and the false alerts."""
    alarm = (ratios > config.MACHINE_FACTOR).any(axis=1).to_numpy()
    attacks, allowed = [], np.zeros(len(table), bool)
    for start, stop in periods(table["attack"].to_numpy() == 1):
        allowed[start:stop + AFTER_ATTACK] = True
        hits = np.flatnonzero(alarm[start:stop + LATE + 1])
        row = {"file": name, "start": int(start), "seconds": int(stop - start + 1), "time": table["time"][start],
               "attacked": " ".join(MACHINES[p] for p in MACHINES if table[f"attack_{p}"][start:stop + 1].any()),
               "found": len(hits) > 0, "delay": int(hits[0]) if len(hits) else None, "reading": None, "machine": None}
        if len(hits):
            row["reading"] = ratios.iloc[start + hits[0]].idxmax()
            row["machine"] = MACHINES[row["reading"][:2]]
        attacks.append(row)
    false = [{"file": name, "start": int(a), "time": table["time"][a], "reading": ratios.iloc[a].idxmax()}
             for a, b in periods(alarm, JOIN) if not allowed[a:b + 1].any()]
    return attacks, false


def range_check(normal: pd.DataFrame, table: pd.DataFrame) -> pd.DataFrame:
    """The simplest rule to compare with: is a reading more than 10% outside its normal range?"""
    readings = [c for c in normal if c[:2] in MACHINES and normal[c].std() > 0]
    low, high = normal[readings].min(), normal[readings].max()
    outside = np.maximum(low - table[readings], table[readings] - high) / (high - low)
    return outside / 0.10 * config.MACHINE_FACTOR


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="use the test files")
    name, files = ("test", config.MACHINE_TEST) if parser.parse_args().final else ("validation", config.MACHINE_VAL)
    if not (config.MACHINE_DATA / f"{files[-1]}.csv.gz").exists():
        raise SystemExit("The machine data is missing. First run:  python get_machine_data.py")

    print("Learning from normal days ...", flush=True)
    normal = [read(config.MACHINE_TRAIN[0]), read(config.MACHINE_LIMITS[0])]
    model, normal = MachineModel().fit(*normal), pd.concat(normal)
    attacks, false, seconds, simple, simple_false = [], [], 0, 0, 0
    for file in files:
        table = read(file)
        found, wrong = check(file, table, model.ratios(table))
        attacks, false, seconds = attacks + found, false + wrong, seconds + len(table)
        found, wrong = check(file, table, range_check(normal, table))
        simple, simple_false = simple + sum(row["found"] for row in found), simple_false + len(wrong)
    attacks, false = pd.DataFrame(attacks), pd.DataFrame(false, columns=["file", "start", "time", "reading"])
    right = [m in a.split() for m, a in zip(attacks["machine"].fillna("-"), attacks["attacked"])]
    result = {"files": " ".join(files), "days": seconds / config.SECONDS_PER_DAY, "attacks": len(attacks),
              "found": int(attacks["found"].sum()), "right_machine": sum(right), "median_delay_seconds": attacks["delay"].median(),
              "false_alerts": len(false), "false_per_day": len(false) / seconds * config.SECONDS_PER_DAY,
              "range_check_found": simple, "range_check_false": simple_false}
    print(attacks.drop(columns="start").to_string(index=False))
    print(f"\n{pd.Series(result).to_string()}")
    config.ensure_dirs()
    attacks.to_csv(config.RESULTS / f"machines_{name}_attacks.csv", index=False)
    false.to_csv(config.RESULTS / f"machines_{name}_false.csv", index=False)
    pd.DataFrame([result]).to_csv(config.RESULTS / f"machines_{name}.csv", index=False)


if __name__ == "__main__":
    main()
