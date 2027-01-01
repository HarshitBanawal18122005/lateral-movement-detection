"""Live mode: read logins while they happen, and show the alerts in the app.

    python -m src.live --example              a made-up hour in our lab, played in one minute
    python -m src.live --replay 12            day 12 of the Los Alamos logins, 600 times faster
    python -m src.live --file logins.csv      a file to which another program adds logins
    python -m src.live                        this Windows computer (open the terminal as administrator)
    python -m src.live --log ForwardedEvents  all Windows computers that send their logins to this one

    --trap SPARE-PC --trap-account backup-admin       the trap, see src/models/trap.py
    --allow SCANNER                                   a computer that may touch the trap

It opens the page Live of the app at http://127.0.0.1:8000. Only this computer can open it,
and nothing is sent anywhere. Use it only on computers that are yours, or with permission.

Columns of the file: time, account, source, computer, type. Time is a date like
2027-01-01 09:14:00 or a number of seconds. A failed login has FAILED in a sixth column,
`worked`. A line with the type MACHINE says that the machine check gave an alert for the
machine of this computer.

At the start it reads everything that is already in the log, to learn what is normal. The
hacked-computer detector needs 4 days for that. The trap works from the first minute.
"""
import argparse
import csv
import io
import json
import re
import subprocess
import threading
import time as clock
import webbrowser
import xml.etree.ElementTree as ElementTree
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from src import config
from src.models.joined import JoinedCheck
from src.models.source import DAY, SourceDetector
from src.models.trap import TrapDetector

APP, MARKS = config.ROOT / "app", config.ROOT / "data" / "live_marks.json"
EPOCH = datetime(1970, 1, 1)
HISTORY = 50            # alerts that the page keeps
MOVES = {"3", "8", "10"}    # Windows login types that come from another computer: network (also as clear text), remote desktop


@dataclass
class Event:
    time: int               # seconds, local time
    account: str
    source: str
    computer: str
    ntlm: bool = True
    worked: bool = True
    kind: str = "login"     # or: machine (the machine check gave an alert), cleared (login records were deleted)


# ---------- What the page shows ----------
def when(time) -> str:
    if time < 1000 * DAY:                                       # a dataset that only counts days
        return f"Day {time // DAY}, {time % DAY // 3600}:{time % 3600 // 60:02d}"
    date = EPOCH + timedelta(seconds=int(time))
    return f"{date.day} {date:%b}, {date.hour}:{date:%M}"


def length(seconds) -> str:
    for size, word in ((DAY, "day"), (3600, "hour"), (60, "minute")):
        if seconds >= size:
            count = round(seconds / size)
            return f"{count} {word}{'s' * (count != 1)}"
    return "less than a minute"


def names(values, most=6) -> str:
    values = list(dict.fromkeys(values))
    if len(values) > most:
        values = [*values[:most], f"{len(values) - most} more"]
    return " and ".join([", ".join(values[:-1]), values[-1]] if len(values) > 1 else values)


