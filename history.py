"""Saved comparisons are scoped to the signed-in account in every query."""

import hashlib
import json
import time

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StrictInt

from accounts import browser_request, require_user
from analysis import Pair, analyze
from database import connection
from report import make_pdf

router = APIRouter(prefix="/api/reports", dependencies=[Depends(browser_request)])


class Progress(BaseModel):
    tips: list[StrictInt] = Field(default_factory=list, max_length=20)
    days: dict[int, list[StrictInt]] = Field(default_factory=dict, max_length=3)


class Title(BaseModel):
    title: str = Field(max_length=80)


class Snapshot(Pair, Title):
    progress: Progress = Field(default_factory=Progress)


class Update(Progress):
    revision: int = Field(ge=0)


def title_text(value):
    title = " ".join(value.split())
    if not title:
        raise HTTPException(400, "Give your report a name.")
    return title


def job_key(role):
    # Keep materially different postings in separate series.
    canonical = " ".join(role.casefold().split())
    return hashlib.sha256(canonical.encode()).hexdigest()


def checklist(progress, report):
    def valid(values, size):
        if len(set(values)) != len(values) or any(i < 0 or i >= size for i in values):
            raise HTTPException(400, "A checklist entry is out of range.")

    plans = report["career"]["plans"]
    valid(progress.tips, len(report["tips"]))
    valid(progress.days.keys(), len(plans))
    for i, items in progress.days.items():
        valid(items, len(plans[i]["steps"]))
    return json.dumps(dict(tips=progress.tips, days=progress.days))


def get_owned(db, uid, rid):
    if not 0 < rid < 2**63:
        raise HTTPException(404, "Report not found.")
    row = db.execute(
        "SELECT * FROM reports WHERE user_id=? AND id=?", (uid, rid)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Report not found.")
    return row


def card(row):
    return dict(
        id=row["id"],
        title=row["title"],
        created_at=row["created_at"],
        job_key=row["job_key"],
        revision=row["revision"],
        progress=json.loads(row["progress"]),
        **json.loads(row["summary"])
    )


@router.post("", status_code=201)
def save(data: Snapshot, session=Depends(require_user)):
    title = title_text(data.title)
    result = analyze(data)
    summary = {k: result[k] for k in ("score", "similarity", "found", "gaps")}
    summary["semantic"] = result["semantic"]["score"]
    progress = checklist(data.progress, result)
    uid = session["user_id"]
    with connection() as db:
        # Recheck authorization after the potentially long model inference.
        db.execute("BEGIN IMMEDIATE")
        if not db.execute(
            "SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires_at>?",
            (uid, session["token_hash"], int(time.time())),
        ).fetchone():
            raise HTTPException(401, "Please sign in again.")
        cursor = db.execute(
            """INSERT INTO reports
           (user_id,title,created_at,job_key,resume,role,analysis,summary,progress)
           VALUES(?,?,?,?,?,?,?,?,?)""",
            (
                uid,
                title,
                int(time.time() * 1000),
                job_key(data.role),
                data.resume,
                data.role,
                json.dumps(result),
                json.dumps(summary),
                progress,
            ),
        )
        return card(get_owned(db, uid, cursor.lastrowid))


@router.get("")
def history(session=Depends(require_user)):
    with connection() as db:
        rows = db.execute(
            """SELECT id,title,created_at,job_key,summary,progress,revision
                         FROM reports WHERE user_id=? ORDER BY id DESC""",
            (session["user_id"],),
        )
        return [card(row) for row in rows]


@router.get("/{rid}")
def open_report(rid: int, session=Depends(require_user)):
    with connection() as db:
        row = get_owned(db, session["user_id"], rid)
        return dict(
            saved=card(row),
            pair=dict(
                resume=row["resume"],
                role=row["role"],
                filename=row["title"],
                sample=False,
            ),
            report=json.loads(row["analysis"]),
        )


@router.get("/{rid}/pdf")
def report_pdf(rid: int, session=Depends(require_user)):
    with connection() as db:
        row = get_owned(db, session["user_id"], rid)
    return Response(make_pdf(json.loads(row["analysis"])), media_type="application/pdf")


@router.patch("/{rid}")
def rename(rid: int, data: Title, session=Depends(require_user)):
    uid = session["user_id"]
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        get_owned(db, uid, rid)
        db.execute(
            "UPDATE reports SET title=? WHERE id=? AND user_id=?",
            (title_text(data.title), rid, uid),
        )
        return card(get_owned(db, uid, rid))


@router.put("/{rid}/progress")
def set_progress(rid: int, data: Update, session=Depends(require_user)):
    uid = session["user_id"]
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        row = get_owned(db, uid, rid)
        progress = checklist(data, json.loads(row["analysis"]))
        updated = db.execute(
            """UPDATE reports SET progress=?,revision=revision+1
                    WHERE id=? AND user_id=? AND revision=?""",
            (progress, rid, uid, data.revision),
        )
        if not updated.rowcount:
            raise HTTPException(
                409,
                "Progress was updated in another tab. Reopen this report from History.",
            )
        return card(get_owned(db, uid, rid))


@router.delete("/{rid}")
def remove(rid: int, session=Depends(require_user)):
    uid = session["user_id"]
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        get_owned(db, uid, rid)
        db.execute("DELETE FROM reports WHERE id=? AND user_id=?", (rid, uid))
    return {"ok": True}
