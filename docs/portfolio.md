# A 90-second demo

1. **Open the sample.** Show how an internship posting mentions ten recognized skills. Maya’s fictional resume mentions eight. Click Docker and explain why an optional requirement can still count as a gap.
2. **Show the evidence.** Open Semantic match and choose the second requirement. MiniLM connects model building with the training project. Choose the final requirement and point out that the closest line mentions neither Excel nor Docker.
3. **Test one change.** Open Application kit → Compare CVs. Upload [the revised resume](../examples/resume-b.txt) and select **Compare resumes**. Skill coverage rises from 80% to 90%. The rounded semantic score stays at 41%. Explain how these metrics answer different questions.
4. **Close with a limitation.** Keyword overlap cannot establish proficiency. Before using a rewrite, verify the action, tools and numbers against the underlying work.

For a longer demo, show the [history recording](history.mp4). Use fictional data when demonstrating saved reports.

## Portfolio summary

ResumeIQ is a local resume comparison application built with React, FastAPI, SQLite and ONNX Runtime. It compares up to 90 named skills, ranks resume passages against job requirements, and tracks changes across saved drafts. It includes a reproducible sample, API tests and browser tests.

When discussing your contribution, describe the parts you personally developed, tested or extended. The 12-query example in `evaluate.py` illustrates a retrieval task. It does not measure hiring accuracy.