class Watcher:
    """All detectors together. Feed it events, ask for the state."""

    def __init__(self, name, traps=(), trap_accounts=(), allowed=(), marks: Path | None = None):
        self.name, self.traps, self.marks_file = name, [*traps, *trap_accounts], marks
        self.source, self.trap, self.joined = SourceDetector(), TrapDetector(traps, trap_accounts, allowed), JoinedCheck()
        self.alerts, self.last = deque(maxlen=HISTORY), deque(maxlen=14)
        self.now = self.logins = self.number = 0
        self.finished, self.problem = False, ""
        self.lock = threading.Lock()
        if marks and marks.exists():
            self.source.marks.update(json.loads(marks.read_text(encoding="utf-8")))

    def _alert(self, kind, time, computer, title, text, todo):
        self.number += 1
        self.alerts.appendleft({"id": self.number, "kind": kind, "computer": computer, "when": when(time), "title": title,
                                "text": text, "todo": todo, "marked": False})

    def feed(self, event: Event) -> None:
        with self.lock:
            # records of several computers can arrive in the wrong order, and the detectors need the right one
            self.now = time = max(self.now, int(event.time))
            if event.kind == "machine":
                self._machine(time, event.computer)
            elif event.kind == "cleared":
                self._alert("cleared", time, event.computer, f"Login records deleted on {event.computer}",
                            f"The account {event.account} deleted them. Attackers do this to hide what they did.",
                            [f"Ask {event.account} whether this was planned.", f"If not, disconnect {event.computer} from the network."])
            else:
                self._login(time, event)

    def _login(self, time, event):
        account, source, computer = event.account, event.source, event.computer
        self.logins += 1
        new = source != computer and (source, computer) not in self.source.known
        self.last.appendleft({"when": when(time), "account": account, "source": source, "computer": computer,
                              "type": "NTLM" if event.ntlm else "other", "new": new, "worked": event.worked})
        if event.worked:
            self.joined.login(time, account, source, computer)
        login = (time, account, source, computer, event.ntlm, event.worked)
        if found := self.source.login(*login):
            self.joined.hacked(time, source)
            reached = names(visit[2] for visit in found.reached)
            self._alert("hacked", time, source, f"{source} may be hacked",
                        f"It logged in to {found.count} computers in 7 days that it had never used: {reached}."
                        + (f" On its busiest day before, there were {found.usual}." if found.usual else ""),
                        [f"Disconnect {source} from the network. Do not switch it off.", f"Lock {names(found.accounts)} and set new passwords.",
                         f"Check {reached}."])
        if found := self.trap.login(*login):
            self.joined.hacked(time, source)
            place = f"the trap account {found.trap}" if found.trap == account else f"the trap computer {found.trap}"
            self._alert("trap", time, source, f"{source} touched the trap",
                        f"Somebody used {place}{' with the account ' + account if found.trap != account else ' on ' + computer}"
                        f"{'' if event.worked else ', and the login failed'}. Nobody needs it for work.",
                        [f"Disconnect {source} from the network. Do not switch it off.", f"Lock {account} and set a new password.",
                         f"Check every computer that {source} logged in to."])

    def _machine(self, time, computer):
        found = self.joined.machine(time, computer)
        if not found.sources:
            self._alert("fault", time, computer, f"The machine of {computer} behaves strangely",
                        "Its numbers do not fit together. Only the usual computers logged in there in the last 7 days, so it may simply be broken.",
                        ["Check the machine."])
            return
        first = found.sources[0]
        why = "logged in there for the first time" if first.first else "has an alert and logged in there"
        self._alert("machine", time, computer, f"The machine of {computer} is under attack",
                    f"Its numbers do not fit together, and {first.computer} {why} {length(time - first.time)} before.",
                    ["Stop the machine safely, by hand.", f"Disconnect {names([computer, *(s.computer for s in found.sources)])} from the network.",
                     f"Lock {names(s.account for s in found.sources)} and set new passwords."])

    def mark_false(self, computer: str) -> None:
        with self.lock:
            self.source.mark_false(computer)
            for alert in self.alerts:
                if alert["kind"] == "hacked" and alert["computer"] == computer:
                    alert["marked"] = True
            if self.marks_file:
                self.marks_file.write_text(json.dumps(self.source.marks), encoding="utf-8")

    def state(self) -> dict:
        with self.lock:
            s, counts = self.source, []
            for source, visits in s.recent.items():
                count, limit = sum(v[0] > self.now - s.memory for v in visits) - s.usual[source], s.limit_of(source)
                if source in s.alerted:
                    count = limit
                if count > 0:
                    counts.append({"computer": source, "count": count, "limit": limit})
            learned = 0 if s.day is None else s.day - s.first_day
            return {"name": self.name, "now": when(self.now), "logins": self.logins, "learning": learned < s.warmup_days, "learned": learned,
                    "warmup": s.warmup_days, "traps": self.traps, "finished": self.finished, "problem": self.problem,
                    "counts": sorted(counts, key=lambda c: (-c["count"] / c["limit"], c["computer"]))[:6],
                    "last": list(self.last), "alerts": list(self.alerts)}


