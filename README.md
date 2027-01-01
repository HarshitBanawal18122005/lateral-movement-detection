# CO2: Spot the Lateral-Movement Login

Cyberlab Student Project Guide, Corporate Office sector. Level: Harder. Type: Detect.

By Harshit Banawal and Palak Singh.

## Goal

After stealing one account, an attacker logs in to other computers to reach a target. The password is correct, so each login looks normal. This project ranks the most unusual users each day and measures how many red-team logins appear in a fixed number of daily alerts.

**Main question: how slow must an attacker be to avoid detection?**

## The app

Open `app/index.html` with a double-click. It needs no installation, no terminal and no internet.

- **City or My lab:** the switch at the top right. My lab is a 3D model of our cyber lab, built from our videos of it. Click a building to fly to it, drag to turn the table, scroll to zoom. Choose where the attacker starts, which machine it wants to break, and how it moves: in a hurry, patiently (one computer every two days) or without NTLM. Switch the trap computer on or off, then press play. At the alert you decide: disconnect the computer, or do nothing and watch the machine fail. The trap is our idea, it does not stand in the real lab. This attack is an example. The lab has not given us its login records, so the logins are made up, and the limit of 4 new computers still has to be tested there. The names of some computers are our own as well.
- **Play demo:** on the page My lab it presents the lab in about a minute and a half: a tour, a fast attack, a patient one, and the trap. On all other pages the app presents itself in about three minutes: a flight through the city, one attack, the evidence, the slider test, the results, the second detector and the machines. The key D starts it too, Space pauses it, Escape stops it. `app/index.html?demo` starts it at once.
- **Alerts:** the network as a city. Every building is a computer, and the more people use it, the taller it is. The design of a building, its windows, the trees and the cars have no meaning. Drag to turn the city, scroll to zoom, and click a building to fly to it. Press play to watch one hour, then open the evidence to see every login and how the score was calculated. "Show the real attacks" reveals which alerts were right, and what was missed.
- **Hacked computer:** choose it in the detector list. One alert is one computer on one day. It shows everywhere its logins went, the time of the alert, and a list of what to do now. If the alert was normal work, press "False alarm": this computer then needs 4 more new computers for its next alert. The browser remembers it until you press Clear.
- **Live:** the alerts while they happen. It needs one command in the terminal, see [Live mode](#live-mode).
- **Try an attack:** be the attacker. Choose how many computers to reach and how long to wait, and see if the rule raises an alert.
- **Machines:** the check of a boiler, a turbine and a water plant.
- **Results:** the final test, and the second detector next to it.

The app measures how fast your graphics card is and lowers the sharpness if it has to. If the city is slow, turn on graphics acceleration in the settings of the browser and restart it. `app/index.html?speed` shows the pictures per second. My lab draws at most 72 pictures a second, and 30 when nobody touches it, so that the laptop stays cool.

The app shows results that this project has already calculated, for days 8 to 29. Only the page Live watches logins while they happen. Scores that are equal are put in random order, so the app shows the first of the three runs, the same one as `src/demo.py`. The Results page shows the averages.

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

## The second detector: which computer is hacked?

The rule asks if one **account** reaches many new computers. The second detector (`src/models/source.py`) asks if one **computer** does, with any account. It counts the new and rare computers it reached with NTLM in the last 7 days, and gives an alert when that is at least 4 more than on its busiest day before. NTLM is the old login type that accepts a stolen password hash. All known attack logins used it, but only about 6% of all logins do. It reads one login at a time, so [live mode](#live-mode) uses the same code.

**It was built after the final test above.** Its settings come from days 4 to 11 only. Each version was run once on days 12 to 29. Still, this is not a blind test, because we already knew the old results of these days, and that the attackers used NTLM.

| Days 12 to 29 | Rule | First version (all logins, limit 10) | Now (NTLM, limit 4) |
|---|---|---|---|
| Attacked user-hours found, of 175 | 20.3 | 100 | **116** |
| Attacked accounts found, of 85 | 14.3 | 48 | **56** |
| Alerts | 50 a day | 34 in 18 days | **9 in 18 days** |
| Right alerts | 2.3% | 2 of 34 (6%) | **3 of 9 (33%)** |

One alert means something different for the two. For the rule it is one account in one hour. Here it is one computer on one day, and an attacked hour counts as found if its computer got an alert on that day.

- **One alert could stop most of the attack.** If C17693 is disconnected at its first alert (day 12, 9:19), 344 of the 387 attack logins can no longer come from there.
- **A slow attacker needs more patience.** On a normally quiet computer, one new computer every 36 hours is still noticed. One every two days is not.
- **Marking false alarms halves them.** With a team that marks every false alert at once, 3 false alerts are left instead of 6, and the same attacks are found at the same times (`results/source_marks_test.csv`). A mark raises the limit of this one computer by 4. It never switches its alerts off, because an attacker could take over this computer too. We chose this rule before we ran it on days 12 to 29; the practice days could not help, because no computer gave two false alerts there.
- **Small attacks stay hidden.** Everything it found came from one computer on days 12, 13 and 15. It gave no alert for the two other attacking computers.
- **An attacker without NTLM stays hidden.** With another login type, such as a stolen Kerberos ticket, this detector sees nothing. The trap below does.

## Machines

If an attacker reaches the computer of a machine, the orders and readings of that machine stop fitting together. `src/machines.py` learns from normal days how every number follows from the others, and gives an alert when the error is more than twice the largest normal one.

| Test files 3 to 5 of HAI 21.03, 2.8 days | This check | Simple range check |
|---|---|---|
| Attacks found, of 25 | 25 | 24 |
| False alerts | 1 | 2 |

The simple check is almost as good, so these attacks are easy to see.

**Is the machine broken, or attacked?** The check alone cannot tell. `src/models/joined.py` looks at who logged in to the computer of the machine in the last 7 days. A computer that had never done so before, or one that has an alert, makes it an attack. Otherwise it is probably a fault. So one new login, far below the limit of 4, is enough together with a strange machine.

The logins and the machines come from two different datasets, because we know of no public one that has both. The two parts are tested separately, and the whole path from the first computer to the machine is not tested yet.

## The trap

A spare computer that nobody needs, and an account without an owner (`src/models/trap.py`). Normal work never touches them, so one login is enough for an alert, on any day and with any login type, even if it fails. This closes gaps of the second detector: patient attackers, attackers without NTLM, attacks during the first four days, and, with the trap account, attackers who stay on familiar computers.

It only works if the attacker touches it. If the attacker picks computers in random order, this is the chance (`python -m src.evaluate_trap`, a calculation, not a test):

| Trap computers | Touched before the target, in a network with one target |
|---|---|
| 1 | 50% |
| 3 | 75% |
| 9 | 90% |

In a network as large as Los Alamos (11,890 computers), 100 traps would have been touched by the largest attack with a chance of 73%, and by the two small ones with 6% or less. So the trap is good for a lab, and small attacks in a large network stay hidden.

## Live mode

```bash
python -m src.live --example              # a made-up hour in our lab, in one minute: all alerts appear
python -m src.live --replay 12            # day 12 of Los Alamos, 600 times faster (needs data/processed)
python -m src.live --file logins.csv      # a file to which another program adds logins
python -m src.live                        # this Windows computer, in a terminal opened as administrator
python -m src.live --log ForwardedEvents  # all Windows computers that send their logins to this one
```

It opens the app at http://127.0.0.1:8000, page Live. Only this computer can open it, and nothing is sent anywhere. Add `--trap SPARE-PC` and `--trap-account backup-admin` for the trap, and `--allow SCANNER` for a computer that visits all others, like a virus scanner.

- At the start it learns from what is already in the log. The second detector needs 4 days of it, the trap works at once.
- It reads the Windows events 4624 (login) and 4625 (failed login), and gives an alert for 1102, when somebody deletes the log.
- A replay of day 12 gives the same alerts at the same times as the test: C17693 at 9:19 and C4313 at 15:50.
- **Not tested yet:** a real Windows log with logins from other computers, and the readings of real machines. The reading of Windows events is checked with events that we wrote ourselves.
- Use it only on computers that are yours, or with permission of the lab.

To watch the whole lab, one Windows computer must collect the logins of all others. The lab administrator can set this up with Windows Event Forwarding.

## Dataset

Los Alamos National Laboratory, *Comprehensive, Multi-Source Cyber-Security Events* (Kent, 2015): https://csr.lanl.gov/data/cyber1/

- `auth.txt.gz` (7.2 GB): login events, used for features
- `redteam.txt.gz` (4.8 KB): known attack logins, used only for labels

Machines: *HAI 21.03*, a test plant with a boiler, a turbine and a water-treatment process (CC BY-SA 4.0): https://github.com/icsdataset/hai. `python get_machine_data.py` downloads it to `data/raw/hai/` (120 MB).

Put the two login files in `data/raw/`. Data files are never committed to Git. Do not unzip `auth.txt.gz`; the code reads it directly.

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
│   ├── models/          rule, iforest, source (which computer is hacked?), trap, joined
│   ├── evaluate.py      how many attacks each detector catches
│   ├── evaluate_slow.py how much waiting helps the attacker
│   ├── evaluate_source.py  the same questions for the second detector
│   ├── evaluate_trap.py how many traps a network needs
│   ├── live.py          live mode
│   ├── machines.py      do the readings of a machine fit together?
│   ├── missed.py        why attacks were missed
│   ├── plots.py         figures and results table
│   ├── edge.py          size and speed on a laptop
│   ├── demo.py          shows the alerts of one day
│   ├── export_app.py    writes the data files for the app
│   └── export_machines.py  the same for the Machines page
├── tests/               checks: python -m unittest tests.test_source tests.test_trap tests.test_live
├── get_machine_data.py  downloads the machine data
├── app/                 the app: open index.html
├── lab3d/               source of the 3D lab (npm install, npm run build)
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
python -m src.models.source --final   # second detector: its alerts
python -m src.evaluate_source --final # second detector: results
python get_machine_data.py            # machines: download the data once
python -m src.machines --final        # machines: results
python -m unittest tests.test_source  # checks of the second detector
python -m src.export_machines         # data file for the Machines page
python -m src.export_app              # data files for the app (they are already in the repository)
```

Single steps can also be run alone: `python -m src.load`, `python -m src.features`, `python -m src.slow_attack`.
If reading the logins is interrupted, start it again. Finished days are skipped.

## Limitations

- An attacker who only uses computers the account already used looks normal to the rule and Isolation Forest.
- A caught hour is not always caught for the right reason. In about 3 of the 20 hours the rule caught, the new computers came from the account's own work, not from the attacker.
- All red-team logins come from a small number of computers, so results may look better than they would elsewhere.
- The slow attacks are made by us by moving real attack logins to later times. A real patient attacker may behave differently.
- The data comes from one organisation, so the model must be retrained for another.

## Ethics

Defence only. The dataset is public and de-identified. No attempt is made to identify users, and no real system is accessed.
