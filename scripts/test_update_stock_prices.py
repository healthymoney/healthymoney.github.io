import tempfile
import unittest
from pathlib import Path
from update_stock_prices import main


class StockPriceUpdaterTests(unittest.TestCase):
    def test_refresh_is_disabled_and_does_not_modify_dataset(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "stock-performance.json"
            original = '{"records":[{"symbol":"IOC","referencePrice":null}]}\n'
            target.write_text(original, encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "disabled until written public-display"):
                main(target)
            self.assertEqual(target.read_text(encoding="utf-8"), original)


if __name__ == "__main__":
    unittest.main()
