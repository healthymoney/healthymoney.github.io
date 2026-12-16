#!/usr/bin/env python3
"""Publication gate for newly added stock-performance records."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "stock-performance.json"
# Existing published entries predate the checkpoint workflow; new entries must comply.
LEGACY_IDS = {"IOLCP", "SBCL", "SAILIFE", "AETHER", "GANDHAR", "IOC", "RPTECH", "SONACOMS", "BBOX", "HFCL", "JYOTICNC", "NRL", "RAGHAV", "SOLARA"}
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
URL_RE = re.compile(r"^https://", re.I)

def checkpoint_errors(record):
    """Validate that checkpoint evidence is recorded, not that every stock passes.

    PASS/FAIL/PENDING are research outcomes. A failed screen must remain visible
    in the article and watchlist; it must not be hidden by suppressing the record.
    """
    errors = []
    cp = record.get("analysisCheckpoint")
    if not isinstance(cp, dict):
        return ["missing analysisCheckpoint"]
    required = ("salesGrowth", "salesGrowth3Y", "profitGrowth", "profitGrowth3Y", "marketCapCr", "pe", "roe5Y")
    values = {}
    for key in required:
        if key not in cp:
            errors.append(f"{key} must be present (use null when unavailable)")
            continue
        value = cp.get(key)
        if value is None:
            values[key] = None
        elif isinstance(value, bool) or not isinstance(value, (int, float)):
            errors.append(f"{key} must be numeric or null")
        else:
            values[key] = float(value)
    if len(values) == len(required):
        comparisons = {
            "salesGrowth": ("salesGrowth", "salesGrowth3Y", lambda a, b: a > b),
            "profitGrowth": ("profitGrowth", "profitGrowth3Y", lambda a, b: a > b),
            "marketCapCr": ("marketCapCr", None, lambda a, _: a > 1000),
            "pe": ("pe", None, lambda a, _: a < 50),
            "roe5Y": ("roe5Y", None, lambda a, _: a > 15),
        }
        calculated = {}
        for name, (left, right, compare) in comparisons.items():
            a = values[left]
            b = values[right] if right else None
            calculated[name] = "PENDING" if a is None or (right and b is None) else ("PASS" if compare(a, b) else "FAIL")
        supplied = cp.get("status", {})
        if supplied and not isinstance(supplied, dict):
            errors.append("status must be an object when supplied")
        elif isinstance(supplied, dict):
            for name, status in supplied.items():
                if name in calculated and status != calculated[name]:
                    errors.append(f"status.{name} does not match checkpoint values")
    if not URL_RE.match(str(cp.get("sourceUrl", ""))):
        errors.append("sourceUrl must be an HTTPS URL")
    if not DATE_RE.match(str(cp.get("sourceDate", ""))):
        errors.append("sourceDate must use YYYY-MM-DD")
    return errors

def validate_records(records, legacy_ids=LEGACY_IDS):
    errors = []
    for record in records:
        symbol = str(record.get("id") or record.get("symbol") or "UNKNOWN").upper()
        if symbol in legacy_ids:
            continue
        for error in checkpoint_errors(record):
            errors.append(f"{symbol}: {error}")
    return errors

def main():
    payload = json.loads(DATA.read_text(encoding="utf-8"))
    errors = validate_records(payload.get("records", []))
    if errors:
        print("Stock analysis checkpoint failed:")
        print("\n".join(f"- {error}" for error in errors))
        return 1
    print("Stock checkpoint evidence validated; PASS/FAIL/PENDING outcomes are retained for review.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
