"""Local sign-in and server-side sessions. Only a token digest is kept in SQLite."""

import hashlib
import re
import secrets
import sqlite3
import time
from collections import deque
from threading import Lock, BoundedSemaphore

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, SecretStr

from database import connection

COOKIE = "resumeiq_session"
LIFETIME = 12 * 3600
HASHER = PasswordHasher()
HASH_SLOTS = BoundedSemaphore(2)
ATTEMPTS = deque()
ATTEMPT_LOCK = Lock()


def browser_request(request: Request):
    """Restrict account endpoints to the local app and reject cross-origin requests."""
    origin = request.headers.get("origin")
    if (
        request.url.hostname not in {"127.0.0.1", "localhost", "::1"}
        or not request.headers.get("x-resumeiq")
        or request.headers.get("sec-fetch-site", "same-origin")
        not in {"same-origin", "none"}
        or (origin and origin != f"{request.url.scheme}://{request.headers['host']}")
    ):
        raise HTTPException(
            403, "Use ResumeIQ in the browser window opened by the local launcher."
        )


router = APIRouter(prefix="/api", dependencies=[Depends(browser_request)])


class Password(BaseModel):
    password: SecretStr


class Credentials(Password):
    username: str


class PasswordChange(Password):
    new_password: SecretStr


def password_value(value, new=False):
    raw = value.get_secret_value()
    if len(raw) > 128 or not raw.strip() or (new and len(raw) < 12):
        raise HTTPException(400, "Use a password of 12 to 128 characters.")
    return raw


def clean_name(value):
    name = value.strip()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{2,29}", name):
        raise HTTPException(
            400,
            "Use 3–30 letters, numbers, dots, dashes or underscores. Start with a letter or number.",
        )
    return name


def limit_attempts():
    # This is a single-user local process. Bound password work across all usernames.
    with ATTEMPT_LOCK:
        now = time.monotonic()
        while ATTEMPTS and ATTEMPTS[0] <= now - 60:
            ATTEMPTS.popleft()
        if len(ATTEMPTS) >= 24:
            raise HTTPException(
                429, "Too many account attempts. Wait one minute and try again."
            )
        ATTEMPTS.append(now)


def verify(encoded, value):
    try:
        with HASH_SLOTS:
            HASHER.verify(encoded, value)
    except VerifyMismatchError:
        raise HTTPException(401, "The username or password is incorrect.") from None


def token_digest(token):
    return hashlib.sha256(token.encode("utf8")).hexdigest()


def session_for(db, request):
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    return db.execute(
        """SELECT s.token_hash, s.user_id, s.guard, s.expires_at, u.username
                         FROM sessions s JOIN users u ON s.user_id=u.id
                         WHERE s.token_hash=? AND s.expires_at>?""",
        (token_digest(token), int(time.time())),
    ).fetchone()


def require_user(request: Request):
    if not request.cookies.get(COOKIE):
        raise HTTPException(401, "Please sign in first.")
    with connection() as db:
        session = session_for(db, request)
    if not session or session["guard"] != request.headers.get("x-resumeiq"):
        raise HTTPException(401, "This session has changed or expired. Sign in again.")
    return session


def user_info(row):
    return {key: row[key] for key in ("username", "guard", "expires_at")}


def start_session(db, request, response, user_id, username):
    token = secrets.token_urlsafe(32)
    guard = secrets.token_hex(20)
    now = int(time.time())
    db.execute("DELETE FROM sessions WHERE expires_at<=?", (now,))
    db.execute(
        "INSERT INTO sessions VALUES(?,?,?,?)",
        (token_digest(token), user_id, guard, now + LIFETIME),
    )
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        path="/api",
        max_age=LIFETIME,
        secure=request.url.scheme == "https",
    )
    return dict(username=username, guard=guard, expires_at=now + LIFETIME)


def expect_guest(db, request):
    if session_for(db, request):
        raise HTTPException(
            409, "An account is already signed in. Refresh the page before continuing."
        )


@router.get("/session")
def current_session(request: Request):
    if not request.cookies.get(COOKIE):
        return None
    with connection() as db:
        row = session_for(db, request)
        return user_info(row) if row else None


