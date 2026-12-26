"""Isolated tests. No test reads or writes the user's database."""

import os
import tempfile
import unittest
from io import BytesIO
from unittest.mock import patch

from fastapi.testclient import TestClient
from pypdf import PdfReader

from accounts import ATTEMPTS, COOKIE
from app import app, sample
from database import connection, database_file

ORIGIN = "http://127.0.0.1:8765"
CREDENTIALS = {"username": "Alex_1", "password": "test-only-long-passphrase"}


def browser():
    return TestClient(
        app, base_url=ORIGIN, headers={"Origin": ORIGIN, "X-ResumeIQ": "guest"}
    )


def sign_in(client, name="Alex_1", create=True, password=CREDENTIALS["password"]):
    response = client.post(
        "/api/register" if create else "/api/login",
        json=dict(username=name, password=password),
    )
    response.raise_for_status()
    client.headers["X-ResumeIQ"] = response.json()["guard"]
    return response


def save(client, **changes):
    body = {**sample(), "title": "First comparison", **changes}
    response = client.post("/api/reports", json=body)
    response.raise_for_status()
    return response.json()


class LocalTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, RESUMEIQ_DATA_DIR=folder.name)
        env.start()
        self.addCleanup(env.stop)
        ATTEMPTS.clear()
        self.addCleanup(ATTEMPTS.clear)
        self.c = browser()


