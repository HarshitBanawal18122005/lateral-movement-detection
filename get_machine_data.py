"""Download the machine data (about 120 MB) into data/raw/hai/. Run it once.

    python get_machine_data.py

HAI 21.03 is an open dataset (CC BY-SA 4.0) recorded on a real test plant with a
boiler, a turbine and a water-treatment process: https://github.com/icsdataset/hai
"""
import urllib.request

from src import config

SOURCE = "https://raw.githubusercontent.com/icsdataset/hai/master/hai-21.03/"


def main() -> None:
    config.MACHINE_DATA.mkdir(parents=True, exist_ok=True)
    for name in config.MACHINE_TRAIN + config.MACHINE_LIMITS + config.MACHINE_VAL + config.MACHINE_TEST:
        path = config.MACHINE_DATA / f"{name}.csv.gz"
        if path.exists():
            print(f"{path.name} is already here")
            continue
        print(f"Downloading {path.name} ...", flush=True)
        part = path.with_suffix(".part")
        urllib.request.urlretrieve(SOURCE + path.name, part)
        part.replace(path)
    print("Done. Now run:  python -m src.machines")


if __name__ == "__main__":
    main()
