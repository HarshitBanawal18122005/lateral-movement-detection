# CO2: Spot the Lateral-Movement Login

Cyberlab Student Project Guide, Corporate Office sector. Level: Harder. Type: Detect.

## Goal

After stealing one account, an attacker logs in to other computers to reach a target. The password is correct, so each login looks normal. This project ranks the most unusual users each day and measures how many red-team logins appear in a fixed number of daily alerts.

**Main question: how slow must an attacker be to avoid detection?**

## Dataset

Los Alamos National Laboratory, *Comprehensive, Multi-Source Cyber-Security Events* (Kent, 2015): https://csr.lanl.gov/data/cyber1/

- `auth.txt.gz` (7.2 GB): login events, used for features
- `redteam.txt.gz` (4.8 KB): known attack logins, used only for labels

Put both in `data/raw/`. Data files are never committed to Git. Do not unzip `auth.txt.gz`; the code reads it directly.

## Method

1. Read `auth.txt.gz` piece by piece and keep only people's logins, one file per day.
2. Use days 0 to 3 to learn which computers each user normally uses.
3. From day 4, build one row per user per hour: new computers, new sources, failed logins, 7-day and 14-day averages and more (see `docs/schema.md`).
4. Score every row with two detectors:
   - **Rule:** the user reached computers they never used before
   - **Isolation Forest:** trained on normal rows only
5. Compare both at 10, 25, 50 and 100 alerts per day.
6. Move the attack logins so the attacker waits 1 hour, 6 hours, 1 day, 3 days or 7 days between two computers, and measure how much detection drops.

| Days | Used for |
|---|---|
| 0 to 3 | Warm-up |
| 4 to 7 | Training (attack rows removed) |
| 8 to 11 | Choosing settings |
| 12 to 29 | Final test |

An autoencoder is an optional extra.

## Project structure

```
├── data/raw/            auth.txt.gz, redteam.txt.gz
├── data/processed/      daily feature files, labels
├── src/
│   ├── config.py        all paths and settings
│   ├── load.py          auth.txt.gz -> one file of logins per day
│   ├── clean.py         keeps only people's logins
│   ├── features.py      one row of numbers per user per hour
│   ├── slow_attack.py   the same attacks, by a patient attacker
│   └── models/          rule, iforest
├── notebooks/           analysis and plots
├── results/             scores, tables, figures
├── report/              final report
├── docs/plan.md         tasks for both members
├── docs/schema.md       shared data format
├── run_all.py           runs everything
└── check_setup.py       setup check
```

## Setup

```bash
# Windows
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# macOS
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python check_setup.py
```

## Run

```bash
python -m src.load --test     # quick check on the start of the file
python run_all.py             # everything, step by step
```

Single steps can also be run alone: `python -m src.load`, `python -m src.features`, `python -m src.slow_attack`.
If reading the logins is interrupted, start it again. Finished days are skipped.

## Limitations

- An attacker who behaves exactly like the real user cannot be detected from login data.
- All red-team logins come from a small number of computers, so results may look better than they would elsewhere.
- The slow attacks are made by us by moving real attack logins to later times. A real patient attacker may behave differently.
- The data comes from one organisation, so the model must be retrained for another.

## Ethics

Defence only. The dataset is public and de-identified. No attempt is made to identify users, and no real system is accessed.
