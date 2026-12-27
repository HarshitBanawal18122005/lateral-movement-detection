"""Run this after setup:  python check_setup.py
Checks the Python version, libraries and data files.
"""
import sys
import importlib

ok = True

def report(name, passed, note=""):
    global ok
    ok = ok and passed
    print(f"[{'OK ' if passed else 'XX '}] {name} {note}")

report("Python 3.10+", sys.version_info >= (3, 10), f"({sys.version.split()[0]})")

for lib in ["pandas", "pyarrow", "numpy", "sklearn", "matplotlib"]:
    try:
        mod = importlib.import_module(lib)
        report(lib, True, f"({getattr(mod, '__version__', '?')})")
    except ImportError:
        report(lib, False, "-> pip install -r requirements.txt")

sys.path.insert(0, ".")
from src import config

config.ensure_dirs()
report("redteam.txt.gz present", config.REDTEAM_FILE.exists(), f"({config.REDTEAM_FILE})")
if config.AUTH_FILE.exists():
    size_gb = config.AUTH_FILE.stat().st_size / 1e9
    complete = size_gb > 7
    report("auth.txt.gz present", complete, f"({size_gb:.1f} GB)" + ("" if complete else " -> incomplete, download again"))
else:
    print(f"[-- ] auth.txt.gz not found (needed on Harshit's laptop only): {config.AUTH_FILE}")

print("\nAll good." if ok else "\nFix the XX items above.")
