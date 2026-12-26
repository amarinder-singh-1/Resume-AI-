"""Export one dictionary for the browser app and the desktop highlight view."""

import json
from pathlib import Path

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
from careers import PROJECTS, ROLES
from matching import GROUP_FOR, ALIASES
from writing import BASE, FIXES, PAST


def emit():
    data = dict(
        groups=GROUP_FOR,
        aliases=ALIASES,
        roles=ROLES,
        projects=PROJECTS,
        stop=sorted(ENGLISH_STOP_WORDS),
        fixes=FIXES,
        base=BASE,
        past=PAST,
        sample={
            k: Path("examples", k + ".txt").read_text(encoding="utf-8")
            for k in ["resume", "role"]
        },
    )
    Path("src/catalog.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    emit()
