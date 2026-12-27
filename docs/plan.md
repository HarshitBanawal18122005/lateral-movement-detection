# Task Plan

## Harshit (Windows laptop)
- [ ] Create the GitHub repository and add your partner
- [ ] Download `auth.txt.gz` and `redteam.txt.gz`
- [ ] `src/load.py`: read `auth.txt.gz` in chunks, keep the chosen days
- [ ] `src/clean.py`: remove machine and system accounts
- [ ] `src/features.py`: user-hour features with 7-day and 14-day history
- [ ] Share one day of features on Google Drive, then the rest
- [ ] `src/slow_attack.py`: spread the attack logins over more days
- [ ] `run_all.py`: run everything with one command, tested on this laptop
- [ ] Report: Dataset, Features, Method, Slow-attacker experiment

## Partner (MacBook)
- [ ] Install Python and Git, clone the repository
- [ ] Download only `redteam.txt.gz`
- [ ] Summarise it: attack days, number of users, number of events
- [ ] `src/labels.py`: create the label file
- [ ] `src/evaluate.py`: recall at each alert limit, precision, false alerts per day, PR-AUC, detection delay
- [ ] `src/models/rule.py`: first-time computer rule
- [ ] `src/models/iforest.py`: Isolation Forest
- [ ] Plots and results table (average of 3 runs)
- [ ] `src/demo.py`: show the top alerts for a chosen day
- [ ] Report: Problem, Threat model, Results, Limitations

## Together
- [ ] Agree on `docs/schema.md`
- [ ] Choose the training, validation and test days
- [ ] Review each other's code before merging
- [ ] Practise the final demo

## Optional
- [ ] Autoencoder as a third detector
