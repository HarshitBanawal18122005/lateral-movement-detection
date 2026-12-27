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

1. Read `auth.txt.gz` in chunks and keep only the days needed.
2. Remove machine and system accounts.
3. Build one row per user per hour, plus 7-day and 14-day history.
4. Score every row with two detectors:
   - **Rule:** the user reached computers they never used before
   - **Isolation Forest:** trained on normal days only
5. Compare both at 10, 25, 50 and 100 alerts per day.
6. Spread the attack logins over more days (5x and 20x slower) in a copy of the data, and measure how much detection drops.

An autoencoder is an optional extra.

## Project structure

```
├── data/raw/            auth.txt.gz, redteam.txt.gz
├── data/processed/      daily feature files, labels
├── src/
│   ├── config.py        all paths and settings
│   ├── load.py          auth.txt.gz -> one file of logins per day
│   ├── clean.py         keeps only people's logins
│   └── models/          rule, iforest
├── notebooks/           analysis and plots
├── results/             scores, tables, figures
├── report/              final report
├── docs/plan.md         tasks for both members
├── docs/schema.md       shared data format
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
python -m src.load            # full run, needed only once
```

If the full run stops, start it again. Finished days are skipped.

## Limitations

- An attacker who behaves exactly like the real user cannot be detected from login data.
- All red-team logins come from a small number of computers, so results may look better than they would elsewhere.
- The slowed-down attacks are made by us, not by a real attacker.
- The data comes from one organisation, so the model must be retrained for another.

## Ethics

Defence only. The dataset is public and de-identified. No attempt is made to identify users, and no real system is accessed.
