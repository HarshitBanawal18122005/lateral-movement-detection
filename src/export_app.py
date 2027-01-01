"""Write the data files for the app in app/ (open app/index.html to see it).

    python -m src.export_app

The app only shows results that this project has already calculated. This script
collects them for days 8 to 29: the alerts of both detectors, every attacked
user-hour, and the logins behind each of them. The alerts of the source detector
(src/models/source.py) are added with everything their computer did on that day.
It changes nothing in the detectors. The counts are compared with the feature
files and with the saved alerts, and the script stops if a single one is different.
"""
import json

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

from src import config
from src.evaluate import KEYS, rank_in_day
from src.evaluate_source import attack_logins
from src.features import MANY, Past, first_uses, same_person, to_events
from src.models.iforest import VERSIONS
from src.models.source import DAY, SourceDetector, read_logins

APP_DATA = config.ROOT / "app" / "data"
DAYS = config.VAL_DAYS + config.TEST_DAYS
MODELS = ["rule", "iforest"]
LISTED = max(config.ALERT_BUDGETS)      # alerts per day and detector
MIN_ROWS = 12                           # if fewer computers were new, fill up with familiar ones
MAX_LOGINS = 40                         # per computer in one hour
# the only four source computers in redteam.txt.gz; shown in the app, never used by a detector
RED_TEAM = ["C17693", "C18025", "C19932", "C22409"]
FAMILIAR, NEW, FAMILIAR_ATTACK = 0, 1, 2


def write_js(name: str, target: str, value) -> None:
    """A .js file instead of .json, because a page opened by double-click may not read .json files."""
    text = json.dumps(value, separators=(",", ":"))
    (APP_DATA / name).write_text(f"{target}={text};\n", encoding="utf-8")


def read_events(day: int, past: Past) -> pd.DataFrame:
    """The logins of one day with numbers for names, as in features.py, plus the time and the outcome."""
    columns = ["time", "user", "src_computer", "dst_computer", "logon_type", "auth_type", "outcome"]
    table = pq.read_table(config.events_file(day), columns=columns, read_dictionary=columns[1:])
    names = table.unify_dictionaries().to_pandas()
    events = to_events(names.assign(user=same_person(names["user"])), past)
    return events.assign(second=names["time"].to_numpy() % config.SECONDS_PER_HOUR)


