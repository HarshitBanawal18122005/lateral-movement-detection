"""Write the data files for the app in app/ (open app/index.html to see it).

    python -m src.export_app

The app only shows results that this project has already calculated. This script
collects them for days 8 to 29: the alerts of both detectors, every attacked
user-hour, and the logins behind each of them. It changes nothing in the
detectors. The counts are compared with the feature files, and the script stops
if a single one is different.
"""
import json

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

from src import config
from src.evaluate import KEYS, rank_in_day
from src.features import MANY, Past, first_uses, same_person, to_events
from src.models.iforest import VERSIONS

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


def export_results() -> None:
    """The final tables, exactly as evaluate.py and evaluate_slow.py saved them."""
    tables = {name: pd.read_csv(config.RESULTS / f"{name}.csv") for name in
              ("metrics_test", "metrics_test_by_day", "metrics_validation", "slow_attack", "missed_attacks")}
    for path in (config.RESULTS / f"{name}.csv" for name in tables):
        print(f"  {path.name}")
    records = {name: json.loads(table.to_json(orient="records", double_precision=6)) for name, table in tables.items()}
    write_js("results.js", "DATA.results", records)


def main() -> None:
    needed = [config.LABELS_FILE, *(config.scores_file(m) for m in MODELS), *(config.features_file(d) for d in DAYS)]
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

    names = list(past.computers)
    for day, content in days.items():
        content["people"] = people_on[day].reindex(range(len(names)), fill_value=0).astype(int).tolist()
        write_js(f"day{day:02d}.js", f"DATA.days[{day}]", content)
    write_js("computers.js", "DATA.computers", {
        "name": names, "firstDay": [seen[i] for i in range(len(names))],
        "people": days[DAYS[-1]]["people"], "redTeam": [names.index(name) for name in RED_TEAM]})
    size = sum(path.stat().st_size for path in APP_DATA.glob("*.js")) / 1e6
    print(f"\n{len(names):,} computers. Saved {size:.1f} MB to {APP_DATA}")


if __name__ == "__main__":
    main()