# ---------- Windows ----------
class WindowsEvents:
    """Logins in the Windows event log: 4624 worked, 4625 failed, 1102 somebody deleted the log."""

    def __init__(self, log="Security"):
        self.log, self.seen, self.names, self.started = log, set(), {}, False
        self.window = 3600 if log == "Security" else DAY        # other computers can send their records late

    def more(self):
        query = "(EventID=4624 or EventID=4625 or EventID=1102)"
        if self.started:
            query += f" and TimeCreated[timediff(@SystemTime) <= {self.window * 1000}]"
        try:
            done = subprocess.run(["wevtutil", "qe", self.log, f"/q:*[System[{query}]]", "/f:xml", "/uni:true"], capture_output=True)
        except FileNotFoundError:
            raise SystemExit("This is not a Windows computer. Use --file, --replay or --example.") from None
        if done.returncode:
            raise SystemExit(f"Windows did not open the log {self.log} (error {done.returncode}). "
                             "Open the terminal with 'Run as administrator' and try again.")
        self.started = True
        return sorted(self.read(decode(done.stdout)), key=lambda e: e.time)

    def read(self, text: str):
        rows = []
        for piece in re.findall(r"<Event[ >].*?</Event>", text, re.DOTALL):
            try:
                root = ElementTree.fromstring(piece)
            except ElementTree.ParseError:
                continue
            system, *other = [{part.tag.split("}")[-1]: part for part in block} for block in root]
            stamp, computer = system["TimeCreated"].get("SystemTime"), short(system["Computer"].text)
            key = (computer, system["EventRecordID"].text, stamp)
            if key in self.seen:
                continue
            self.seen.add(key)
            time = local_seconds(stamp)
            if system["EventID"].text == "1102":
                who = next((e.text for e in root.iter() if e.tag.endswith("SubjectUserName")), None) or "unknown"
                rows.append((Event(time, who, "", computer, kind="cleared"), ""))
                continue
            data = {e.get("Name"): (e.text or "").strip() for e in root.iter() if e.tag.endswith("}Data")}
            account, name = data.get("TargetUserName", ""), data.get("WorkstationName", "").strip("\\")
            address = data.get("IpAddress", "").removeprefix("::ffff:")
            name, address = ("" if value in ("-", "127.0.0.1", "::1") else value for value in (name, address))
            if data.get("LogonType") not in MOVES or account.endswith("$") or account.upper() in ("", "-", "ANONYMOUS LOGON") or not (name or address):
                continue
            if name and address:
                self.names[address] = short(name)               # other login types only tell the address
            ntlm = data.get("AuthenticationPackageName") == "NTLM" or data.get("LmPackageName", "").startswith("NTLM")
            rows.append((Event(time, account, short(name), computer, ntlm, system["EventID"].text == "4624"), address))
        for event, address in rows:
            if event.kind == "login":
                event.source = event.source or self.names.get(address, address)
            if event.source != event.computer:
                yield event


def decode(data: bytes) -> str:
    return data.decode("utf-16-le" if b"\0" in data[:200] else "utf-8", errors="replace").lstrip("\ufeff")


def short(name: str) -> str:
    return (name or "").split(".")[0].upper()


def local_seconds(stamp: str) -> int:
    moment = datetime.fromisoformat(stamp[:19] + "+00:00").astimezone().replace(tzinfo=None)
    return int((moment - EPOCH).total_seconds())


