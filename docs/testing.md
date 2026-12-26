# Reproduce the checks

Use Python 3.12 and Node.js 24 from the project root. The Python checks use temporary databases. The browser checks launch their own loopback servers and use isolated browser contexts.

```sh
python verify_project.py
python -m pip install -r requirements.txt
python -m unittest -v
python evaluate.py
npm ci
npm run build
npx playwright install chromium
npm test
npm ci --prefix hosting
npm --prefix hosting run build
npx playwright test --config hosting/playwright.config.cjs
```

| Suite | Coverage |
| --- | --- |
| Python | File extraction, sample, model inference and fallback, rewrite constraints, skill aliases, accounts, recovery, mocked Google access, saved reports and PDFs |
| Desktop browser | Three upload formats, passage comparison, download, coach, plan, application kit, saved versions, progress, rename and deletion, phone layout and theme |
| Browser-only | Model inference, IndexedDB persistence, report deletion, PDF export, DOCX and PDF reading, absence of backend requests during the test |

After editing the Python skill dictionary, examples or career catalog, run `python export_catalog.py` before the frontend build. Include the updated `src/catalog.json` and `web/` files in the commit.

## Manual smoke test

Open the sample and confirm eight matches, two gaps, 41% semantic match and 22% wording similarity. Compare with `examples/resume-b.txt`. Expect Excel to become a match and Docker to remain a gap. Then open the sample report PDF and check that it contains the assessment without the student’s email address.

The workflow does not perform a live Google login, run Windows batch files on a Windows machine or publish a site.
