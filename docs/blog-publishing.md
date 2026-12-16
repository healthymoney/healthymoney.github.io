# HealthyMoney Editorial Publishing Workflow

The public website is read-only for blog articles. Visitors can read published articles and browse the blog resources; the **Write / Update Blog** editor and publishing guide are not exposed in the public interface.

## Owner-only publishing process

1. Work in a local clone of `healthymoney/healthymoney.github.io`.
2. Start a dedicated feature branch from the latest `main`:
   ```sh
   git checkout main
   git pull origin main
   git checkout -b content/<short-article-topic>
   ```
3. Edit `data/content.json` and update the `blogs` array. Preserve the existing schema:
   - `id`: unique URL-safe identifier.
   - `date`: publication date in `YYYY-MM-DD` format.
   - `category`: audience index (0 Students, 1 Salaried Workers, 2 Shopkeepers & Families).
   - `title`, `body`, `details`, `points`, `takeaway`: provide English (`en`), Hindi (`hi`) and Kannada (`kn`) content.
   - `resourceTitle` and `resourceUrl`: a verified reference; use HTTPS.
4. Run the checks locally:
   ```sh
   node --check app.js tests/baseline.test.cjs tests/browser.spec.mjs
   node --test tests/*.test.cjs
   python3 -m unittest discover -s scripts -p 'test_*.py'
   ```
5. Commit and push the branch:
   ```sh
   git add data/content.json
   git commit -m "content: add or update <article-topic>"
   git push -u origin content/<short-article-topic>
   ```
6. Open a Pull Request from the feature branch to `main`. Review the article, translations, links and CI checks.
7. Merge only after approval and all required checks pass. GitHub Pages then publishes the updated article from `main`.

## Editorial checklist

- Write practical, calm household guidance; avoid stock tips, guaranteed returns, or medical diagnosis.
- Use trustworthy, verified sources and a publication date.
- Keep all three language versions complete.
- Do not add credentials, private drafts, or unpublished personal data to the public repository.
- Keep public articles in `data/content.json`; the site itself does not provide a public article editor.

## Syncing updates from AI Studio to `/Volumes/NVDocs/HealthyMoney`

1. Open `/sync.html` in your AI Studio preview window.
2. In **Chrome / Edge / Brave**, click **Select /Volumes/NVDocs/HealthyMoney & Write Directly** to write all modified files straight into your local repo folder.
3. In **Apple Safari** (which restricts direct folder write from websites), click **Download 1-Click Safari Sync Script (.command)** and run `bash ~/Downloads/sync-healthymoney.command` to apply every updated file into `/Volumes/NVDocs/HealthyMoney` and run all checks in one step.

