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
    errors = []
    cp = record.get("analysisCheckpoint")
    if not isinstance(cp, dict):
        return ["missing analysisCheckpoint"]
    required = ("salesGrowth", "salesGrowth3Y", "profitGrowth", "profitGrowth3Y", "marketCapCr", "pe", "roe5Y")
    values = {}
    for key in required:
        value = cp.get(key)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            errors.append(f"{key} must be a numeric value")
        else:
            values[key] = float(value)
    if len(values) == len(required):
        checks = {
            "salesGrowth": values["salesGrowth"] > values["salesGrowth3Y"],
            "profitGrowth": values["profitGrowth"] > values["profitGrowth3Y"],
            "marketCapCr": values["marketCapCr"] > 1000,
            "pe": values["pe"] < 50,
            "roe5Y": values["roe5Y"] > 15,
        }
        errors.extend(f"{key} does not meet Level 1 threshold" for key, passed in checks.items() if not passed)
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
    print("Stock analysis checkpoint passed for all newly added stock records.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