# ---------- A file ----------
class FileEvents:
    def __init__(self, path):
        self.path, self.place, self.line, self.columns = Path(path), 0, 0, None
        if not self.path.exists():
            raise SystemExit(f"There is no file {self.path}")

    def more(self):
        with self.path.open("rb") as file:
            file.seek(self.place)
            data = file.read()
        data = data[:data.rfind(b"\n") + 1]                     # the last line may not be complete yet
        self.place += len(data)
        for row in csv.reader(io.StringIO(data.decode("utf-8-sig", errors="replace"))):
            self.line += 1
            if not row:
                continue
            if self.columns is None:
                self.columns = [name.strip().lower() for name in row]
                if missing := {"time", "account", "source", "computer", "type"} - set(self.columns):
                    raise SystemExit(f"{self.path}: the first line must name these columns too: {', '.join(sorted(missing))}")
                continue
            value = {name: text.strip() for name, text in zip(self.columns, row)}
            try:
                text = value["time"]
                time = int(float(text)) if re.fullmatch(r"[\d.]+", text) else int((datetime.fromisoformat(text).replace(tzinfo=None) - EPOCH).total_seconds())
                kind = value["type"].upper()
                yield Event(time, value["account"], value["source"], value["computer"], kind == "NTLM",
                            value.get("worked", "").upper() != "FAILED", "machine" if kind == "MACHINE" else "login")
            except (KeyError, ValueError):
                raise SystemExit(f"{self.path}, line {self.line}: this line cannot be read: {','.join(row)}") from None


# ---------- The example: a made-up week in our lab, then one hour with an attack ----------
LAB = ["Airport", "Metro", "Offices", "Toll plaza", "Smart home", "Sewage plant", "Baggage sorting",
       "Data center", "Hospital", "Government building", "Shopping mall", "Hotel", "Refinery"]
EXAMPLE_START = 7 * DAY + 14 * 3600


def example_watcher() -> Watcher:
    return Watcher("Example lab", ["Spare computer"])


def example_events() -> list:
    count, events = len(LAB), []
    usual = {c: sorted({7, (c + 1) % count, (c + 6) % count} - {c}) for c in range(count)}
    usual[4].remove(5)                                          # the attack goes from Smart home to Sewage plant, a new way
    for day in range(7):
        events += [Event(day * DAY + (9 + 2 * i) * 3600 + c * 60, f"student{c + 1}", LAB[c], LAB[to], ntlm=False)
                   for c in usual for i, to in enumerate(usual[c])]
    events += [Event(EXAMPLE_START + (1 + minute) * 60, f"student{minute * 5 % count + 1}", LAB[minute * 5 % count], LAB[usual[minute * 5 % count][0]], ntlm=False)
               for minute in range(0, 58, 2)]
    way = ["Toll plaza", "Offices", "Government building", "Hotel", "Spare computer", "Metro", "Sewage plant"]
    events += [Event(EXAMPLE_START + (6 + 5 * i) * 60 + 20, "student5", "Smart home", to) for i, to in enumerate(way)]
    events.append(Event(EXAMPLE_START + 39 * 60, "", "", "Sewage plant", kind="machine"))
    return sorted(events, key=lambda e: e.time)


# ---------- The page ----------
class Page(SimpleHTTPRequestHandler):
    def __init__(self, *args, watcher, **more):
        self.watcher = watcher
        super().__init__(*args, directory=str(APP), **more)

    def allowed(self) -> bool:
        """Only pages of this server, so that no other website can read or change anything."""
        port = self.server.server_address[1]
        if self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return True
        self.send_error(403)
        return False

    def answer(self, data: dict) -> None:
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.allowed():
            return
        if self.path == "/live.json":
            self.answer(self.watcher.state())
        else:
            super().do_GET()

    def do_POST(self):
        if not self.allowed():
            return
        if self.path != "/false-alarm" or self.headers.get("X-Live") != "1":        # another website cannot send this header
            self.send_error(403)
            return
        try:
            computer = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 10_000)))["computer"]
        except (ValueError, KeyError, TypeError):
            self.send_error(400)
            return
        self.watcher.mark_false(str(computer))
        self.answer({"done": True})

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def make_server(watcher: Watcher, port: int) -> ThreadingHTTPServer:
    return ThreadingHTTPServer(("127.0.0.1", port), partial(Page, watcher=watcher))


