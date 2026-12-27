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
| `auth_type` | str | NTLM, Kerberos, Negotiate, ... |
| `logon_type` | str | Network, Interactive, RemoteInteractive, ... |
| `auth_orientation` | str | LogOn, TGS or TGT |
| `outcome` | str | Success or failure |

## 2. Feature file (owner: Harshit)

`data/processed/features_dayXX.parquet`: one row per user per hour.

| Column | Type | Meaning |
|---|---|---|
| `user` | str | Same as in the event file |
| `day` | int | `time // 86400` |
| `hour` | int | `time // 3600` (absolute hour since start) |
| `n_events` | int | Login events in this hour |
| `n_dst` | int | Distinct destination computers |
| `n_src` | int | Distinct source computers |
| `n_new_dst` | int | Destination computers this user never used before |
| `n_new_pairs` | int | (source → destination) pairs this user never used before |
| `n_new_dst_7d` | int | New destination computers in the last 7 days (catches slow attackers) |
| `n_new_dst_14d` | int | New destination computers in the last 14 days |
| `n_users_on_src` | int | Most users seen on any source computer this user used in this hour |
| `n_failed` | int | Failed logins |
| `fail_ratio` | float | `n_failed / n_events` |
| `n_logon_<type>` | int | One column per logon type (network, interactive, remoteinteractive, ...) |
| `n_auth_<type>` | int | One column per auth type (ntlm, kerberos, negotiate, ...) |

## 3. Label file (owner: Partner)

`data/processed/labels.parquet`

| Column | Type | Meaning |
|---|---|---|
| `user` | str | Same as in the event file |
| `day` | int | Same as above |
| `hour` | int | Same as above |
| `label` | int | 1 = at least one red-team event in this user-hour, 0 = normal |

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
