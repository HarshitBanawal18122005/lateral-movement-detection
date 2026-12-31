# Task Plan

## Harshit (Windows laptop)
Code (written and tested on made-up data):
- [x] `src/load.py`: read `auth.txt.gz` in pieces, one file per day
- [x] `src/clean.py`: keep only people's logins
- [x] `src/features.py`: one row per user per hour, with 7-day and 14-day history
- [x] `src/slow_attack.py`: the same attacks with a pause between two computers
- [x] `src/evaluate_slow.py`: how slow an attacker must be to avoid detection
- [x] `run_all.py`: run everything with one command

Still to do:
- [x] Download `redteam.txt.gz`
- [x] Download `auth.txt.gz`
- [x] Run everything on the real data and check the numbers
- [x] Final run, when both detectors are finished: `python -m src.evaluate --final`, then `python -m src.evaluate_slow --final`
- [x] Report: Dataset, Features, Method, Slow-attacker experiment
- [x] Create the GitHub repository and add your partner
- [x] Share the feature files

## Partner (MacBook)
- [x] Install Python and Git, clone the repository
- [x] Download only `redteam.txt.gz`
- [x] Summarise it: attack days, number of users, number of events
- [x] `src/labels.py`: create the label file
- [x] `src/evaluate.py`: recall at each alert limit, precision, false alerts per day, PR-AUC, detection delay
- [x] `src/models/rule.py`: first-time computer rule
- [x] `src/models/iforest.py`: Isolation Forest
- [x] Plots and results table (average of 3 runs)
- [x] Extra test: the same results without the column `n_users_on_src`
- [x] `src/demo.py`: show the top alerts for a chosen day
- [x] Report: Problem, Threat model, Results, Limitations

## Together
- [x] Agree on `docs/schema.md`
- [x] Choose the training, validation and test days
- [ ] Review each other's code before merging
- [x] The app in `app/`: city, evidence, try an attack, results
- [ ] Practise the final demo with the app

## Optional
- [ ] Autoencoder as a third detector
