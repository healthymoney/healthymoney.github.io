# Changelog

## Unreleased — public market-data rights
- Removed TradingView embeds and the Yahoo Finance quote proxy.
- Disabled automated quote refresh until written public-display and redistribution rights are confirmed.
- Withheld numeric price fields from the public stock register; retain outbound exchange/provider links.
- Documented the SEBI 2026 educational-data lag and licensed-feed upgrade path.

## 0.1.3 — Initial GitHub baseline
- Preserve the existing HealthyMoney static application and multilingual starter content.
- Add repository documentation, pull request checklist and automated static/unit validation.
- Known issue: PIN-code location lookup not confirmed in the user's browser (560064); community events are samples only.
- Pending: mobile acceptance testing, real MP3 recordings, verified events, domain/trademark clearance and hosting setup.

## 0.1.2
- Add six-digit postal lookup, result parsing and error handling.

## 0.1.1
- Improve city aliases and PIN-code filtering.

## 0.1.0
- Initial static financial literacy, audio, analyzer and community MVP.

## v0.1.4
- Editorial layout with left navigation and right content; responsive stacking.
- Removed GPS and manual city inputs; automatic PIN lookup with limited local reference on network failure.
- Budget illustration with user-entered commitments and cash reserve; no investment recommendations.
- Added budget and PIN regression tests.

## v0.1.5
- Adaptive top menu replaces permanent sidebar.
- News source directory with household-relevance topic filters; no claim of live ingestion.

## v0.2.0
- Official PIB RSS candidate collector with date filtering, deduplication and relevance ranking; candidates remain unpublished workflow artifacts.
- Reviewed multilingual starter edition, source dates, radio playlist and hypothetical household cost calculator.
- Commercial publishers remain links; human editorial review and browser acceptance required.

## v0.2.1
- Compact typography and single-view hash navigation, with active menu state and back/forward support.
- Structured household wallet editorials and matching radio narration.
- Correct signed household scenario balance for existing shortfalls.

## v0.2.2
- Reel to Real homepage: vision, community values, health and financial education, knowledge sharing.
- Natural bottom footer and localized About, Contact, Privacy, Community Values, Editorial Standards and Financial & Health Disclaimer pages.
- Public GitHub feedback link with privacy warning; no fabricated contact information or private messaging.

## v0.2.3 — Reader-first summaries
- Expanded the three multilingual Read + Radio lessons with structured explanations, practical key points, everyday takeaways and further-learning resources.
- News stories now show their fuller editorial summary alongside the household wallet impact and action checklist before the original-source link.
- News-source directory cards explain what each publisher or official portal covers and why it may matter to a household before linking out.
- Added regression tests for content depth, localization and source links.

## v0.2.4 — Kindle-inspired light-blue reader theme
- Updated the visual palette to a soft ice-blue canvas with crisp paper reading cards and deep slate-navy navigation and footer surfaces.
- Added classic book serif typography across English (`Lora`), Hindi (`Noto Serif Devanagari`), and Kannada (`Noto Serif Kannada`), paired with clean sans-serif UI controls.
- Added persistent reader comfort controls for text size (`Small` to `XL`) and line spacing (`Compact`, `Book`, `Airy`) plus a scroll reading progress indicator, localized across all three languages.

## v0.2.5 — Merged News (Read & Radio), Health-to-Wealth bridge, and Dil Se Shorts/Live/Support
- Merged **News Read** and **News Radio** into a single **News** (`#news`) tab with an interest switcher (**Both Read & Radio**, **Read focus**, **Radio focus**) persisted locally, keeping navigation compact across six top-level tabs without adding extra tabs.
- Removed the Daily Briefing audio player from the **Read** section so reading stays focused on reviewed articles, books, and news sources, and moved the Daily Briefing player into the **Radio** section alongside stage-wise audio lessons.
- Added the "Money that makes health" habit-swap compounding calculator and persistent medical readiness checklist as separate sections inside **Health Analyzer** (`#health`), with WhatsApp/clipboard sharing.
- Merged 60-second multilingual Shorts (listen/read script now, ready for future video URLs), upcoming Live Community Sessions, and transparent SEBI-compliant Support & Partner + site-sharing sections inside **Dil Se** (`#dil-se`).
- Added localized UI strings across English, Hindi, and Kannada plus updated unit and browser tests.

