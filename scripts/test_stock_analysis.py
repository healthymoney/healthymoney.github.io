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

    def test_missing_values_and_failed_thresholds_block_publication(self):
        record = {"id": "NEWCO", "analysisCheckpoint": {
            "salesGrowth": 8, "salesGrowth3Y": 12,
            "profitGrowth": 24, "profitGrowth3Y": 10,
            "marketCapCr": 900, "pe": 55, "roe5Y": 10,
            "sourceUrl": "http://example.com", "sourceDate": "16-12-2026"
        }}
        errors = checkpoint_errors(record)
        self.assertTrue(any("salesGrowth does not meet" in error for error in errors))
        self.assertTrue(any("marketCapCr does not meet" in error for error in errors))
        self.assertTrue(any("pe does not meet" in error for error in errors))
        self.assertTrue(any("roe5Y does not meet" in error for error in errors))
        self.assertIn("sourceUrl must be an HTTPS URL", errors)
        self.assertIn("sourceDate must use YYYY-MM-DD", errors)

    def test_legacy_published_records_are_not_retroactively_blocked(self):
        self.assertEqual(validate_records([{"id": "IOLCP"}]), [])

    def test_new_record_without_checkpoint_is_blocked(self):
        self.assertIn("NEWCO: missing analysisCheckpoint", validate_records([{"id": "NEWCO"}]))

if __name__ == "__main__":
    unittest.main()
