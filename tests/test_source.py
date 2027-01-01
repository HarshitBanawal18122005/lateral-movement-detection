"""Checks for the source detector on small made-up logins.

    python -m unittest tests.test_source
"""
import unittest

from src.config import SOURCE_LIMIT as LIMIT
from src.models.source import SourceDetector

HOUR, DAY = 3_600, 86_400
START = 4 * DAY         # the first day after the warm-up


def detector() -> SourceDetector:
    """A detector that has seen one ordinary login on every warm-up day."""
    d = SourceDetector()
    for day in range(4):
        d.login(day * DAY, "U1", "C1", "C2")
    return d


def visit(d, count, start=START, gap=60, src="C69", first=100, user="U7"):
    """`src` logs in to `count` computers it has never used. Returns the alerts."""
    alerts = [d.login(start + i * gap, user, src, f"C{first + i}") for i in range(count)]
    return [a for a in alerts if a]


class SourceDetectorTest(unittest.TestCase):
    def test_alert_comes_at_the_limit(self):
        self.assertEqual(visit(detector(), LIMIT - 1), [])
        alerts = visit(detector(), LIMIT)
        self.assertEqual(len(alerts), 1)
        self.assertEqual((alerts[0].computer, alerts[0].count, alerts[0].usual), ("C69", LIMIT, 0))
        self.assertEqual(alerts[0].time, START + (LIMIT - 1) * 60)

    def test_one_stolen_account_or_many_makes_no_difference(self):
        d = detector()
        alerts = [d.login(START + i, f"U{i}", "C69", f"C{100 + i}") for i in range(LIMIT)]
        self.assertEqual([a.computer for a in alerts if a], ["C69"])
        self.assertEqual(len([a for a in alerts if a][0].accounts), LIMIT)

    def test_known_computers_do_not_count(self):
        d = detector()
        visit(d, LIMIT - 1)
        self.assertIsNone(d.login(START + HOUR, "U7", "C69", "C100"))
        self.assertIsNone(d.login(START + 2 * DAY, "U8", "C69", "C101"))    # another account, same way

    def test_failed_logins_and_logins_to_itself_do_not_count(self):
        d = detector()
        visit(d, LIMIT - 1)
        self.assertIsNone(d.login(START + HOUR, "U7", "C69", "C500", worked=False))
        self.assertIsNone(d.login(START + HOUR, "U7", "C69", "C69"))
        self.assertIsNotNone(d.login(START + HOUR, "U7", "C69", "C500"))

    def test_popular_computers_do_not_count(self):
        d = detector()
        for i in range(10):
            d.login(3 * DAY + i, f"U{50 + i}", f"C{900 + i}", "C30")        # ten people used C30 yesterday
        visit(d, LIMIT - 1)
        self.assertIsNone(d.login(START + HOUR, "U7", "C69", "C30"))
        for i in range(10):
            d.login(START + HOUR + i, f"U{70 + i}", f"C{920 + i}", "C31")   # people of today do not count yet
        self.assertIsNotNone(d.login(START + 2 * HOUR, "U7", "C69", "C31"))

    def test_a_busy_computer_needs_more(self):
        d = SourceDetector()
        d.login(0, "U1", "C1", "C2")
        visit(d, 8, start=2 * DAY, src="C5", first=700)                     # its busiest day so far: 8
        visit(d, 1, start=3 * DAY, src="C5", first=750)
        self.assertEqual(visit(d, 7 + LIMIT, start=11 * DAY, src="C5"), [])
        alert = visit(d, 1, start=11 * DAY + HOUR, src="C5", first=300)[0]
        self.assertEqual((alert.count, alert.usual), (8 + LIMIT, 8))

    def test_memory_of_seven_days(self):
        # one computer every 24 hours: 1 on its busiest day, so one more than the limit within 7 days
        alert = visit(detector(), 12, gap=24 * HOUR)[0]
        self.assertEqual((alert.count, alert.usual), (LIMIT + 1, 1))
        # one every 2 days: never more than 4 within 7 days
        self.assertEqual(visit(detector(), 30, gap=48 * HOUR), [])

    def test_only_ntlm_logins_count(self):
        d = detector()
        for i in range(20):
            self.assertIsNone(d.login(START + i, "U7", "C69", f"C{800 + i}", ntlm=False))
        visit(d, LIMIT - 1, start=START + HOUR)
        self.assertIsNone(d.login(START + 2 * HOUR, "U7", "C69", "C800"))    # it knows this one already
        self.assertIsNotNone(d.login(START + 2 * HOUR, "U7", "C69", "C900"))

    def test_no_alert_in_the_warm_up(self):
        self.assertEqual(visit(SourceDetector(), 50, start=DAY), [])

    def test_the_first_day_is_ignored(self):
        d = SourceDetector()
        visit(d, 40, start=0, src="C5", first=700)                          # on day 0 everything is new
        for day in range(1, 4):
            d.login(day * DAY, "U1", "C1", "C2")
        self.assertEqual(visit(d, LIMIT, src="C5")[0].usual, 0)

    def test_after_an_alert_the_count_starts_again(self):
        d = detector()
        self.assertEqual(len(visit(d, 40)), 1)                              # one alert per computer and day
        self.assertEqual(len(visit(d, LIMIT - 1, start=START + DAY, first=400)), 0)
        self.assertEqual(len(visit(d, 1, start=START + DAY + HOUR, first=450)), 1)

    def test_a_day_with_an_alert_is_not_usual(self):
        d = detector()
        visit(d, 40)
        self.assertEqual(visit(d, LIMIT, start=START + DAY, first=400)[0].usual, 0)

    def test_a_false_alarm_raises_the_limit_of_this_computer(self):
        d = detector()
        d.mark_false("C69")
        self.assertEqual(visit(d, 2 * LIMIT - 1), [])
        self.assertEqual(len(visit(d, 1, start=START + HOUR, first=300)), 1)          # raised, not switched off
        self.assertEqual(len(visit(d, LIMIT, start=START + 2 * HOUR, src="C70", first=500)), 1)     # others stay the same

    def test_logins_must_come_in_order(self):
        d = detector()
        d.login(START, "U1", "C1", "C2")
        with self.assertRaises(ValueError):
            d.login(START - DAY, "U1", "C1", "C2")


if __name__ == "__main__":
    unittest.main()
