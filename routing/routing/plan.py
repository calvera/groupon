"""Build the morning task list for one rep."""
import csv
import json
import sys
from datetime import date
from pathlib import Path

from routing.suppressions import active_suppressions, load_suppressions, suppression_reason

ROOT = Path(__file__).resolve().parent.parent

# Used when a key is missing from config/routing.json.
DEFAULTS = {
    "suppressed_deal_ids": [],
    "suppress_soldout_tasks": False,
    "suppression_file": "input/suppressions.csv",
    "suppression_max_age_days": 7,
}


def load_overrides():
    return json.loads((ROOT / "config" / "env_overrides.json").read_text())


def load_config():
    config = dict(DEFAULTS)
    config.update(json.loads((ROOT / "config" / "routing.json").read_text()))
    config.update(load_overrides().get("routing", {}))
    return config


def load_priors():
    priors = json.loads((ROOT / "priors.json").read_text())
    priors.update(load_overrides().get("priors", {}))
    return priors


def load_rows(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def expected_gp(row, priors):
    p = priors["restock"]
    return (p["called"] - p["left_alone"]) * float(row["value_30d_gbp"])


def is_active(row, config):
    if row["do_not_contact"] == "1":
        return False
    if row["deal_id"] in set(config.get("suppressed_deal_ids", [])):
        return False
    return True


def split_suppressed(rows, config, today=None):
    """Return (kept, [(row, reason)]). With the switch off nothing is suppressed.

    Promised callbacks are never suppressed: someone told the merchant we would ring.
    """
    if not config["suppress_soldout_tasks"]:
        return rows, []
    path = ROOT / config["suppression_file"]
    live = active_suppressions(load_suppressions(path), today or date.today(), config["suppression_max_age_days"])
    kept, dropped = [], []
    for r in rows:
        reason = None if r["callback_promised"] == "1" else suppression_reason(r, live)
        (dropped.append((r, reason)) if reason else kept.append(r))
    return kept, dropped


def plan_day(rows, priors=None, config=None, today=None):
    """Return (today's list, carried over, suppressed). The suppression file is read once, here."""
    priors = priors or load_priors()
    config = config or load_config()
    rows, dropped = split_suppressed(rows, config, today)
    return (*_fill_day(rows, priors, config), dropped)


def build_plan(rows, priors=None, config=None, today=None):
    """Return (today's list, carried over). Each item is a dict with task and rank details."""
    return plan_day(rows, priors, config, today)[:2]


def _fill_day(rows, priors, config):
    active = [r for r in rows if is_active(r, config)]
    promised = [r for r in active if r["callback_promised"] == "1"]
    rest = [r for r in active
            if r["callback_promised"] != "1" and int(r["failed_attempts"]) < config["max_failed_attempts"]]
    rest.sort(key=lambda r: expected_gp(r, priors), reverse=True)

    today, carried, minutes = [], [], 0
    for r in promised + rest:
        item = {
            "task_id": r["task_id"], "merchant_id": r["merchant_id"], "merchant_name": r["merchant_name"],
            "deal_id": r["deal_id"], "reason": "callback" if r in promised else "restock",
            "expected_gp": round(expected_gp(r, priors), 2),
        }
        if minutes + config["minutes_per_task"] <= config["minutes_per_day"]:
            today.append(item)
            minutes += config["minutes_per_task"]
        else:
            carried.append(item)
    return today, carried


if __name__ == "__main__":
    today, carried, dropped = plan_day(load_rows(sys.argv[1]))
    for item in today:
        print(item["task_id"], item["merchant_name"], item["reason"], item["expected_gp"])
    print(f"carried over: {len(carried)}")
    for r, reason in dropped:
        print("suppressed", r["task_id"], r["deal_id"], reason)
