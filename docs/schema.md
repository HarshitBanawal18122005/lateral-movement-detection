# Shared Data Format

Both team members follow this format so every script works with every other script.
Change this file only after agreeing together.

## 1. Event file (owner: Harshit)

`data/processed/events_dayXX.parquet`: one row per login, written by `src/load.py`.

| Column | Type | Meaning |
|---|---|---|
| `time` | int | Seconds since the start of the data |
| `user` | str | Person who logged in, e.g. `U748@DOM1`. This is the source user, or the destination user when the source is a computer account |
| `src_computer` | str | Computer the login came from |
| `dst_computer` | str | Computer that was logged in to |
| `auth_type` | str | Kerberos, NTLM, Negotiate, ... (`?` = unknown) |
| `logon_type` | str | Network, Interactive, RemoteInteractive, ... (`?` = unknown) |
| `auth_orientation` | str | LogOn, TGS or TGT |
| `outcome` | str | Success or Fail |

## 2. Feature file (owner: Harshit)

`data/processed/features_dayXX.parquet`: one row per user per active hour, written by `src/features.py`.

Days 0 to 3 are a warm-up. They only teach us which computers each user normally uses, so there is no file for them.
"New" means the user has never used that computer before.

| Column | Type | Meaning |
|---|---|---|
| `user` | str | Same as in the event file, but `U415@?` (no domain) is counted as `U415@DOM1` |
| `day` | int | `time // 86400` |
| `hour` | int | `time // 3600` (hours since the start of the data) |
| `n_events` | int | Logins in this hour |
| `n_dst` | int | Different destination computers |
| `n_src` | int | Different source computers |
| `n_failed` | int | Failed logins |
| `fail_ratio` | float | `n_failed / n_events` |
| `dst_vs_usual` | float | `n_dst` divided by this user's usual number per active hour (1 = as usual) |
| `n_new_dst` | int | New destination computers |
| `n_new_src` | int | New source computers |
| `n_new_pairs` | int | New source → destination pairs |
| `n_new_rare_dst` | int | New destination computers that fewer than 10 people had used before |
| `n_new_src_to_new_dst` | int | New destination computers reached from a source computer the user first used in the last 7 days |
| `n_users_on_src` | int | Most people seen on any source computer this user used in this hour |
| `avg_new_dst_7d` | float | New destination computers per day, averaged over the last 7 days |
| `avg_new_dst_14d` | float | Same, over the last 14 days |
| `avg_new_src_7d` | float | New source computers per day, averaged over the last 7 days |
| `n_logon_<type>` | int | Logins per logon type: `network`, `interactive`, `remoteinteractive`, `batch`, `service`, `unlock`, `newcredentials`, `unknown`, `other` |
| `n_auth_<type>` | int | Logins per authentication type: `kerberos`, `ntlm` (also written as `MICROSOFT_AUTHENTICATION_PACKAGE...`), `negotiate`, `unknown`, `other` |

### Slow-attacker versions

`src/slow_attack.py` writes one folder per waiting time, for example `data/processed/slow_024h/` for an attacker who waits 24 hours between two computers. Test days only.

- `features_dayXX.parquet`: same columns as above
- `labels.parquet`: same columns as the label file below
- `attacks.parquet`: every attack login with its new time, day and hour

## 3. Label file (owner: Partner)

`data/processed/labels.parquet`: one row per user-hour with at least one red-team login. Every user-hour that is not listed is normal.

| Column | Type | Meaning |
|---|---|---|
| `user` | str | Same as in the event file |
| `day` | int | Same as above |
| `hour` | int | Same as above |
| `label` | int | Always 1 |

## 4. Score file (every model)

`results/scores_<model>.parquet` where `<model>` is `rule` or `iforest`.

| Column | Type | Meaning |
|---|---|---|
| `user` | str | Same as in the event file |
| `day` | int | Same as above |
| `hour` | int | Same as above |
| `score` | float | Higher = more suspicious |

## Rules

- Never use a user name or computer name as a model input. Researchers found that all red-team logins come from only four computers, so a model could simply memorise them.
- Report results with and without `n_users_on_src`, because it may benefit from that same bias.
- Join files on `user`, `day` and `hour`.
- Users are compared in the exact form `U748@DOM1`.
- All paths come from `src/config.py`.
