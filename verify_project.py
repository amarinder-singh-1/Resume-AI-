"""Check the checkout before installing anything, including after a GitHub upload."""
from hashlib import sha256
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
DIGESTS = {
    "models/model.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    "models/tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
}


def verify():
    required = set("""
        .dockerignore .gitignore .gitattributes .github/workflows/test.yml
        verify_project.py Start.bat Dockerfile README.md requirements.txt package.json package-lock.json
        app.py accounts.py analysis.py careers.py database.py evaluate.py export_catalog.py
        google_login.py history.py launch.py matching.py report.py schema.sql semantic.py writing.py
        playwright.config.js tailwind.config.js test_app.py test_phase3.py test_history.py test_release.py
        tests/resume.spec.js models/LICENSE.txt models/README.md
        src/main.jsx src/style.css src/assets.cjs src/index.html src/mark.svg src/api.js src/application.mjs
        src/Accounts.jsx src/Analyzer.jsx src/Coach.jsx src/History.jsx src/Home.jsx src/Kit.jsx
        src/Report.jsx src/Save.jsx src/Saved.jsx src/ui.jsx src/catalog.json
        web/app.js web/style.css web/app.js.LEGAL.txt web/index.html web/manrope.woff2
        web/mark.svg web/NOTICES.txt web/Manrope-LICENSE.txt
        examples/resume.txt examples/resume-b.txt examples/role.txt examples/resume.pdf examples/resume.docx
        hosting/BrowserAccount.jsx hosting/api.mjs hosting/build.mjs hosting/engine.mjs
        hosting/package.json hosting/package-lock.json hosting/ORT-LICENSE.txt
        hosting/playwright.config.cjs hosting/browser.spec.cjs
    """.split()) | DIGESTS.keys()
    readme = ROOT / "README.md"
    if readme.exists():
        for target in re.findall(r"\]\(([^)]+)\)", readme.read_text(encoding="utf-8")):
            if "://" not in target and not target.startswith("#"):
                required.add(target.split("#")[0])
    failures = []
    for name in sorted(required):
        file = ROOT / name
        if not file.is_file() or file.stat().st_size == 0:
            failures.append(f"Missing or empty file: {name}")
        elif name in DIGESTS and sha256(file.read_bytes()).hexdigest() != DIGESTS[name]:
            failures.append(f"Unexpected model contents: {name}")
    if failures:
        raise SystemExit("\n".join(failures))
    print(f"Checked {len(required)} required files. Model and tokenizer checksums match.")


if __name__ == "__main__":
    verify()
