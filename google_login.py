"""Optional Google login for an existing local account. Never associate by email."""

import os
import secrets
import time
import sqlite3
from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse
from accounts import (
    Password,
    router,
    require_user,
    check_password,
    session_for,
    start_session,
    limit_attempts,
)
from database import connection

CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
CALLBACK = "http://127.0.0.1:8765/api/google/callback"
provider = None


def configure_google(app):
    global provider
    if CLIENT_ID and CLIENT_SECRET:
        from authlib.integrations.starlette_client import OAuth
        from starlette.middleware.sessions import SessionMiddleware

        app.add_middleware(
            SessionMiddleware,
            secret_key=secrets.token_urlsafe(42),
            max_age=600,
            same_site="lax",
            session_cookie="riq_google",
            path="/api/google",
        )
        provider = OAuth().register(
            "google",
            client_id=CLIENT_ID,
            client_secret=CLIENT_SECRET,
            server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
            client_kwargs={"scope": "openid", "code_challenge_method": "S256"},
        )
    app.add_api_route("/api/google/callback", callback, methods=["GET"])


def configured(request):
    return (
        provider is not None
        and str(request.base_url).rstrip("/") == CALLBACK.split("/api/")[0]
    )


@router.get("/google/status")
def google_status(request: Request):
    if not configured(request):
        return {"enabled": False}
    linked = False
    if request.cookies.get("resumeiq_session"):
        with connection() as db:
            user = session_for(db, request)
            linked = bool(
                user
                and db.execute(
                    "SELECT 1 FROM google_links WHERE user_id=?", (user["user_id"],)
                ).fetchone()
            )
    return {"enabled": True, "linked": linked}


@router.post("/google/{mode}")
async def begin_google(mode: str, request: Request, data: Password | None = None):
    if not configured(request) or mode not in ("link", "login", "unlink"):
        raise HTTPException(404, "Google sign-in is not configured on this address.")
    user = None
    if mode != "login":
        user = require_user(request)
        if not data:
            raise HTTPException(400, "Enter your local password.")
        with connection() as db:
            check_password(db, user, data.password)
            if mode == "unlink":
                db.execute(
                    "DELETE FROM google_links WHERE user_id=?", (user["user_id"],)
                )
                return {"ok": True}
    else:
        limit_attempts()
    request.session.clear()
    try:
        response = await provider.authorize_redirect(
            request, CALLBACK, prompt="select_account"
        )
    except Exception:
        raise HTTPException(
            503,
            "Could not start Google sign-in. Check your connection and configuration.",
        ) from None
    request.session["link_guard"] = user["guard"] if user else None
    return {"url": response.headers["location"]}


def complete_google(request, subject, guard):
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        current = session_for(db, request)
        if guard:
            # A cross-site OAuth return may omit the Strict application cookie.
            # Require the original, still-active login bound at the password step.
            original = db.execute(
                "SELECT user_id FROM sessions WHERE guard=? AND expires_at>?",
                (guard, int(time.time())),
            ).fetchone()
            if not original or (current and guard != current["guard"]):
                return "cancelled"
            try:
                db.execute(
                    "INSERT INTO google_links VALUES(?,?)",
                    (original["user_id"], subject),
                )
            except sqlite3.IntegrityError:
                return "in-use"
            return "connected"
        if current:
            return "cancelled"
        row = db.execute(
            """SELECT u.id,u.username FROM google_links g JOIN users u
                          ON u.id=g.user_id WHERE g.subject=?""",
            (subject,),
        ).fetchone()
        if not row:
            return "no-link"
        response = RedirectResponse("/#history", status_code=303)
        start_session(db, request, response, row["id"], row["username"])
        return response


async def callback(request: Request):
    if not configured(request) or "link_guard" not in request.session:
        raise HTTPException(400, "Start Google sign-in from ResumeIQ.")
    guard = request.session.pop("link_guard")
    try:
        token = await provider.authorize_access_token(request)
        # Authlib verifies the ID token, including issuer, audience and nonce.
        subject = token["userinfo"]["sub"]
        if not isinstance(subject, str) or not subject:
            raise ValueError()
    except Exception:
        result = "cancelled"
    else:
        result = complete_google(request, subject, guard)
    finally:
        request.session.clear()
    return (
        RedirectResponse("/?google=" + result + "#history", status_code=303)
        if isinstance(result, str)
        else result
    )
