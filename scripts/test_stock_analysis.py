import unittest
from validate_stock_analysis import checkpoint_errors, validate_records

class StockAnalysisCheckpointTests(unittest.TestCase):
    def test_all_level_one_thresholds_and_source_pass(self):
        record = {"id": "NEWCO", "analysisCheckpoint": {
            "salesGrowth": 20, "salesGrowth3Y": 12,
            "profitGrowth": 24, "profitGrowth3Y": 10,
            "marketCapCr": 1500, "pe": 22, "roe5Y": 18,
            "sourceUrl": "https://example.com/results", "sourceDate": "2026-12-16"
        }}
        self.assertEqual(checkpoint_errors(record), [])
        self.assertEqual(validate_records([record]), [])

    def test_failed_thresholds_are_reported_but_do_not_hide_research_records(self):
        record = {"id": "NEWCO", "analysisCheckpoint": {
            "salesGrowth": 8, "salesGrowth3Y": 12,
            "profitGrowth": 24, "profitGrowth3Y": 10,
            "marketCapCr": 900, "pe": 55, "roe5Y": 10,
            "sourceUrl": "https://example.com/results", "sourceDate": "2026-12-16",
            "status": {"salesGrowth": "FAIL", "profitGrowth": "PASS", "marketCapCr": "FAIL", "pe": "FAIL", "roe5Y": "FAIL"}
        }}
        self.assertEqual(checkpoint_errors(record), [])
        self.assertEqual(validate_records([record]), [])

    def test_unavailable_checkpoint_metrics_are_pending_not_fabricated(self):
        record = {"id": "NEWCO", "analysisCheckpoint": {
            "salesGrowth": 8, "salesGrowth3Y": 12,
            "profitGrowth": 24, "profitGrowth3Y": 10,
            "marketCapCr": 1500, "pe": 22, "roe5Y": None,
            "sourceUrl": "https://example.com/results", "sourceDate": "2026-12-16",
            "status": {"salesGrowth": "FAIL", "profitGrowth": "PASS", "marketCapCr": "PASS", "pe": "PASS", "roe5Y": "PENDING"}
        }}
        self.assertEqual(checkpoint_errors(record), [])

    def test_legacy_published_records_are_not_retroactively_blocked(self):
        self.assertEqual(validate_records([{"id": "IOLCP"}]), [])

    def test_new_record_without_checkpoint_is_blocked(self):
        self.assertIn("NEWCO: missing analysisCheckpoint", validate_records([{"id": "NEWCO"}]))

if __name__ == "__main__":
    unittest.main()
