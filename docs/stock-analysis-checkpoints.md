# Stock analysis checkpoints

Use this checklist for every stock before it is added to the watchlist or published as a HealthyMoney stock-research article. The checklist is intentionally extensible: add Level 2, Level 3, etc. as further criteria are agreed.

## Level 1 — Fundamental growth and quality

Record the value, unit, financial period, source URL and source date for every metric.

| Check | Pass condition | Required evidence |
|---|---|---|
| Sales growth | Latest annual sales growth (%) is greater than 3-year sales growth (%) | Latest annual result and 3-year sales growth |
| Profit growth | Latest annual profit growth (%) is greater than 3-year profit growth (%) | Latest annual result and 3-year profit growth |
| Market capitalisation | Greater than ₹1,000 crore | Market cap and valuation date |
| P/E ratio | Less than 50 | P/E and valuation date |
| ROE 5-year growth | Greater than 15% | ROE 5-year growth value and its period definition |

**Interpretation note:** The supplied screener image says “Return on equity 5years growth > 15”. The UI therefore labels this as “ROE 5Y growth (%)”; do not substitute average ROE or another ROE measure without changing the criterion definition. The image's market-cap unit is not visible; the watchlist uses ₹ crore as the explicit India-market convention. Confirm or revise this unit if the original screener uses another unit.

## Checkpoint outcomes

- **PASS:** the supplied numeric value satisfies the stated comparison.
- **FAIL:** the supplied numeric value does not satisfy it. Keep the failure visible; do not describe the stock as Level 1-qualified.
- **PENDING:** value is unavailable or cannot be compared. Record `null` for an unavailable metric and its status as PENDING; never fabricate a value or treat missing data as a pass.
- **READY FOR REVIEW:** all five checks pass and a dated HTTPS source URL is recorded. This is not an automatic buy signal or publication approval; complete the technical, news, risk, valuation-context and editorial review as well.

## Before publication

1. Confirm the stock symbol, exchange, company name and analysis date.
2. Complete all Level 1 values and retain a dated source URL.
3. Review the comparison periods and units; use comparable annual periods.
4. Explain any exceptional one-off earnings, negative/volatile growth, debt, dilution, promoter/governance or sector risks in the written analysis.
5. Add technical structure, catalysts/news, valuation context, downside risks and an invalidation/monitoring condition as separate analysis layers.
6. Verify the published suggested/entry price and its date against the article's original research snapshot.
7. Publish only after a human editor reviews the evidence and the full analysis. A Level 1 pass alone is not a recommendation.

## Watchlist behaviour

The watchlist stores checkpoint inputs locally in the reader's browser. Values are reader-entered, not independently verified by HealthyMoney. Add a source URL and source date; re-check values before relying on them. Do not represent a reader's local checkpoint as an editorially verified published analysis.


## Published-stock performance baselines

The public performance register contains all 16 unique companies mentioned in the 13, 15, 16 and 17 December 2026 stock research. If a published article states a dated reference close, retain that exact figure. If an earlier video/article names a stock but provides no entry price, a dated historical exchange close may be used only as a **market-reference baseline**, with the source URL and an explicit note that it is not a suggested entry or recommendation. Never invent a suggested entry price or current price. Keep current price and date reader-entered.


## Publication treatment for failed or pending checkpoints

A stock may be covered in an educational research article even when one or more Level 1 checks are FAIL or PENDING, provided the results, data dates, source links and limitations are disclosed. The article must not label it Level 1-qualified or READY FOR REVIEW. The automated data gate validates that checkpoint evidence is complete and internally consistent; it does not convert a failed metric into a pass or suppress the stock from the dated research register. Human editorial review remains required.