class AccountTests(LocalTest):
    def test_guest_analysis_does_not_create_database(self):
        self.assertIsNone(self.c.get("/api/session").json())
        self.assertEqual(self.c.post("/compare", json=sample()).json()["score"], 80)
        self.assertEqual(self.c.get("/api/reports").status_code, 401)
        self.assertFalse(database_file().exists())

    def test_signup_cookie_and_database(self):
        r = sign_in(self.c)
        self.assertEqual(r.status_code, 201)
        self.assertIn("HttpOnly", r.headers["set-cookie"])
        self.assertIn("samesite=strict", r.headers["set-cookie"].lower())
        self.assertEqual(
            self.c.get("/api/session").headers["cache-control"], "no-store"
        )
        self.assertEqual(self.c.get("/api/session").json(), r.json())
        with connection() as db:
            self.assertTrue(
                db.execute("SELECT password_hash FROM users")
                .fetchone()[0]
                .startswith("$argon2id$")
            )
        content = database_file().read_bytes()
        self.assertNotIn(CREDENTIALS["password"].encode(), content)
        self.assertNotIn(self.c.cookies[COOKIE].encode(), content)

    def test_unique_case_insensitive_username_and_sign_in(self):
        sign_in(self.c)
        new = browser()
        self.assertEqual(
            new.post(
                "/api/register", json={**CREDENTIALS, "username": "alex_1"}
            ).status_code,
            409,
        )
        self.assertEqual(sign_in(new, "alex_1", False).json()["username"], "Alex_1")

    def test_invalid_account_values(self):
        for name in ("a", "a b", "a/b", "🙂", "a" * 31):
            self.assertEqual(
                self.c.post(
                    "/api/register", json={**CREDENTIALS, "username": name}
                ).status_code,
                400,
            )
        for password in ("short", " " * 12, "b" * 129):
            self.assertEqual(
                self.c.post(
                    "/api/register", json={**CREDENTIALS, "password": password}
                ).status_code,
                400,
            )
        res = self.c.post("/api/register", json={"password": CREDENTIALS["password"]})
        self.assertNotIn(CREDENTIALS["password"], res.text)

    def test_bad_login_does_not_sign_in(self):
        sign_in(self.c)
        visitor = browser()
        resp = visitor.post("/api/login", json={**CREDENTIALS, "password": "incorrect"})
        self.assertEqual(resp.status_code, 401)
        self.assertIsNone(visitor.get("/api/session").json())

    def test_logout_and_expiry(self):
        sign_in(self.c)
        old = self.c.cookies[COOKIE]
        self.assertEqual(self.c.post("/api/logout").status_code, 200)
        self.assertNotIn(COOKIE, self.c.cookies)
        self.c.cookies.set(COOKIE, old)
        self.assertEqual(self.c.get("/api/reports").status_code, 401)
        other = browser()
        sign_in(other, create=False)
        with connection() as db:
            db.execute("UPDATE sessions SET expires_at=0")
        self.assertIsNone(other.get("/api/session").json())
        self.assertEqual(other.get("/api/reports").status_code, 401)

    def test_password_change_invalidates_other_sessions(self):
        sign_in(self.c)
        elsewhere = browser()
        sign_in(elsewhere, create=False)
        new = "a-different-password"
        res = self.c.post(
            "/api/password",
            json={"password": CREDENTIALS["password"], "new_password": new},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(elsewhere.get("/api/reports").status_code, 401)
        self.assertEqual(
            elsewhere.post("/api/login", json=CREDENTIALS).status_code, 401
        )
        sign_in(elsewhere, create=False, password=new)

    def test_browser_context_checks(self):
        self.assertEqual(
            self.c.get(
                "/api/session", headers={"Origin": "http://localhost:9911"}
            ).status_code,
            403,
        )
        self.assertEqual(
            self.c.get("/api/session", headers={"X-ResumeIQ": ""}).status_code, 403
        )
        self.assertEqual(
            self.c.get(
                "/api/session", headers={"Sec-Fetch-Site": "cross-site"}
            ).status_code,
            403,
        )
        sign_in(self.c)
        self.assertEqual(
            self.c.get("/api/reports", headers={"X-ResumeIQ": "old"}).status_code, 401
        )

    def test_throttle(self):
        with patch("accounts.time.monotonic", return_value=123):
            ATTEMPTS.extend([123] * 24)
            self.assertEqual(
                self.c.post("/api/login", json=CREDENTIALS).status_code, 429
            )


class HistoryTests(LocalTest):
    def setUp(self):
        super().setUp()
        sign_in(self.c)

    def test_save_detail_pdf_and_new_session(self):
        entry = save(self.c, score=2, analysis={})
        self.assertEqual(entry["score"], 80)
        other = browser()
        sign_in(other, create=False)
        path = "/api/reports/" + str(entry["id"])
        self.assertEqual(other.get("/api/reports").json(), [entry])
        self.assertNotIn("resume", entry)
        self.assertNotIn("role", entry)
        with patch("history.analyze", side_effect=AssertionError):
            detail = other.get(path).json()
            self.assertEqual(detail["pair"]["resume"], sample()["resume"])
            self.assertEqual(detail["report"]["score"], 80)
            pdf = PdfReader(BytesIO(other.get(path + "/pdf").content))
            self.assertIn("80%", pdf.pages[0].extract_text())
            self.assertNotIn("maya@example.com", pdf.pages[0].extract_text())

    def test_only_owner_can_view_export_change_or_delete(self):
        row = save(self.c)
        other = browser()
        sign_in(other, "Second")
        path = "/api/reports/" + str(row["id"])
        self.assertEqual(other.get("/api/reports").json(), [])
        for response in (
            other.get(path),
            other.get(path + "/pdf"),
            other.patch(path, json={"title": "new"}),
            other.put(path + "/progress", json={"revision": 0}),
            other.delete(path),
        ):
            self.assertEqual(response.status_code, 404)
        self.assertEqual(self.c.get("/api/reports").json(), [row])

    def test_rename_delete(self):
        row = save(self.c)
        path = "/api/reports/" + str(row["id"])
        self.assertEqual(self.c.patch(path, json=dict(title="   ")).status_code, 400)
        self.assertEqual(
            self.c.patch(path, json=dict(title="New name")).json()["title"], "New name"
        )
        self.assertEqual(self.c.delete(path).status_code, 200)
        self.assertEqual(self.c.get(path).status_code, 404)
        self.assertEqual(self.c.get("/api/reports").json(), [])

    def test_checklist_validation_and_stale_update(self):
        row = save(self.c, progress=dict(tips=[0], days={"1": [0, 3]}))
        path = "/api/reports/" + str(row["id"]) + "/progress"
        for invalid in [
            dict(tips=[99]),
            dict(days={"0": [7]}),
            dict(days={"-1": [0]}),
            dict(tips=[0, 0]),
        ]:
            self.assertEqual(
                self.c.put(path, json=dict(**invalid, revision=0)).status_code, 400
            )
        update = dict(tips=[1], days={"0": [6]})
        saved = self.c.put(path, json={**update, "revision": 0}).json()
        self.assertEqual(saved["progress"], update)
        self.assertEqual(self.c.put(path, json={"revision": 0}).status_code, 409)
        self.assertEqual(self.c.get("/api/reports").json()[0]["progress"], update)

    def test_grouping_order_zero_and_missing_values(self):
        a = save(self.c, resume="SQL", role="Python")
        b = save(self.c, resume="Python", role="  PYTHON\n")
        c = save(self.c, resume="Python", role="the and")
        self.assertEqual(a["job_key"], b["job_key"])
        self.assertNotEqual(a["job_key"], c["job_key"])
        self.assertEqual(a["score"], 0)
        self.assertIsNone(c["score"])
        self.assertEqual(self.c.get("/api/reports").json(), [c, b, a])

    def test_bad_save_leaves_nothing(self):
        for patch_data in [dict(title="  "), dict(resume=""), dict(role="  ")]:
            resp = self.c.post(
                "/api/reports", json={**sample(), "title": "Sample", **patch_data}
            )
            self.assertEqual(resp.status_code, 400)
        self.assertEqual(self.c.get("/api/reports").json(), [])

    def test_removing_account_is_scoped_and_requires_password(self):
        save(self.c)
        peer = browser()
        sign_in(peer, "Other")
        item = save(peer)
        self.assertEqual(
            self.c.request(
                "DELETE", "/api/account", json={"password": "wrong"}
            ).status_code,
            401,
        )
        self.assertEqual(
            self.c.request("DELETE", "/api/account", json=CREDENTIALS).status_code, 200
        )
        self.assertIsNone(self.c.get("/api/session").json())
        self.assertEqual(peer.get("/api/reports").json(), [item])
        with connection() as db:
            for name in ("users", "sessions", "reports"):
                self.assertEqual(
                    db.execute("SELECT count(*) FROM " + name).fetchone()[0], 1
                )
