"""Run the whole project with one command:

    python run_all.py

A step is skipped if its file has not been written yet.
"""
import subprocess
import sys

from src import config

STEPS = [
    ("src.load", "Read the logins"),
    ("src.labels", "Mark the attack hours"),
    ("src.features", "Build the features"),
    ("src.slow_attack", "Build the slow attacks"),
    ("src.models.rule", "Score with the simple rule"),
    ("src.models.iforest", "Score with Isolation Forest"),
    ("src.evaluate", "Measure the results"),
]


def main() -> None:
    skipped = []
    for number, (module, title) in enumerate(STEPS, 1):
        print(f"\n[{number}/{len(STEPS)}] {title}", flush=True)
        if not (config.ROOT / (module.replace(".", "/") + ".py")).exists():
            print(f"Skipped: {module} is not written yet")
            skipped.append(module)
            continue
        # each step runs on its own, so its memory is free again afterwards
        if subprocess.run([sys.executable, "-m", module], cwd=config.ROOT).returncode:
            raise SystemExit(f"\nStopped at {module}. Fix the error above and run again.")
    print("\nFinished." + (f" Still to write: {', '.join(skipped)}" if skipped else ""))


if __name__ == "__main__":
    main()