## v0.2.6 — Top section navigation, Quick Find, Blog studio & sample minimization
- Added an explicit **Jump to section** navigation bar (`.page-subnav`) at the top of every multi-section page (`#home`, `#news`, `#money`, `#health`, `#dil-se`, `#blogs`) and fixed section-rail jumps so scrolling never redirects back to `#home`.
- Added client-side **Quick Find** search-as-navigation on `#home` to jump straight to lessons, calculators, books, health news, Shorts, and the blog editor.
- Minimized starter sample data in `data/content.json` (`articles` and `events`) down to **1** starter entry each (`isSample: true`) and replaced unrelated `"Sample edition"` labels on tools.
- Added an interactive **Write / Update Blog** workflow in `#blogs` plus **Publish as 1st Blog (replaces sample)** on `#home`, along with one-click clean `content.json` export (0 samples) and `docs/blog-publishing.md`.

## v0.2.7 — Two-section Money Analyzer (Owned vs Need Money / Debt)
- Split **Money Analyzer** (`#money`) into two focused sections with a persistent mode switcher (**Both Owned & Debt**, **Owned (Invest)**, **Need Money (Debt)**) and top section jump links:
  - **Owned (Invest)**: keeps the surplus/reserve check, household cost scenario, stock watchlist, and curated financial resources cleanly grouped inside `#money-owned`.
  - **Need Money (Debt Option Analyzer)**: analyzes borrowing requirements by **amount required (₹)** and **tenure (months)** across **Local / Personal Loan**, **Bank Overdraft**, **Home Loan Top-Up**, and **App-based Loan**, comparing monthly outflow, total interest, upfront fees, total repaid, and extra cost vs. the lowest-cost option (with RBI Sachet verification reminders). Fits in a single view with text wrapping on desktop and responsive 2-column comparison cards on smaller screens (no horizontal scrolling).
- Added localized Debt UI strings across English, Hindi, and Kannada plus unit and Playwright browser tests.


## Unreleased — Debt analyzer option-specific terms
- Keep one shared borrowing amount for all selected debt options.
- Move repayment tenure into each individual option alongside its annual interest rate and processing/other fee, so each offer can be compared using its own terms.
- Recalculate comparisons when any option-specific term changes and reject invalid selected-option inputs instead of silently excluding them.

## Unreleased — Debt form alignment
- Align debt labels on the left and their input controls on the right in consistent full-width rows.
- Keep the same field structure across phone, tablet and desktop widths, with compact spacing on small screens.

## Unreleased — Remove reader formatting controls
- Remove the non-functional font-size and line-spacing controls from the section rail.
- Use browser-relative text sizing and retain readable default line spacing so browser zoom and accessibility preferences remain available.

## Unreleased — Unclipped laptop/tablet submenus, zero-cost live NSE quotes & Safari local repo sync
- Fixed laptop and tablet header submenu dropdowns clipping or collapsing immediately on click by switching `#siteHeader` to `overflow: visible`, moving `.menu-probe` offscreen, right-aligning the rightmost dropdown groups, and stabilizing compact/non-compact `ResizeObserver` measurements.
- Added zero-cost live NSE market price updates: `/api/quotes` public Yahoo Finance proxy in `server.js` (with 3-minute cache), manual **Refresh live prices** button + personal watchlist live price rows in **Money Analyzer**, plus `scripts/update_stock_prices.py` and `docs/update-stock-prices-workflow.yml` to keep static `data/stock-performance.json` fresh on weekday closes.
- Added `/sync.html` so Chromium browsers can write updated files directly to `/Volumes/NVDocs/HealthyMoney` and Apple Safari users can run a single downloaded `sync-healthymoney.command` script instead of copying individual files.

