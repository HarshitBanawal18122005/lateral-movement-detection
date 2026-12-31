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

## Next level: from the first computer to the machine
- [x] `src/models/source.py`: find the hacked computer (built after the final test)
- [x] App: alerts of the hacked computer, with a list of what to do now
- [x] `src/machines.py`: do the orders and readings of a machine fit together?
- [x] App: Machines page
- [ ] Ask the cyber lab: one network? Windows or Linux? separate accounts? may we read the login records?
- [ ] Read live logins from the lab computers
- [ ] Join both parts into one alert, and test the whole path in the lab with the supervisor

## Optional
- [ ] Autoencoder as a third detector
