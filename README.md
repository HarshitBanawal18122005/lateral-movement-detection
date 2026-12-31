# CO2: Spot the Lateral-Movement Login

Cyberlab Student Project Guide, Corporate Office sector. Level: Harder. Type: Detect.

By Harshit Banawal and Palak Singh.

## Goal

After stealing one account, an attacker logs in to other computers to reach a target. The password is correct, so each login looks normal. This project ranks the most unusual users each day and measures how many red-team logins appear in a fixed number of daily alerts.

**Main question: how slow must an attacker be to avoid detection?**

## The app

Open `app/index.html` with a double-click. It needs no installation, no terminal and no internet.

- **Play demo:** the app presents itself in about two minutes: a flight through the city, one attack, the evidence, the slider test and the results. The key D starts it too, Space pauses it, Escape stops it. `app/index.html?demo` starts it at once.
- **Alerts:** the network as a city. Every building is a computer, and the more people use it, the taller it is. The design of a building, its windows, the trees and the cars have no meaning. Drag to turn the city, scroll to zoom, and click a building to fly to it. Press play to watch one hour, then open the evidence to see every login and how the score was calculated. "Show the real attacks" reveals which alerts were right, and what was missed.
- **Try an attack:** be the attacker. Choose how many computers to reach and how long to wait, and see if the rule raises an alert.
- **Results:** the final test.

The app measures how fast your graphics card is and lowers the sharpness if it has to. If the city is slow, turn on graphics acceleration in the settings of the browser and restart it. `app/index.html?speed` shows the pictures per second.

The app shows results that this project has already calculated, for days 8 to 29. It does not watch a live network. Scores that are equal are put in random order, so the app shows the first of the three runs, the same one as `src/demo.py`. The Results page shows the averages.

## Results

Final test on days 12 to 29, with 50 alerts per day (average of 3 runs):

| Detector | Attacked user-hours caught | Attacked accounts caught | False alerts per day |
|---|---|---|---|
| Rule | 11.6% | 14.3 of 85 | 48.9 |
| Isolation Forest | 8.4% | 8.7 of 85 | 49.2 |

![Attacks caught on each day](results/figures/caught_per_day_test.png)

- **An attacker does not have to be very slow.** Waiting one hour between two computers already almost halves the number of accounts caught: from 7.0 to 3.7 with the rule and from 6.0 to 3.3 with Isolation Forest, of 32 accounts that reached two or more computers.
- **Staying on familiar computers hides an attacker too.** From day 14 on, 59 of 71 attacked user-hours reached no new computer, and the detectors caught almost none of them.
- **The simple rule beats Isolation Forest**, and both are far better than chance (0.04%). Neither is good enough to protect an office on its own.

All results are in [`results/`](results).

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
   - **Rule:** the number of new computers that few people use, multiplied by the share of successful logins
   - **Isolation Forest:** trained on normal rows only, with six counts
5. Compare both at 10, 25, 50 and 100 alerts per day.
6. Move the attack logins so the attacker waits 1 hour, 6 hours, 1 day, 3 days or 7 days between two computers, and measure how much detection drops.

| Days | Used for |
|---|---|
| 0 to 3 | Warm-up |
| 4 to 7 | Training (attack rows removed) |
| 8 to 11 | Choosing settings |
| 12 to 29 | Final test |

## Project structure

```
├── data/raw/            auth.txt.gz, redteam.txt.gz
├── data/processed/      daily feature files, labels
├── src/
│   ├── config.py        all paths and settings
│   ├── load.py          auth.txt.gz -> one file of logins per day
│   ├── clean.py         keeps only people's logins
│   ├── features.py      one row of numbers per user per hour
│   ├── labels.py        marks the attacked user-hours
│   ├── slow_attack.py   the same attacks, by a patient attacker
│   ├── models/          rule, iforest
│   ├── evaluate.py      how many attacks each detector catches
│   ├── evaluate_slow.py how much waiting helps the attacker
│   ├── missed.py        why attacks were missed
│   ├── plots.py         figures and results table
│   ├── edge.py          size and speed on a laptop
│   ├── demo.py          shows the alerts of one day
│   └── export_app.py    writes the data files for the app
├── app/                 the app: open index.html
├── results/             scores, tables, figures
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

```bash
python -m src.evaluate --final        # final test: main results
python -m src.evaluate_slow --final   # final test: slow attackers
python -m src.missed                  # why attacks were missed
python -m src.plots --final           # figures
python -m src.demo --day 12 --final   # the alerts of one day
python -m src.export_app              # data files for the app (they are already in the repository)
```

Single steps can also be run alone: `python -m src.load`, `python -m src.features`, `python -m src.slow_attack`.
If reading the logins is interrupted, start it again. Finished days are skipped.

## Limitations

- An attacker who only uses computers the account already used looks normal to both detectors.
- All red-team logins come from a small number of computers, so results may look better than they would elsewhere.
- The slow attacks are made by us by moving real attack logins to later times. A real patient attacker may behave differently.
- The data comes from one organisation, so the model must be retrained for another.

## Ethics

Defence only. The dataset is public and de-identified. No attempt is made to identify users, and no real system is accessed.