@router.post("/register", status_code=201)
def register(data: Credentials, request: Request, response: Response):
    name = clean_name(data.username)
    raw = password_value(data.password, new=True)
    limit_attempts()
    with HASH_SLOTS:
        encoded = HASHER.hash(raw)
    with connection() as db:
        expect_guest(db, request)
        try:
            cursor = db.execute(
                "INSERT INTO users(username,password_hash,created_at) VALUES(?,?,?)",
                (name, encoded, int(time.time())),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(
                409,
                "That username is taken on this computer. Sign in or choose another.",
            ) from None
        return start_session(db, request, response, cursor.lastrowid, name)


@router.post("/login")
def login(data: Credentials, request: Request, response: Response):
    name = clean_name(data.username)
    raw = password_value(data.password)
    limit_attempts()
    with connection() as db:
        expect_guest(db, request)
        user = db.execute("SELECT * FROM users WHERE username=?", (name,)).fetchone()
        if not user:
            with HASH_SLOTS:
                HASHER.hash(raw)
            raise HTTPException(401, "The username or password is incorrect.")
        verify(user["password_hash"], raw)
        db.execute("BEGIN IMMEDIATE")
        if not db.execute(
            "SELECT 1 FROM users WHERE id=? AND password_hash=?",
            (user["id"], user["password_hash"]),
        ).fetchone():
            raise HTTPException(401, "Sign in again with the current password.")
        return start_session(db, request, response, user["id"], user["username"])


@router.post("/logout")
def logout(response: Response, session=Depends(require_user)):
    with connection() as db:
        db.execute("DELETE FROM sessions WHERE token_hash=?", (session["token_hash"],))
    response.delete_cookie(COOKIE, path="/api", httponly=True, samesite="strict")
    return {"ok": True}


def check_password(db, session, password):
    limit_attempts()
    user = db.execute(
        "SELECT password_hash FROM users WHERE id=?", (session["user_id"],)
    ).fetchone()
    if not user:
        raise HTTPException(401, "Sign in again.")
    verify(user["password_hash"], password_value(password))
    return user["password_hash"]


@router.post("/password")
def change_password(
    data: PasswordChange,
    request: Request,
    response: Response,
    session=Depends(require_user),
):
    new = password_value(data.new_password, new=True)
    with connection() as db:
        old = check_password(db, session, data.password)
        if new == data.password.get_secret_value():
            raise HTTPException(400, "Choose a different new password.")
        with HASH_SLOTS:
            encoded = HASHER.hash(new)
        uid = session["user_id"]
        if (
            db.execute(
                "UPDATE users SET password_hash=? WHERE id=? AND password_hash=?",
                (encoded, uid, old),
            ).rowcount
            != 1
        ):
            raise HTTPException(409, "Your account changed. Sign in again.")
        db.execute("DELETE FROM sessions WHERE user_id=?", (uid,))
        db.execute("DELETE FROM recovery_codes WHERE user_id=?", (uid,))
        return start_session(db, request, response, uid, session["username"])


@router.delete("/account")
def delete_account(data: Password, response: Response, session=Depends(require_user)):
    with connection() as db:
        old = check_password(db, session, data.password)
        if (
            db.execute(
                "DELETE FROM users WHERE id=? AND password_hash=?",
                (session["user_id"], old),
            ).rowcount
            != 1
        ):
            raise HTTPException(409, "Your account changed. Sign in again.")
    response.delete_cookie(COOKIE, path="/api", httponly=True, samesite="strict")
    return {"ok": True}


class Reset(BaseModel):
    username: str
    recovery_code: SecretStr
    new_password: SecretStr


@router.post("/recovery")
def issue_code(data: Password, session=Depends(require_user)):
    """Replace the last recovery code, showing its plaintext only in this response."""
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        check_password(db, session, data.password)
        code = secrets.token_urlsafe(24)
        db.execute(
            "INSERT OR REPLACE INTO recovery_codes(user_id,digest) VALUES(?,?)",
            (session["user_id"], token_digest(code)),
        )
        return {"code": code}


@router.post("/reset")
def reset_password(data: Reset):
    name = clean_name(data.username)
    password = password_value(data.new_password, new=True)
    limit_attempts()
    code = data.recovery_code.get_secret_value().strip()
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            """SELECT u.id FROM users u JOIN recovery_codes c ON c.user_id=u.id
                           WHERE u.username=? AND c.digest=?""",
            (name, token_digest(code)),
        ).fetchone()
        if row is None:
            raise HTTPException(
                400, "The username or recovery code is invalid or already used."
            )
        uid = row["id"]
        with HASH_SLOTS:
            encoded = HASHER.hash(password)
        db.execute("UPDATE users SET password_hash=? WHERE id=?", (encoded, uid))
        db.execute("DELETE FROM recovery_codes WHERE user_id=?", (uid,))
        db.execute("DELETE FROM sessions WHERE user_id=?", (uid,))
        db.execute("DELETE FROM google_links WHERE user_id=?", (uid,))
    return {"ok": True}
