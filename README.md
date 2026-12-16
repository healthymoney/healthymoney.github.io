# HealthyMoney
Run `python3 -m http.server 8000` in this directory and open http://localhost:8000. Upload contents to a GitHub repository; Settings > Pages > Deploy from a branch > main / root. Alternatively upload to Cloudflare Pages static hosting. Free tiers subject to provider terms.
Edit data/content.json to publish translations, dated articles, asset factors and confirmed events. Add MP3s as audio/lesson-1-en.mp3, audio/lesson-1-hi.mp3, audio/lesson-1-kn.mp3 (repeat for other IDs). No audio files are bundled. Speech depends on installed browser voices. Location is opt-in and approximate; timezone cannot identify Bengaluru. Events are examples; add a real HTTPS RSVP URL before publishing. No live news, accounts or RSVP storage. Sample articles are short starter copy, not 200-word editorial editions. Analyzer compares concepts, not actual investment availability or allocations. Review regulatory requirements before commercial launch.

## v0.1.2
Working brand: HealthyMoney (not trademark cleared). Six-digit PIN lookup uses https://api.postalpincode.in, a third-party service requiring internet and browser CORS support. Only PIN is sent; postal results are distinct from example events. Confirm provider terms before commercial launch.

## v0.1.3
Renamed to HealthyMoney. Brand chosen by project owner; domain and trademark clearance pending. Postal lookup unchanged.

## Development workflow
The initial baseline is the only direct setup commit to `main`. For each subsequent update, create a `fix/`, `feature/`, `content/` or `docs/` branch from current `main`, commit changes, open a pull request, review changes and require passing CI before squash-merging. Never force-push `main`. Keep CHANGELOG.md current. Branch protection must be configured in GitHub Settings separately.

Run checks locally with Node.js 22 (no npm dependencies):

```sh
node --check app.js
node --test tests/*.test.cjs
```

CI checks static files, translation structure, and isolated filtering/postal response functions. It does not call the live postal API or test real browser audio, geolocation or mobile layout. PIN 560064 lookup is a known unverified browser issue; mobile testing is deferred until final acceptance.

## v0.1.4
The analyzer subtracts user-entered commitments and cash reserve from available money. It is an educational cash-flow illustration, not an asset allocation. PIN lookup sends the entered PIN to the external postal service; a small local reference covers selected Bengaluru PINs when the service fails. No GPS permission is used. Live postal service and browser acceptance testing remain pending.

## News editorial workflow (v0.2.0)
Run `python3 -m unittest discover -s scripts -p 'test_*.py'` and `python3 scripts/collect_news.py`. Scheduled candidate workflow stores artifacts only; never automatically edits public content. Review the original official source and dates, write original summaries in all three languages, and add reviewed stories to `data/content.json` via PR. Commercial feeds are not scraped. Radio uses available browser voices and needs a user gesture. Household impact scenarios are hypothetical and calculated locally. The collection schedule is approximate, not guaranteed. No AI service or paid API is required.

## Editorial and navigation v0.2.1
See `docs/news-editorial.md` for the mandatory news structure and exclusion rule. Navigation uses hash routes, one visible section at a time. Browser functional checks are separate from device acceptance and live external-service checks.

## Mission and community (v0.2.2)
The homepage describes the aspirational Reel to Real mission. Information pages and disclaimers are localized. Feedback uses public GitHub Issues; do not submit sensitive information. No dedicated support email, private messaging or confidential counselling is offered. The footer stays at the bottom on short pages without covering content.


## Public market quotes

The watchlist uses an embedded TradingView mini symbol overview for direct, display-only quotes and charts. It does not extract prices into the site dataset or calculate performance from widget values. Exchange coverage and delays vary; see [market quote limitations and licensing](docs/market-quotes.md). Because HealthyMoney has optional paid offerings, confirm TradingView's commercial-use permission before relying on the widgets in a monetised production service.
