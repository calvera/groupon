import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from routing import plan
from routing.plan import build_plan, load_config, load_rows, plan_day, split_suppressed

ROOT = Path(__file__).resolve().parent.parent
ROWS = load_rows(ROOT / "input" / "todays_soldouts.csv")
TODAY = date(2026, 10, 27)


def suppression_file(tmp, deal_ids, added_on="2026-10-27", merchant_ids=()):
    lines = ["deal_id,merchant_id,reason,source,added_on"]
    lines += [f"{d},,auto-replenish weekly,merchant_ops,{added_on}" for d in deal_ids]
    lines += [f",{m},merchant-wide,ops,{added_on}" for m in merchant_ids]
    p = Path(tmp) / "s.csv"
    p.write_text("\n".join(lines) + "\n")
    return str(p)


def config_with(path, on=True, **extra):
    return {**load_config(), "suppress_soldout_tasks": on, "suppression_file": path, **extra}


def ids(plan_result):
    return [p["task_id"] for p in plan_result[0] + plan_result[1]]


class SuppressionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        plain = [r for r in ROWS if r["callback_promised"] == "0" and r["do_not_contact"] == "0"]
        self.victim = plain[0]

    def test_switch_off_output_is_identical_to_today(self):
        out = subprocess.run([sys.executable, "-m", "routing.plan", "input/todays_soldouts.csv"],
                             cwd=ROOT, capture_output=True, text=True, check=True).stdout
        self.assertEqual(out, (ROOT / "tests" / "golden_plan_switch_off.txt").read_text())

    def test_switch_off_ignores_the_file(self):
        path = suppression_file(self.tmp.name, [self.victim["deal_id"]])
        self.assertEqual(ids(build_plan(ROWS, config=config_with(path, on=False), today=TODAY)), ids(build_plan(ROWS)))

    def test_switch_on_drops_suppressed_deal(self):
        path = suppression_file(self.tmp.name, [self.victim["deal_id"]])
        result = build_plan(ROWS, config=config_with(path), today=TODAY)
        self.assertNotIn(self.victim["task_id"], ids(result))
        self.assertEqual(len(ids(result)), len(ids(build_plan(ROWS))) - 1)

    def test_promised_callback_is_never_suppressed(self):
        promised = next(r for r in ROWS if r["callback_promised"] == "1" and r["do_not_contact"] == "0")
        path = suppression_file(self.tmp.name, [promised["deal_id"]])
        kept, dropped = split_suppressed(ROWS, config_with(path), TODAY)
        self.assertIn(promised, kept)
        self.assertEqual(dropped, [])

    def test_merchant_wide_row_suppresses_all_that_merchants_deals(self):
        path = suppression_file(self.tmp.name, [], merchant_ids=[self.victim["merchant_id"]])
        _, dropped = split_suppressed(ROWS, config_with(path), TODAY)
        self.assertTrue(dropped)
        self.assertTrue(all(r["merchant_id"] == self.victim["merchant_id"] for r, _ in dropped))

    def test_stale_file_suppresses_nothing(self):
        path = suppression_file(self.tmp.name, [self.victim["deal_id"]], added_on="2026-10-01")
        kept, dropped = split_suppressed(ROWS, config_with(path), TODAY)
        self.assertEqual((len(kept), dropped), (len(ROWS), []))

    def test_missing_file_suppresses_nothing(self):
        kept, dropped = split_suppressed(ROWS, config_with("/no/such/file.csv"), TODAY)
        self.assertEqual((len(kept), dropped), (len(ROWS), []))

    def test_do_not_contact_still_excluded(self):
        path = suppression_file(self.tmp.name, [])
        for p in build_plan(ROWS, config=config_with(path), today=TODAY)[0]:
            self.assertEqual({r["task_id"]: r for r in ROWS}[p["task_id"]]["do_not_contact"], "0")


class ReadOnceTest(unittest.TestCase):
    def test_file_is_read_once_per_run_and_listing_matches_plan(self):
        with tempfile.TemporaryDirectory() as tmp:
            victim = next(r for r in ROWS if r["callback_promised"] == "0" and r["do_not_contact"] == "0")
            cfg = config_with(suppression_file(tmp, [victim["deal_id"]]))
            with mock.patch.object(plan, "load_suppressions", wraps=plan.load_suppressions) as loader:
                today, carried, dropped = plan_day(ROWS, config=cfg, today=TODAY)
            self.assertEqual(loader.call_count, 1)
            self.assertIn(victim["task_id"], [r["task_id"] for r, _ in dropped])
            self.assertNotIn(victim["task_id"], [p["task_id"] for p in today + carried])


class SwitchPrecedenceTest(unittest.TestCase):
    """env_overrides.json wins over routing.json, so rollback must happen where the switch is set."""

    def effective(self, overrides):
        with mock.patch.object(plan, "load_overrides", return_value=overrides):
            return load_config()["suppress_soldout_tasks"]

    def test_shipped_default_is_off(self):
        self.assertIs(self.effective({}), False)

    def test_env_override_turns_it_on_even_if_routing_json_says_off(self):
        self.assertIs(self.effective({"routing": {"suppress_soldout_tasks": True}}), True)

    def test_rollback_is_one_value_false(self):
        self.assertIs(self.effective({"routing": {"suppress_soldout_tasks": False}}), False)

    def test_shipped_env_overrides_do_not_touch_the_switch(self):
        self.assertNotIn("suppress_soldout_tasks", json.loads((ROOT / "config" / "env_overrides.json").read_text()).get("routing", {}))


if __name__ == "__main__":
    unittest.main()
