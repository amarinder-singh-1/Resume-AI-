# How ResumeIQ compares two documents

## Follow a request

The analyzer sends a PDF, DOCX or TXT file to the extraction endpoint, or accepts pasted text. The reviewer can correct the text before clicking **Analyze match**. The React interface sends the resume and posting to `POST /compare`. The same Python analysis function powers guest comparisons, new snapshots and fresh PDF exports.

| Question | Implementation | Important limit |
| --- | --- | --- |
| Which tools appear? | `matching.py` searches 90 skills and aliases, captures excerpts and counts unique job skills. | A negated or optional mention still counts. |
| How similar is the wording? | TF-IDF represents individual terms and adjacent pairs. A dot product compares normalized vectors. | Paraphrases can share very few terms. |
| Which sentence supports a requirement? | `semantic.py` mean-pools MiniLM token vectors, normalizes them and selects the closest passage for each job requirement. | The same line can win more than once. Inspect the selected text. |
| How are changes tracked? | `history.py` groups versions by normalized posting and saves each analysis as a snapshot. | Editing the wording of the job can start a different series. |

## Why combine these measures?

Adding an Excel bullet to the sample creates a new dictionary match. The best supporting line for each passage may still be the same. Comparing the individual scores exposes this difference. The application leaves a missing score unavailable when a method has insufficient input or the model cannot load.

## Data and accounts

The SQLite schema links users to sessions, reports, recovery codes and optional Google identities. Report reads and mutations include the signed-in user ID. A progress update includes the revision seen by the browser. If another tab changed the record, the server rejects an outdated revision and requests a fresh view.

## An experiment worth extending

Add realistic distractor lines to `evaluate.py`, label the intended evidence independently, and keep a separate evaluation set. Measure top-one retrieval and inspect ties. Report the number and type of examples alongside each result. A larger, less selective evaluation may give very different scores.
