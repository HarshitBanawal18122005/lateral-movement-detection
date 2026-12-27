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
- [ ] Final run, when both detectors are finished: `python -m src.evaluate --final`, then `python -m src.evaluate_slow --final`
- [ ] Report: Dataset, Features, Method, Slow-attacker experiment (drafted, real numbers still missing)
- [x] Create the GitHub repository and add your partner
- [x] Share the feature files

## Partner (MacBook)
- [ ] Install Python and Git, clone the repository
- [ ] Download only `redteam.txt.gz`
- [ ] Summarise it: attack days, number of users, number of events
- [ ] `src/labels.py`: create the label file
- [ ] `src/evaluate.py`: recall at each alert limit, precision, false alerts per day, PR-AUC, detection delay
- [ ] `src/models/rule.py`: first-time computer rule
- [ ] `src/models/iforest.py`: Isolation Forest
- [ ] Plots and results table (average of 3 runs)
- [ ] Extra test: the same results without the column `n_users_on_src`
- [ ] `src/demo.py`: show the top alerts for a chosen day
- [ ] Report: Problem, Threat model, Results, Limitations

## Together
- [ ] Agree on `docs/schema.md`
- [ ] Choose the training, validation and test days
- [ ] Review each other's code before merging
- [ ] Practise the final demo

## Optional
- [ ] Autoencoder as a third detector
