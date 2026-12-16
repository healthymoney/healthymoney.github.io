import json
import unittest
from update_stock_prices import apply_quotes, parse_yahoo_chart, yahoo_symbol_for_record


class StockPriceUpdaterTests(unittest.TestCase):
    def test_yahoo_symbol_mapping(self):
        self.assertEqual(yahoo_symbol_for_record({"symbol": "IOC", "exchange": "NSE"}), "IOC.NS")
        self.assertEqual(yahoo_symbol_for_record({"symbol": "TCS", "exchange": "BSE"}), "TCS.BO")
        self.assertEqual(yahoo_symbol_for_record({"symbol": "INFY.NS", "exchange": "NSE"}), "INFY.NS")

    def test_parse_yahoo_chart(self):
        payload = json.dumps({
            "chart": {
                "result": [{
                    "meta": {
                        "regularMarketPrice": 146.05,
                        "chartPreviousClose": 145.0,
                        "regularMarketTime": 1797329367
                    }
                }]
            }
        }).encode("utf-8")
        parsed = parse_yahoo_chart(payload)
        self.assertEqual(parsed["latestPrice"], 146.05)
        self.assertEqual(parsed["previousClose"], 145.0)
        self.assertEqual(parsed["dayChangePct"], 0.72)
        self.assertEqual(parsed["priceDate"], "2026-12-15")

    def test_apply_quotes_preserves_failed_records(self):
        dataset = {
            "records": [
                {"symbol": "IOC", "exchange": "NSE", "latestPrice": None, "priceDate": None},
                {"symbol": "BAD", "exchange": "NSE", "latestPrice": 50.0, "priceDate": "2026-12-10"}
            ]
        }

        def fake_fetch(sym):
            if sym == "BAD.NS":
                raise RuntimeError("network error")
            return {
                "latestPrice": 146.05,
                "previousClose": 145.0,
                "dayChangePct": 0.72,
                "priceDate": "2026-12-15",
                "priceSource": "Yahoo Finance"
            }

        count = apply_quotes(dataset, fetcher=fake_fetch)
        self.assertEqual(count, 1)
        self.assertEqual(dataset["records"][0]["latestPrice"], 146.05)
        self.assertEqual(dataset["records"][1]["latestPrice"], 50.0)


if __name__ == "__main__":
    unittest.main()