def listed_hours(day: int, labels: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """The top alerts of both detectors and every attacked user-hour, ranked like demo.py."""
    features = pd.read_parquet(config.features_file(day))
    table = features
    for model in MODELS:
        scores = pd.read_parquet(config.scores_file(model), columns=[*KEYS, "score"], filters=[("day", "==", day)])
        ranked = scores.merge(features[KEYS], on=KEYS)
        ranked[f"rank_{model}"] = rank_in_day(ranked, config.SEEDS[0]).astype(int)
        table = table.merge(ranked.rename(columns={"score": f"score_{model}"}), on=KEYS)
    table = table.merge(labels, on=KEYS, how="left")
    table["label"] = table["label"].fillna(0).astype(int)

    cut_off = {model: [round(float(s), 6) for s in table.nsmallest(LISTED, f"rank_{model}")[f"score_{model}"]]
               for model in MODELS}
    # equal scores are ranked in random order, so the app needs to know how many share each score
    cut_off["ties"] = table["score_rule"].round(6).value_counts().reindex(cut_off["rule"]).astype(int).tolist()
    keep = (table["rank_rule"] <= LISTED) | (table["rank_iforest"] <= LISTED) | (table["label"] == 1)
    return table[keep].reset_index(drop=True), cut_off


def logins_of(rows: pd.DataFrame, new: set, people: pd.Series, attackers: set) -> list:
    """One entry per computer: [computer, people before, kind, [[second, worked, from], ...], number of logins].

    All new computers are kept. In an attacked hour, so are the familiar ones the attacker used.
    """
    entries = []
    for dst, part in rows.groupby("dst", sort=False):
        part = part.sort_values("second", kind="stable")
        logins = [[int(s), int(not failed), int(src)] for s, failed, src
                  in zip(part["second"], part["failed"], part["src"])]
        kind = NEW if dst in new else FAMILIAR
        if kind == FAMILIAR and attackers & set(part["src"]):
            kind = FAMILIAR_ATTACK
            logins = [login for login in logins if login[2] in attackers]
        entries.append([int(dst), int(people.get(dst, 0)), kind, logins[:MAX_LOGINS], len(part)])
    kept = [e for e in entries if e[2] != FAMILIAR]
    familiar = sorted((e for e in entries if e[2] == FAMILIAR), key=lambda e: (e[1], e[3][0][0]))
    kept += familiar[:max(0, MIN_ROWS - sum(e[2] == NEW for e in entries))]
    return sorted(kept, key=lambda e: (e[3][0][0], e[0]))


def export_day(day: int, events: pd.DataFrame, new_dst: pd.DataFrame, people: pd.Series,
               past: Past, labels: pd.DataFrame) -> dict:
    """Everything the app shows about one day."""
    hours, cut_off = listed_hours(day, labels)
    numbers = hours["user"].map(past.users)
    wanted = events[events["user"].isin(numbers)]
    groups = dict(tuple(wanted.groupby(["user", "hour"])))
    new_in = new_dst.groupby(["user", "hour"])["dst"].agg(set).to_dict()

    features = pd.read_parquet(config.features_file(day), columns=["user", "hour", "n_dst", "n_new_dst"])
    features = features[features["user"].isin(set(hours["user"]))]
    red_team = {past.computers[name] for name in RED_TEAM if name in past.computers}
    strips = {user: part.set_index("hour")[["n_dst", "n_new_dst"]] for user, part in features.groupby("user")}

    listed = []
    for number, (_, row) in zip(numbers, hours.iterrows()):
        key = (number, row["hour"])
        new = new_in.get(key, set())
        rare = sum(people.get(dst, 0) < config.RARE_USERS for dst in new)
        if len(new) != row["n_new_dst"] or rare != row["n_new_rare_dst"] or len(groups[key]) != row["n_events"]:
            raise SystemExit(f"Day {day}: {row['user']} hour {row['hour']} does not match the feature file")
        strip = strips[row["user"]].reindex(range(day * 24, day * 24 + 24), fill_value=0)
        listed.append({
            "user": row["user"], "hour": int(row["hour"]) % 24, "real": int(row["label"]),
            "rank": [int(row[f"rank_{m}"]) for m in MODELS],
            "score": [round(float(row[f"score_{m}"]), 6) for m in MODELS],
            "logins": int(row["n_events"]), "failed": int(row["n_failed"]), "dst": int(row["n_dst"]),
            "new": int(row["n_new_dst"]), "rare": int(row["n_new_rare_dst"]),
            "forest": [int(row[column]) for column in VERSIONS["iforest"]],
            "day": strip.to_numpy().astype(int).tolist(),
            "rows": logins_of(groups[key], new, people, red_team if row["label"] else set()),
        })
    return {"day": day, "userHours": int(pq.read_metadata(config.features_file(day)).num_rows),
            "logins": len(events), "attacks": int((labels["day"] == day).sum()), "scores": cut_off, "hours": listed}


def export_sources(past: Past) -> dict:
    """For each day: the alerts of the source detector, and the attacker's computers it missed."""
    saved = pd.read_csv(config.SOURCE_ALERTS_FILE)
    red = attack_logins(range(DAYS[-1] + 1))
    detector, history, content = SourceDetector(), {}, {}
    number = past.computers.get
    watched = {name: [] for name in saved["computer"].unique()}      # every new and rare computer they reached, for the False alarm button
    for day in range(DAYS[-1] + 1):
        alerts, links = [], {}
        for time, account, source, computer, ntlm in read_logins(day).itertuples(index=False, name=None):
            new = ntlm and source != computer and (source, computer) not in detector.known
            before = 0 if time // DAY != detector.day else detector.today[source]
            alert = detector.login(time, account, source, computer, ntlm)
            if source in watched and detector.today[source] > before:
                watched[source].append([time, account, number(computer)])
            if alert:
                alerts.append(alert)
            if new or ntlm and computer in links.get(source, {}):
                links.setdefault(source, {}).setdefault(computer, [time, 0])[1] += 1
        for source, count in detector.today.items():
            history.setdefault(source, {})[day] = count
        same = saved[saved["day"] == day]
        if [(a.time, a.computer, a.count) for a in alerts] != list(zip(same["time"], same["computer"], same["count"])):
            raise SystemExit(f"Day {day}: the alerts are not the ones in {config.SOURCE_ALERTS_FILE}")
        if day not in DAYS:
            continue

        attacks = red[red["day"] == day]
        found = {alert.computer: alert for alert in alerts}
        listed = []
        others = [name for name in watched if name in links and name not in found]      # no alert now, but a mark can change that
        for source in [*found, *sorted({*attacks["src_computer"], *others} - set(found))]:
            alert, mine = found.get(source), attacks[attacks["src_computer"] == source]
            rows = [[number(computer), detector.people[computer], NEW, [[round(time % DAY / 24, 2), 1, number(source)]], n]
                    for computer, (time, n) in links.get(source, {}).items()]
            reached = {row[0] for row in rows}
            for computer, first in mine.groupby("dst_computer")["time"].min().items():
                if number(computer) not in reached:         # the attacker went where this computer had been before
                    rows.append([number(computer), detector.people[computer], FAMILIAR_ATTACK,
                                 [[round(first % DAY / 24, 2), 1, number(source)]], 1])
            listed.append({
                "src": number(source), "user": source, "time": alert.time % DAY if alert else -1,
                "count": alert.count if alert else len(detector.recent[source]),
                "usual": alert.usual if alert else detector.usual[source],
                "accounts": alert.accounts if alert else [], "reached": [number(c) for _, _, c in alert.reached] if alert else [],
                "real": int(len(mine) > 0), "attackLogins": len(mine), "attackAccounts": int(mine["user"].nunique()),
                "attackTimes": sorted((mine["time"] % DAY).tolist()) if source in watched else [],
                "attackAfter": int((mine["time"] > alert.time).sum()) if alert else 0,
                "days": [history.get(source, {}).get(d, 0) for d in range(1, day + 1)],
                "rows": sorted(rows, key=lambda row: row[3][0][0]),
            })
        content[day] = listed
    write_js("watched.js", "DATA.watched", {"limit": detector.limit, "memory": detector.memory, "warmup": config.WARMUP_DAYS, "visits": watched})
    return content


def export_results() -> None:
    """The final tables, exactly as evaluate.py and evaluate_slow.py saved them."""
    tables = {name: pd.read_csv(config.RESULTS / f"{name}.csv") for name in
              ("metrics_test", "metrics_test_by_day", "metrics_validation", "slow_attack", "missed_attacks",
               "source_test", "source_test_by_day", "source_marks_test")}
    for path in (config.RESULTS / f"{name}.csv" for name in tables):
        print(f"  {path.name}")
    records = {name: json.loads(table.to_json(orient="records", double_precision=6)) for name, table in tables.items()}
    write_js("results.js", "DATA.results", records)


def main() -> None:
    needed = [config.LABELS_FILE, config.SOURCE_ALERTS_FILE, *(config.scores_file(m) for m in MODELS), *(config.features_file(d) for d in DAYS)]
    missing = [str(path) for path in needed if not path.exists()]
    if missing:
        raise SystemExit("Missing files:\n" + "\n".join(missing))
    APP_DATA.mkdir(parents=True, exist_ok=True)
    print("Result tables")
    export_results()

    labels = pd.read_parquet(config.LABELS_FILE)
    past, seen, days, people_on = Past(), {}, {}, {}
    for day in range(DAYS[-1] + 1):
        events = read_events(day, past)
        for number in np.unique(events[["src", "dst"]].to_numpy()):
            seen.setdefault(int(number), day)
        new_dst = first_uses(events, "user_dst", past.first_dst)
        people = pd.Series(past.first_dst.index % MANY).value_counts()      # people per computer, before this day
        if day in DAYS:
            days[day] = export_day(day, events, new_dst, people, past, labels)
            people_on[day] = people
            print(f"Day {day}: {len(days[day]['hours'])} user-hours, all counts match", flush=True)
        past.first_dst = pd.concat([past.first_dst, pd.Series(0, index=new_dst["user_dst"].to_numpy())])

    sources = export_sources(past)
    print(f"Source detector: {sum(item['time'] >= 0 for day in sources.values() for item in day)} alerts, all match")

    names = list(past.computers)
    for day, content in days.items():
        content["sources"] = sources[day]
        content["people"] = people_on[day].reindex(range(len(names)), fill_value=0).astype(int).tolist()
        write_js(f"day{day:02d}.js", f"DATA.days[{day}]", content)
    write_js("computers.js", "DATA.computers", {
        "name": names, "firstDay": [seen[i] for i in range(len(names))],
        "people": days[DAYS[-1]]["people"], "redTeam": [names.index(name) for name in RED_TEAM]})
    size = sum(path.stat().st_size for path in APP_DATA.glob("*.js")) / 1e6
    print(f"\n{len(names):,} computers. Saved {size:.1f} MB to {APP_DATA}")


if __name__ == "__main__":
    main()
