import datetime as dt
import json
import pathlib
import urllib.error
import urllib.parse
import urllib.request

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
DEFAULT_DATA_PATH = pathlib.Path(__file__).resolve().parent.parent / "data" / "stock-performance.json"
PRICE_SOURCE = "Yahoo Finance public NSE feed (free delayed/EOD)"


def yahoo_symbol_for_record(record):
    symbol = str(record.get("symbol") or "").strip().upper()
    if not symbol:
        return ""
    if "." in symbol or symbol.startswith("^"):
        return symbol
    exchange = str(record.get("exchange") or "NSE").strip().upper()
    if exchange == "BSE":
        return f"{symbol}.BO"
    return f"{symbol}.NS"


def parse_yahoo_chart(raw_bytes):
    payload = json.loads(raw_bytes.decode("utf-8"))
    results = (payload.get("chart") or {}).get("result") or []
    if not results:
        raise ValueError("Missing chart result")
    meta = results[0].get("meta") or {}
    price = meta.get("regularMarketPrice")
    if price is None or float(price) <= 0:
        raise ValueError("Invalid regularMarketPrice")
    rounded_price = round(float(price), 2)
    prev_raw = meta.get("chartPreviousClose")
    if prev_raw is None:
        prev_raw = meta.get("previousClose")
    prev_close = round(float(prev_raw), 2) if prev_raw is not None and float(prev_raw) > 0 else None
    day_pct = None
    if prev_close:
        day_pct = round(((rounded_price - prev_close) / prev_close) * 100, 2)
    market_time = meta.get("regularMarketTime")
    if market_time is not None:
        price_date = dt.datetime.fromtimestamp(int(market_time), tz=IST).strftime("%Y-%m-%d")
    else:
        price_date = dt.datetime.now(tz=IST).strftime("%Y-%m-%d")
    return {
        "latestPrice": rounded_price,
        "previousClose": prev_close,
        "dayChangePct": day_pct,
        "priceDate": price_date,
        "priceSource": PRICE_SOURCE,
    }


def fetch_quote(yahoo_symbol):
    hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]
    last_err = None
    for host in hosts:
        url = f"https://{host}/v8/finance/chart/{urllib.parse.quote(yahoo_symbol)}?interval=1d&range=5d"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return parse_yahoo_chart(resp.read())
        except (urllib.error.URLError, ValueError, TimeoutError, json.JSONDecodeError) as exc:
            last_err = exc
    raise RuntimeError(f"Unable to fetch quote for {yahoo_symbol}: {last_err}")


def apply_quotes(dataset, fetcher=fetch_quote):
    records = dataset.get("records") or []
    updated = 0
    for rec in records:
        ysym = yahoo_symbol_for_record(rec)
        if not ysym:
            continue
        try:
            quote = fetcher(ysym)
        except Exception:
            continue
        rec["latestPrice"] = quote["latestPrice"]
        rec["priceDate"] = quote["priceDate"]
        if quote.get("previousClose") is not None:
            rec["previousClose"] = quote["previousClose"]
        if quote.get("dayChangePct") is not None:
            rec["dayChangePct"] = quote["dayChangePct"]
        rec["priceSource"] = quote["priceSource"]
        updated += 1
    return updated


def main(data_path=DEFAULT_DATA_PATH):
    path = pathlib.Path(data_path)
    dataset = json.loads(path.read_text(encoding="utf-8"))
    count = apply_quotes(dataset)
    path.write_text(json.dumps(dataset, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated {count} stock records in {path}")
    return count


if __name__ == "__main__":
    main()
