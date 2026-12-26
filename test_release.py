"""Additional regression tests against temporary databases and mock identities."""

from unittest.mock import patch, AsyncMock
from urllib.parse import urlparse, parse_qs
from fastapi import FastAPI
from fastapi.testclient import TestClient
from fastapi import Request

from database import database_file, connection
import google_login
from test_history import browser, LocalTest, sign_in, save, CREDENTIALS


class RecoveryTests(LocalTest):
    def issue(self):
        response = self.c.post(
            "/api/recovery", json={"password": CREDENTIALS["password"]}
        )
        response.raise_for_status()
        return response.json()["code"]

    def test_password_required(self):
        self.assertEqual(
            self.c.post("/api/recovery", json={"password": "x"}).status_code, 401
        )
        sign_in(self.c)
        self.assertEqual(
            self.c.post("/api/recovery", json={"password": "wrong"}).status_code, 401
        )

    def test_reset_invalidates_sessions_and_keeps_reports(self):
        sign_in(self.c)
        row = save(self.c)
        code = self.issue()
        self.assertNotIn(code.encode(), database_file().read_bytes())
        guest = browser()
        new = "new fictional test password"
        form = dict(username="Alex_1", new_password=new, recovery_code=code)
        self.assertEqual(guest.post("/api/reset", json=form).status_code, 200)
        self.assertEqual(guest.post("/api/reset", json=form).status_code, 400)
        self.assertEqual(self.c.get("/api/reports").status_code, 401)
        self.assertEqual(guest.post("/api/login", json=CREDENTIALS).status_code, 401)
        sign_in(guest, create=False, password=new)
        self.assertEqual(guest.get("/api/reports").json(), [row])

    def test_replacement_and_wrong_user(self):
        sign_in(self.c)
        first, second = self.issue(), self.issue()
        form = dict(
            username="Alex_1",
            new_password="another fictitious password",
            recovery_code=first,
        )
        self.assertEqual(self.c.post("/api/reset", json=form).status_code, 400)
        form.update(username="other", recovery_code=second)
        self.assertEqual(self.c.post("/api/reset", json=form).status_code, 400)
        form.update(username="Alex_1")
        self.assertEqual(self.c.post("/api/reset", json=form).status_code, 200)

    def test_v4_upgrade_preserves_rows(self):
        sign_in(self.c)
        row = save(self.c)
        with connection() as db:
            db.executescript(
                "DROP TABLE recovery_codes; DROP TABLE google_links; PRAGMA user_version=1;"
            )
        self.assertEqual(self.c.get("/api/reports").json(), [row])
        with connection() as db:
            self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0], 2)
        self.assertTrue(self.issue())


class LinkedLoginTests(LocalTest):
    def test_provider_disabled_without_keys(self):
        with patch.object(google_login, "provider", None):
            self.assertFalse(self.c.get("/api/google/status").json()["enabled"])
            self.assertEqual(self.c.post("/api/google/login").status_code, 404)

    def test_mocked_link_and_login(self):
        user = sign_in(self.c).json()
        request = Request(
            {
                "type": "http",
                "method": "GET",
                "scheme": "http",
                "path": "/",
                "headers": [],
            }
        )
        complete = google_login.complete_google
        self.assertEqual(complete(request, "x", "wrong-guard"), "cancelled")
        self.assertEqual(complete(request, "x", None), "no-link")
        self.assertEqual(complete(request, "x", user["guard"]), "connected")
        self.assertEqual(complete(request, "x", user["guard"]), "in-use")
        res = complete(request, "x", None)
        self.assertEqual(res.status_code, 303)
        self.assertIn("HttpOnly", res.headers["set-cookie"])
        self.assertEqual(complete(request, "y", None), "no-link")

    def test_obsolete_session_cannot_link(self):
        guard = sign_in(self.c).json()["guard"]
        self.c.post("/api/logout")
        req = Request(
            {
                "type": "http",
                "scheme": "http",
                "method": "GET",
                "path": "/",
                "headers": [],
            }
        )
        self.assertEqual(google_login.complete_google(req, "fake", guard), "cancelled")

    def test_google_redirect_and_mocked_callback(self):
        # Real Authlib and signed session setup. The OAuth provider is offline.
        app = FastAPI()
        with patch.multiple(
            google_login,
            CLIENT_ID="example-client",
            CLIENT_SECRET="fake-secret",
            provider=None,
        ):
            google_login.configure_google(app)
            app.include_router(google_login.router)
            provider = google_login.provider
            provider.server_metadata.update(
                {
                    "_loaded_at": 1,
                    "authorization_endpoint": "https://login.example.test/authorize",
                    "issuer": "https://login.example.test",
                    "token_endpoint": "https://login.example.test/token",
                }
            )
            with TestClient(
                app, base_url="http://127.0.0.1:8765", headers={"X-ResumeIQ": "guest"}
            ) as client:
                self.assertTrue(client.get("/api/google/status").json()["enabled"])
                sign_in(client)
                redirect = client.post(
                    "/api/google/link", json={"password": CREDENTIALS["password"]}
                )
                self.assertEqual(redirect.status_code, 200)
                dest = urlparse(redirect.json()["url"])
                self.assertEqual(dest.netloc, "login.example.test")
                params = parse_qs(dest.query)
                self.assertTrue(params["state"] and params["nonce"])
                self.assertEqual(params["redirect_uri"], [google_login.CALLBACK])
                self.assertEqual(params["code_challenge_method"], ["S256"])
                self.assertNotIn("fake-secret", dest.query)
                with patch.object(
                    provider,
                    "authorize_access_token",
                    AsyncMock(return_value={"userinfo": {"sub": "mock-client"}}),
                ):
                    callback = client.get(
                        "/api/google/callback", follow_redirects=False
                    )
                    self.assertEqual(callback.status_code, 303)
                    self.assertIn("google=connected", callback.headers["location"])
                    self.assertTrue(client.get("/api/google/status").json()["linked"])
                    self.assertEqual(
                        client.get("/api/google/callback").status_code, 400
                    )
