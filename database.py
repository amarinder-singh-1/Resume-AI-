"""Local storage lives outside the source tree. Each request owns its connection."""

import os
import sqlite3
from contextlib import contextmanager, closing
from pathlib import Path
from threading import Lock

_SCHEMA = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
_SETUP = Lock()


def database_file():
    root = os.environ.get("RESUMEIQ_DATA_DIR")
    return (Path(root) if root else Path.home() / ".resumeiq") / "resumeiq.sqlite3"


@contextmanager
def connection():
    path = database_file()
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    with closing(sqlite3.connect(path, timeout=8)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("PRAGMA secure_delete = ON")
        if db.execute("PRAGMA user_version").fetchone()[0] < 2:
            with _SETUP:
                db.executescript(
                    "BEGIN IMMEDIATE;\n"
                    + _SCHEMA
                    + "\nPRAGMA user_version = 2;\nCOMMIT;"
                )
            if os.name == "posix":
                path.chmod(0o600)
        with db:
            yield db