# ---------- Running ----------
def play(watcher: Watcher, events, start: int, end: int, speed: float) -> None:
    """Old logins again, `speed` times faster than they were."""
    begun = clock.monotonic()
    events = iter(events)
    event = next(events, None)
    while True:
        now = min(end, start + int((clock.monotonic() - begun) * speed))
        while event and event.time <= now:
            watcher.feed(event)
            event = next(events, None)
        with watcher.lock:
            watcher.now = max(watcher.now, now)
        if now >= end:
            watcher.finished = True
            return
        clock.sleep(0.2)


def follow(watcher: Watcher, reader, pause: float) -> None:
    while True:
        clock.sleep(pause)
        try:
            for event in reader.more():
                watcher.feed(event)
            watcher.problem = ""
        except (SystemExit, OSError) as error:                  # keep watching, and say so on the page
            if watcher.problem != str(error):
                print(error, flush=True)
            watcher.problem = str(error)


def prepare(options):
    """The watcher, after it has learned from the past, and the function that goes on from there."""
    traps = dict(traps=options.trap, trap_accounts=options.trap_account, allowed=options.allow)
    if options.example:
        watcher, events = example_watcher(), example_events()
        for event in events:
            if event.time < EXAMPLE_START:
                watcher.feed(event)
        rest = [event for event in events if event.time >= EXAMPLE_START]
        return watcher, partial(play, watcher, rest, EXAMPLE_START, EXAMPLE_START + 3600, options.speed or 60)
    if options.replay is not None:
        from src.models.source import read_logins
        day = options.replay
        missing = [d for d in range(day + 1) if not config.events_file(d).exists()]
        if missing:
            raise SystemExit(f"No logins for days {missing}. First run:  python -m src.load")
        watcher = Watcher(f"Los Alamos, day {day}", **traps)
        for d in range(day):
            print(f"Learning from day {d}", flush=True)
            for login in read_logins(d).itertuples(index=False, name=None):
                watcher.feed(Event(*login))
        watcher.alerts.clear()
        watcher.last.clear()
        watcher.logins = 0
        events = (Event(*login) for login in read_logins(day).itertuples(index=False, name=None))
        return watcher, partial(play, watcher, events, day * DAY, (day + 1) * DAY, options.speed or 600)
    reader = FileEvents(options.file) if options.file else WindowsEvents(options.log)
    watcher = Watcher(Path(options.file).name if options.file else {"Security": "This computer"}.get(options.log, "All computers"), marks=MARKS, **traps)
    print("Reading what is already there", flush=True)
    for event in reader.more():
        watcher.feed(event)
    print(f"{watcher.logins} logins from other computers so far", flush=True)
    return watcher, partial(follow, watcher, reader, 1 if options.file else 5)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    what = parser.add_mutually_exclusive_group()
    what.add_argument("--example", action="store_true")
    what.add_argument("--replay", type=int, metavar="DAY", choices=range(4, 30))
    what.add_argument("--file")
    what.add_argument("--log", default="Security")
    parser.add_argument("--trap", action="append", default=[], metavar="COMPUTER")
    parser.add_argument("--trap-account", action="append", default=[], metavar="ACCOUNT")
    parser.add_argument("--allow", action="append", default=[], metavar="COMPUTER")
    parser.add_argument("--speed", type=float, help="how much faster the example or the replay runs")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-browser", action="store_true")
    options = parser.parse_args()

    watcher, run = prepare(options)
    try:
        server = make_server(watcher, options.port)
    except OSError:
        raise SystemExit(f"Port {options.port} is already in use. Close the other window, or add --port {options.port + 1}") from None
    address = f"http://127.0.0.1:{options.port}/index.html#page=live"
    threading.Thread(target=run, daemon=True).start()
    print(f"\nLive mode is running: {address}\nStop it with Ctrl+C", flush=True)
    if not options.no_browser:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped")


if __name__ == "__main__":
    main()
