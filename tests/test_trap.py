"""Checks for the trap and for joining login alerts with machine alerts.

    python -m unittest tests.test_trap
"""
import unittest

from src.models.joined import JoinedCheck
from src.models.trap import TrapDetector

HOUR, DAY = 3_600, 86_400
START = 4 * DAY         # the first day after the warm-up


class TrapDetectorTest(unittest.TestCase):
    def test_one_login_is_enough_on_any_day_and_with_any_type(self):
        for day in (0, 9):
            for ntlm in (True, False):
                alert = TrapDetector(["SPARE"]).login(day * DAY, "U7", "C69", "SPARE", ntlm)
                self.assertEqual((alert.computer, alert.trap, alert.account), ("C69", "SPARE", "U7"))

    def test_a_failed_try_counts_too(self):
        self.assertIsNotNone(TrapDetector(["SPARE"]).login(0, "U7", "C69", "SPARE", worked=False))

    def test_the_trap_account_works_on_a_familiar_computer(self):
        d = TrapDetector(accounts=["backup-admin"])
        self.assertIsNone(d.login(0, "U7", "C69", "C70"))
        self.assertEqual(d.login(60, "backup-admin", "C69", "C70").trap, "backup-admin")

    def test_names_may_be_written_in_small_or_large_letters(self):
        self.assertIsNotNone(TrapDetector(["spare"], ["Backup-Admin"]).login(0, "U7", "C69", "SPARE"))
        self.assertIsNotNone(TrapDetector(["spare"], ["Backup-Admin"]).login(0, "backup-admin", "C69", "C70"))

    def test_one_alert_per_computer_and_day(self):
        d = TrapDetector(["SPARE"])
        alerts = [d.login(t, "U7", source, "SPARE") for t, source in [(0, "C69"), (60, "C69"), (90, "C70"), (DAY, "C69")]]
        self.assertEqual([bool(a) for a in alerts], [True, False, True, True])

    def test_normal_work_and_allowed_computers_are_quiet(self):
        d = TrapDetector(["SPARE"], allowed=["SCANNER"])
        self.assertIsNone(d.login(0, "U7", "SCANNER", "SPARE"))
        self.assertIsNone(d.login(0, "U7", "SPARE", "SPARE"))               # somebody repairs the trap itself
        self.assertIsNone(d.login(0, "U7", "C69", "C70"))


class JoinedCheckTest(unittest.TestCase):
    def setUp(self):
        self.check = JoinedCheck()
        for day in range(4):
            self.check.login(day * DAY, "U1", "OFFICE", "PUMP")             # the normal way to this computer

    def test_a_machine_alert_alone_is_a_fault(self):
        self.check.login(START, "U1", "OFFICE", "PUMP")
        self.assertEqual(self.check.machine(START + HOUR, "PUMP").sources, [])

    def test_a_first_login_before_it_makes_it_an_attack(self):
        self.check.login(START, "U7", "C69", "PUMP")
        alert = self.check.machine(START + HOUR, "PUMP")
        self.assertEqual([(s.computer, s.time, s.account) for s in alert.sources], [("C69", START, "U7")])

    def test_a_first_login_long_ago_does_not(self):
        self.check.login(START, "U7", "C69", "PUMP")
        self.assertEqual(self.check.machine(START + 8 * DAY, "PUMP").sources, [])

    def test_a_usual_login_from_a_hacked_computer_makes_it_an_attack(self):
        self.check.login(START, "U1", "OFFICE", "PUMP")
        self.check.hacked(START + 60, "OFFICE")
        self.assertEqual([s.computer for s in self.check.machine(START + HOUR, "PUMP").sources], ["OFFICE"])

    def test_another_computer_does_not_matter(self):
        self.check.login(START, "U7", "C69", "LIGHTS")
        self.assertEqual(self.check.machine(START + HOUR, "PUMP").sources, [])

    def test_first_logins_while_it_learns_do_not_count(self):
        check = JoinedCheck()
        check.login(0, "U1", "OFFICE", "PUMP")
        self.assertEqual(check.machine(HOUR, "PUMP").sources, [])


if __name__ == "__main__":
    unittest.main()
