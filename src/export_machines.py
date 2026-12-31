"""Write app/data/machines.js: every attack of the machine test, with the reading that gave the alert.

    python -m src.export_machines       (after python -m src.machines --final)
"""
import numpy as np
import pandas as pd

from src import config
from src.export_app import write_js
from src.machines import MACHINES, MachineModel, read

STEP, BEFORE, AFTER = 3, 180, 420       # seconds between two points, and shown before and after the start
NAMES = {                               # from the technical details of HAI: name, unit, order or reading
    "P1_B3004": ("water level", "mm", "order"), "P1_B3005": ("water outflow", "l/h", "order"),
    "P1_B4002": ("water temperature", "°C", "order"), "P1_FT03Z": ("water outflow", "l/h", "reading"),
    "P1_PCV01D": ("pressure valve", "%", "order"), "P2_CO_rpm": ("turbine speed", "", "order"),
    "P3_LCV01D": ("water valve", "", "order"),
}


def main() -> None:
    attacks = pd.read_csv(config.RESULTS / "machines_test_attacks.csv")
    false = pd.read_csv(config.RESULTS / "machines_test_false.csv")
    model = MachineModel().fit(read(config.MACHINE_TRAIN[0]), read(config.MACHINE_LIMITS[0]))
    rows = pd.concat([attacks.assign(real=1), false.assign(real=0, found=True, delay=0, seconds=0, attacked="",
                                                           machine=[MACHINES[r[:2]] for r in false["reading"]])])
    shown = []
    for file, part in rows.groupby("file", sort=False):
        table = read(file)
        for row in part.itertuples():
            first = max(0, row.start - BEFORE)
            window = slice(first, min(len(table), row.start + AFTER), STEP)
            expected = model.expected(table, row.reading)
            what, unit, kind = NAMES[row.reading]
            shown.append({"time": pd.Timestamp(row.time).strftime("%d %b %H:%M"), "seconds": int(row.seconds), "attacked": row.attacked, "real": row.real,
                          "delay": int(row.delay), "machine": row.machine, "reading": row.reading, "what": what, "unit": unit,
                          "kind": kind, "from": int(first - row.start), "step": STEP,
                          "shown": np.round(table[row.reading].to_numpy()[window], 1).tolist(),
                          "expected": np.round(expected[window], 1).tolist()})
    result = pd.read_csv(config.RESULTS / "machines_test.csv").iloc[0].to_dict()
    result = {key: value if isinstance(value, str) else float(value) for key, value in result.items()}
    write_js("machines.js", "DATA.machines", {"result": result, "attacks": shown})
    print(f"{len(shown)} alerts written")


if __name__ == "__main__":
    main()
