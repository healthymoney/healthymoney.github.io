# HealthyMoney Blog Writing & Updating Process

HealthyMoney uses a simple, database-free static editorial workflow powered by `data/content.json`. Every change is versioned in GitHub and verified automatically by CI before going live.

## 1. Starter Sample Policy (1 Sample → 0 Samples)

- Before your first real post is added, `data/content.json` keeps **at most 1** clearly marked starter sample (`"isSample": true`) in `articles` and `events`.
- As soon as you publish your **1st real idea or blog post**, the starter sample is automatically replaced so **zero sample data** remains on the site or in `data/content.json`.

## 2. How to Write Your 1st Idea or New Blog

1. Open the **Blogs** tab (`#blogs`) and jump to **02. Write / Update Blog** (`#blogWriter`), or write an idea directly on **Home → Share 1st Idea** (`#share-idea`).
2. Fill in:
   - **Post ID (slug)**: short URL-safe ID (e.g. `monthly-grocery-buffer`).
   - **Audience stage**: Students (`0`), Salaried Workers (`1`), or Shopkeepers & Families (`2`).
   - **Headline**, **Short summary**, **Full article details**, **3 practical points** (one per line), and **Everyday takeaway**.
   - **Verified reference title & HTTPS URL** (e.g. `https://www.rbi.org.in/FinancialEducation/`).
3. Click **Publish & replace sample now** to preview your post live inside `#blogs` and `#news` (`Audio lessons`). All starter sample tags disappear immediately.
4. Click **Download clean `content.json` (0 samples)** (or **Copy article JSON**). The downloaded file already removes every `"isSample": true` entry cleanly.

## 3. How to Update an Existing Blog

1. Open **Blogs → Write / Update Blog** (`#blogWriter`).
2. Switch mode to **Update existing post** and choose the article from **Select post to update**.
3. Edit the headline, summary, details, key points, takeaway, or source URL.
4. Preview live in browser, then click **Download clean `content.json`**.

## 4. Publishing Permanently to `healthymoney.github.io`

1. Replace `data/content.json` in your local repository clone (or paste into GitHub's online editor on a feature branch).
2. Add optional localized audio files at `audio/<post-id>-en.mp3`, `audio/<post-id>-hi.mp3`, and `audio/<post-id>-kn.mp3`.
3. Add Hindi (`hi`) and Kannada (`kn`) translations in `data/content.json` before merging so all three languages stay complete.
4. Verify locally and commit on a branch:
   ```sh
   node --check app.js tests/baseline.test.cjs tests/browser.spec.mjs
   node --test tests/*.test.cjs
   python3 -m unittest discover -s scripts -p 'test_*.py'
   ```
5. Open a Pull Request to `main` and merge once all CI checks pass.

## Editorial Standards Checklist

- Plain, calm household guidance (no stock tips, guaranteed returns, or medical diagnosis).
- Include a real, verified HTTPS source link and `YYYY-MM-DD` date.
- Zero `isSample` entries once real content is committed.
