# ResumeIQ

[**Try the live demo**](https://resumeiq-studio.aromaticclematis128.chatgpt.site) · [Sample report](https://resumeiq-studio.aromaticclematis128.chatgpt.site/#sample) · [Video](docs/walkthrough.mp4) · [Sample PDF](docs/sample.pdf)

**Which project in your resume supports a job requirement?** ResumeIQ highlights skill matches, pairs requirements with relevant passages and shows how an edit changes the result. Try a fictional sample without an account.

![A data science internship report showing eight of ten skills matched](docs/dashboard.png)

## New in version 5

- **Application kit** turns selected project evidence into an editable cover letter. MiniLM helps rank the evidence. A template assembles the draft. Add a personal reason for applying, check the claims and export the letter.
- **Interview practice** draws questions from your projects, matched tools and skill gaps. Write answers, reveal hints and save your notes.
- **Compare CVs** checks a second file or pasted resume against the same job. Review skill changes, semantic match, wording similarity and writing checks side by side.
- **Highlighted job description** shows matched and missing skill mentions in context. A repeated term counts once towards coverage.
- **Local account recovery** uses a one-time code. Signup now suggests a correction for spaces. Google linking is optional and requires developer credentials.

![Adding a fictional Excel project changes skill coverage from 80 to 90 percent](docs/compare.png)

The desktop app uses React, FastAPI, SQLite, scikit-learn and a bundled MiniLM model. It runs on your computer. The separate browser build in this repository uses browser storage for history. The linked public demo has its own sign-in and cloud history. [See how they differ](docs/hosting.md).

[Architecture and privacy](docs/hosting.md) · [Demo script](docs/portfolio.md) · [Technical walkthrough](docs/interview.md) · [Test plan](docs/testing.md)

## An example you can reproduce

The fictional internship lists ten recognized skills. One additional Excel project brings the count from eight to nine. Both drafts score 41% on the semantic measure after rounding. A sentence can add a new skill without changing which passage is most relevant to each requirement.

Try [the original](examples/resume.txt) against [the revised draft](examples/resume-b.txt) using the same [job description](examples/role.txt). In the sample report, open **Application kit → Compare CVs** and use `resume-b.txt` for the second draft.

## Verify your copy

Run `python verify_project.py` from the folder containing this README. The check uses only Python’s standard library and verifies the model files, examples, documentation and interface. See the [GitHub upload guide](docs/github.md) for the steps to update an existing repository.

## Quick start on Windows

1. Install Python 3.12 with the Python launcher or PATH enabled.
2. Clone the project or extract the whole ZIP to a new folder. Keep the files together.
3. Double-click **Start.bat**. The first setup downloads Python packages and can take several minutes.
4. Keep the command window open. If the browser stays closed, open the address printed there. It normally uses http://127.0.0.1:8765 and picks another available port if needed.
5. Click **View sample report** to explore, or **Analyze my resume** to start with a blank form.

Press Ctrl+C in the command window to stop. The React interface is already built. Running the app only requires Python. Opening web/index.html directly skips the Python server and won't run the analyzer.

### Run in VS Code

Open the extracted folder that contains `launch.py` in VS Code. Open **Terminal → New Terminal**. In PowerShell, the shortest route is to run the Windows setup script.

```powershell
.\Start.bat
```

The script creates a virtual environment and installs the requirements. If you already use your own Python 3.12 environment, install the updated dependencies once, including the account libraries.

```powershell
python -m pip install -r requirements.txt
python launch.py
```

After that, use `python launch.py` with the same Python environment. To use the environment created by the batch script, run `.\.venv\Scripts\python.exe launch.py`. Use the address printed by the v5 terminal if another version is running.

## Local account setup

Use a unique username such as `demo_student`. Start with a letter or number and use 3–30 letters, numbers, underscores, dots or dashes. Avoid spaces. Choose a new private password of 12–128 characters.

**Set up recovery while you still know your password.** Click your account → **Create recovery code**, confirm the password and keep the displayed code in a safe place. Creating another code replaces it. For a reset, choose **Sign in → Forgot password?** and enter your username, code and new password. A successful reset consumes the code, disconnects linked Google sign-in and closes active sessions. Create a new code after signing back in. Password changes invalidate previous codes.

If you used v4, keep your existing data folder and stop the previous server before switching. A backup of the SQLite file is useful. The first account operation upgrades the tables in place. [Optional Google linking](docs/hosting.md) requires a configured OAuth client.

## Try local history in two minutes

[Watch the history walkthrough](docs/history.mp4). It shows how to save two versions of one application and compare their scores.

1. Open **View sample report**. Select **Save report → Create account**. Choose a local username and a password of 12 to 128 characters. There is no recovery email. Set up a recovery code after saving.
2. Name the report **First draft**. Review the storage notice and select **Save to history**. Click **Saved to history**. The first bar should show 80% skill coverage.
3. Open the first report, click **Edit inputs** and add “Verified monthly totals using Excel pivot tables.” to the fictional project under Campus Energy Dashboard. Keep the job posting unchanged. For a real resume, only include work you actually did.
4. Click **Analyze match**. Name and save the new report. Open **History**. Check that the score rose from 80% to 90% and **Excel** is listed as a new match. The difference is 10 percentage points.
5. Switch between the three chart metrics. Select an earlier or later version to compare, then click a bar to reopen a saved report. Try searching by title, renaming a version, exporting the original PDF summary, or removing a report.

The chart shows up to eight recent versions. The selectors compare any two remaining versions of the same job. The app ignores capitalization and repeated whitespace when grouping postings. Changes to words or punctuation start a separate group. Groups use the first remaining report name. Version numbers follow save order and are recalculated if you delete a report. Missing values appear as N/A, separate from a score of zero.

**Checklists.** Select a suggested edit on Overview or a day on Career plan. Use **Save report** to keep the current checked items. After saving, use **Save progress** at the top of that report for later changes. Two tabs cannot silently overwrite each other's checklist updates.

**Writing edits.** A report records the text you analyzed. Choose **Review in analyzer** to bring a revised draft back, then analyze and save it as a new report. Save a text copy of unfinished edits before leaving the writing coach.

**Account controls.** Select your username or initial to change the password, sign out or delete the account. Sign-out clears unsaved drafts in this browser. A password change closes other sessions. Deleting the account requires its current password and removes its reports from the database. Downloaded files remain separate.

## Explore the sample analysis

The sample pairs a fictional student resume with a data science internship. Start with **View sample report**. You can use each tab without leaving the report.

| Tab | What to try | What to look for |
| --- | --- | --- |
| Overview | Select the orange part of the chart, then Docker. | Eight of ten recognized skills appear in the resume. Excel and Docker are optional in this example. Both still count. |
| Semantic match | Compare the second and fourth job passages. | A project demonstrates model training. The line closest to the Excel and Docker requirement mentions neither tool. |
| Writing coach | Select the first bullet, then **Suggest rewrites** and **Use in draft**. | Check that 12,000 readings, Python and Pandas are preserved. Preview, undo or download the draft as TXT. |
| Career plan | Pick Docker, check off Day 1 and select **Save plan**. | Each project has its own checklist. A text download includes your progress. |
| Application kit | Draft a letter with two verified bullets, practice a question and compare a second CV. | The letter draws on the bullets you selected. Save the letter and practice answers as text files. |

Choose **Review in analyzer** and run the comparison again to score the edited text. The original file stays untouched. **Download PDF** summarizes the last completed analysis, including its first project plan. Save a specific checklist or edited draft separately before leaving the report.

## How to read the scores

| Measure | Sample | Method | Limitation |
| --- | --- | --- | --- |
| Skill coverage | 80% | Count unique recognized job skills also present in the resume. Divide by the number recognized in the job. | The 90-skill dictionary can miss terms. Negated mentions can still count. |
| Wording similarity | 22% | Fit TF-IDF to the two documents using single words and word pairs. Compare the vectors with cosine similarity. | Paraphrases can have little word overlap. |
| Semantic match | 41% | Find the most similar resume passage for each job passage, then average those similarities. | Two passages can cover the same topic even when a required tool is missing. |

The scores describe the submitted text. They cannot predict a hiring decision or reproduce an employer's screening system. N/A indicates unavailable information. Percentages may differ slightly across platforms.

### Inside the model

1. Split both inputs into passages, remove obvious contact details, common headings and repeated lines, and skip a recognizable short job title if other text follows. Long passages are split into 52-word chunks. Compare up to 32 job and 64 resume passages.
2. Tokenize each passage up to 128 tokens. Run the bundled, quantized all-MiniLM-L6-v2 model with ONNX Runtime on the CPU. Mean pool its unpadded token vectors and normalize the resulting 384 numbers.
3. Multiply the job and resume matrices to compute all pairwise cosine similarities. Clamp to the range from zero to one. Keep the best result for each job passage and average before rounding. The named skills below each pair are checked separately.
4. Cache the model, keeping user text and vectors out of the cache. If model loading fails, the interface marks semantic matching unavailable and labels rule-based edits.

### Writing and career advice

- Six checks cover contact email, skills, practical work, action verbs, measurable evidence and bullet length. Basic English checks flag up to 12 potential issues. Names and technical terms can be flagged incorrectly.
- Pick one of up to 30 detected bullets or enter a line of 3 or more words, up to 450 characters. Rules generate alternative wording and reject candidates that change the recognized skill set or sequence of numbers. MiniLM filters candidates below 0.68 cosine similarity to the source. The ranking gives 75% weight to source similarity and 25% to the best match across the first 12 job passages. The weights are design choices. Review every edit for accuracy. Some lines need no suggestion.
- Seventeen example roles each list six skills. At least two must match to show a role. Up to three roles are ranked by overlap with your resume, then the target posting. The planner prioritizes missing job skills, followed by an adjacent or existing skill. Nineteen project templates cover all 90 skills. These are practice suggestions, independent of live vacancies.

## A small retrieval experiment

Run this after Python setup.

```sh
python evaluate.py
```

The script searches the same 12 fictional resume lines for each of 12 short requirements. It prints misses and counts a tie for first place as a miss. In the bundled examples, MiniLM selected the intended line 12 times and TF-IDF twice. The examples deliberately use paraphrases to illustrate a difference in behavior. They are too small and selective to estimate real-world accuracy.

For instance, “Forecast product demand” should retrieve the sales prediction example. A keyword match can select a product review classifier because both mention “product”. Try adding a second forecasting example and see how the ranking changes.

## Where to look in the code

| Path | Responsibility |
| --- | --- |
| src/main.jsx, src/Home.jsx, src/ui.jsx | Routes, settings, navigation and dialogs |
| src/Analyzer.jsx, src/Report.jsx | File upload, charts, skill filters and excerpts |
| src/Accounts.jsx, src/Save.jsx | Sign-in, account settings and saving with explicit confirmation |
| src/History.jsx, src/Saved.jsx | Score trends, version comparison, search, saved report views |
| src/Kit.jsx, src/application.mjs | Highlighted terms, evidence ranking, letter, questions and second CV |
| google_login.py | Optional Google account linking and sign-in |
| hosting/ | Static browser build, document parsing and IndexedDB history |
| src/Coach.jsx | Passage pairs, writing review, editable draft and practice checklist |
| src/api.js, app.py | React requests, FastAPI endpoints, extraction and static file hosting |
| accounts.py, database.py, schema.sql | Account checks, session expiry and SQLite tables |
| analysis.py, history.py | Shared analysis pipeline, report ownership and saved versions |
| matching.py, semantic.py | Skill aliases, TF-IDF, local inference and passage comparison |
| writing.py, careers.py | English checks, rewrite selection, role profiles and project plans |
| report.py | PDF generation in memory |
| models/ | [Model provenance, file hashes](models/README.md) and [Apache 2.0 license](models/LICENSE.txt) |
| web/, examples/ | Prebuilt interface, font and notices, fictional sample documents |
| test_app.py, test_phase3.py, test_history.py, test_release.py, tests/ | Python unit and API tests, Playwright browser flows |

## Manual setup

From the project folder with Python 3.12 available, run the following commands in Windows Command Prompt.

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
python launch.py
```

On macOS or Linux, use these commands in a terminal.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python launch.py
```

For a local Docker installation, run these commands and open http://127.0.0.1:8765 in your browser.

```sh
docker build -t resumeiq .
docker run --rm -p 127.0.0.1:8765:8765 -v resumeiq-data:/data resumeiq
```

## Testing and frontend development

Run backend tests in the active Python environment.

```sh
python -m unittest -v
```

To change the interface, edit src/ and rebuild with Node.js 24. Refresh the browser after building.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
```

The Python and browser tests use temporary data directories, separate from your personal history. Playwright starts the local server on port 8896. The GitHub Actions workflow runs all three suites on pushes and pull requests. See [testing](docs/testing.md) for details of the browser storage checks. Keep the generated web/ files in the repository so Windows users can run the project without a JavaScript build step.

## Document handling

Use trusted resumes up to 5 MB and 40,000 characters per field. PDFs are limited to 15 pages. Text extraction may reorder columns and skip images, headers or text boxes. Paste text manually for scans. Check the extracted result before analysis.

### Where data lives in the local app

- The default launcher serves the app on the local computer. Guests can analyze resumes and export summaries without creating a database. The browser stores the theme preference and uses a session cookie when you sign in. Unsaved inputs and previews live in memory.
- **Save to history** stores a plain-text copy of the resume and job description, plus the analysis, report name, time and checklists. It omits the original uploaded file. These records persist through app restarts. Saving a new comparison runs analysis on the server. Reopening or exporting a saved snapshot uses its stored results.
- The default database is `%USERPROFILE%\.resumeiq\resumeiq.sqlite3` on Windows and `~/.resumeiq/resumeiq.sqlite3` on macOS or Linux. To use another directory, set `RESUMEIQ_DATA_DIR` before launching. The Docker command above uses a separate named volume. Keep the database and personal documents out of Git.
- Passwords are hashed with Argon2id. The SQLite file itself is **unencrypted**. Anyone with direct access to the file can read its report contents. Use fictional examples on shared computers, sign out when finished and keep backups private. This version is designed for loopback use on a trusted computer.
- The server expires sessions after 12 hours. The account endpoints accept local browser requests. Keep the local database and Python launcher on your own computer. The [public demo](https://resumeiq-studio.aromaticclematis128.chatgpt.site) uses a separate web build.

For the database relationships, implementation choices and a short presentation script, see the [interview guide](docs/interview.md).
