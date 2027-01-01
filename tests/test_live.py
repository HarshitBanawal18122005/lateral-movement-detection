"""Checks for live mode: reading Windows events and files, and what the page gets.

    python -m unittest tests.test_live
"""
import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from src import live

EVENT = """<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'><System><Provider Name='Microsoft-Windows-Security-Auditing'/>
<EventID>{id}</EventID><TimeCreated SystemTime='2027-01-01T09:{minute:02d}:00.1234567Z'/><EventRecordID>{record}</EventRecordID>
<Channel>Security</Channel><Computer>{computer}</Computer></System><EventData><Data Name='SubjectUserName'>-</Data>
<Data Name='TargetUserName'>{user}</Data><Data Name='LogonType'>{kind}</Data><Data Name='AuthenticationPackageName'>{package}</Data>
<Data Name='WorkstationName'>{workstation}</Data><Data Name='LmPackageName'>{lm}</Data><Data Name='IpAddress'>{ip}</Data></EventData></Event>"""
CLEARED = """<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'><System><EventID>1102</EventID>
<TimeCreated SystemTime='2027-01-01T09:30:00Z'/><EventRecordID>90</EventRecordID><Computer>PUMP.lab.local</Computer></System>
<UserData><LogFileCleared xmlns='http://manifests.microsoft.com/win/2004/08/windows/eventlog'><SubjectUserName>student7</SubjectUserName></LogFileCleared></UserData></Event>"""


def event(**changes):
    return EVENT.format(**{"id": 4624, "minute": 0, "record": 1, "computer": "PUMP.lab.local", "user": "student7", "kind": 3,
                           "package": "NTLM", "workstation": "METRO", "lm": "NTLM V2", "ip": "10.0.0.5", **changes})


class WindowsTest(unittest.TestCase):
    def read(self, *events):
        return list(live.WindowsEvents().read("\n".join(events)))

    def test_one_login(self):
        found, = self.read(event())
        self.assertEqual((found.account, found.source, found.computer, found.ntlm, found.worked, found.kind),
                         ("student7", "METRO", "PUMP", True, True, "login"))

    def test_a_computer_known_by_its_address_gets_its_name(self):
        first, second = self.read(event(), event(record=2, package="Kerberos", lm="-", workstation="-"))
        self.assertEqual((first.source, second.source, second.ntlm), ("METRO", "METRO", False))

    def test_ntlm_can_hide_behind_negotiate(self):
        self.assertTrue(self.read(event(package="Negotiate"))[0].ntlm)

    def test_a_failed_login_is_read_as_failed(self):
        self.assertFalse(self.read(event(id=4625))[0].worked)

    def test_what_is_not_a_person_on_another_computer_is_left_out(self):
        self.assertEqual(self.read(event(kind=5), event(record=2, kind=2), event(record=3, user="METRO$"), event(record=4, user="ANONYMOUS LOGON"),
                                   event(record=5, workstation="-", ip="-"), event(record=6, workstation="-", ip="127.0.0.1")), [])

    def test_the_same_event_counts_once(self):
        self.assertEqual(len(self.read(event(), event())), 1)

    def test_deleted_records_are_seen(self):
        found, = self.read(CLEARED)
        self.assertEqual((found.kind, found.computer, found.account), ("cleared", "PUMP", "student7"))

    def test_a_broken_event_does_not_stop_it(self):
        self.assertEqual(len(self.read("<Event><System></Event>", event())), 1)


class FileTest(unittest.TestCase):
    def test_lines_that_are_added_later_are_read(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "logins.csv"
            path.write_text("time,account,source,computer,type\n2027-01-01 09:00:00,anna,METRO,PUMP,NTLM\n2027-01-01 09:01")
            reader = live.FileEvents(path)
            self.assertEqual([(e.account, e.source, e.computer, e.ntlm) for e in reader.more()], [("anna", "METRO", "PUMP", True)])
            with path.open("a") as file:
                file.write(":00,ben,METRO,LIGHTS,Kerberos\n2027-01-01 09:02:00,,,PUMP,MACHINE\n")
            self.assertEqual([(e.account, e.ntlm, e.kind) for e in reader.more()], [("ben", False, "login"), ("", False, "machine")])
            self.assertEqual(list(reader.more()), [])

    def test_a_line_without_a_time_says_which_line(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "logins.csv"
            path.write_text("time,account,source,computer,type\nyesterday,anna,METRO,PUMP,NTLM\n")
            with self.assertRaisesRegex(SystemExit, "line 2"):
                list(live.FileEvents(path).more())


class WatcherTest(unittest.TestCase):
    def test_the_example_gives_every_kind_of_alert(self):
        watcher = live.example_watcher()
        for e in live.example_events():
            watcher.feed(e)
        alerts = watcher.state()["alerts"][::-1]
        self.assertEqual([(a["kind"], a["computer"]) for a in alerts], [("hacked", "Smart home"), ("trap", "Smart home"), ("machine", "Sewage plant")])
        self.assertIn("Smart home", alerts[2]["text"])
        json.dumps(watcher.state())

    def test_records_that_arrive_late_do_not_stop_it(self):
        watcher = live.Watcher("test")
        watcher.feed(live.Event(5 * live.DAY, "anna", "A", "B"))
        watcher.feed(live.Event(4 * live.DAY, "anna", "A", "C"))
        self.assertEqual(watcher.state()["logins"], 2)

    def test_deleted_records_give_an_alert(self):
        watcher = live.Watcher("test")
        watcher.feed(live.Event(0, "student7", "", "PUMP", kind="cleared"))
        self.assertEqual(watcher.state()["alerts"][0]["kind"], "cleared")

    def test_a_mark_raises_the_limit_and_is_kept(self):
        with tempfile.TemporaryDirectory() as folder:
            marks = Path(folder) / "marks.json"
            live.Watcher("test", marks=marks).mark_false("METRO")
            self.assertEqual(live.Watcher("test", marks=marks).source.limit_of("METRO"), 8)


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.watcher = live.example_watcher()
        self.server = live.make_server(self.watcher, 0)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.address = f"http://127.0.0.1:{self.server.server_address[1]}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def status(self, path, data=None, **headers):
        try:
            return urlopen(Request(self.address + path, data, headers)).status
        except HTTPError as error:
            return error.code

    def test_the_page_and_the_data(self):
        self.assertEqual(self.status("/index.html"), 200)
        self.assertEqual(json.load(urlopen(self.address + "/live.json"))["name"], "Example lab")

    def test_only_this_computer_and_only_the_app_folder(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        self.assertEqual(self.status("/../README.md"), 404)
        self.assertEqual(self.status("/live.json", Host="attacker.example"), 403)

    def test_only_the_page_can_mark_an_alert(self):
        body = json.dumps({"computer": "Smart home"}).encode()
        self.assertEqual(self.status("/false-alarm", body), 403)
        self.assertEqual(self.watcher.source.limit_of("Smart home"), 4)
        self.assertEqual(self.status("/false-alarm", body, **{"X-Live": "1"}), 200)
        self.assertEqual(self.watcher.source.limit_of("Smart home"), 8)


if __name__ == "__main__":
    unittest.main()
