"""Run with: python -m unittest discover -s backend -p 'test_*.py'.

Uses a temporary database and mocked mail transport; never reads .env or sends email.
"""
import hashlib
import importlib.util
import os
import re
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import jwt as pyjwt
from flask_jwt_extended import create_access_token, decode_token
from werkzeug.security import generate_password_hash


class PasswordRecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        database_path = Path(cls.temp.name) / "recovery.db"
        # Exercise the existing-database migration as well as fresh recovery requests.
        with closing(sqlite3.connect(database_path)) as connection:
            connection.execute('CREATE TABLE "user" (id INTEGER PRIMARY KEY, email VARCHAR(120) UNIQUE NOT NULL, password_hash VARCHAR(255) NOT NULL, created_at DATETIME)')
            connection.commit()
        cls.env = patch.dict(os.environ, {
            "APP_ENV": "development",
            "DATABASE_URL": f"sqlite:///{database_path.as_posix()}",
            "JWT_SECRET_KEY": "password-recovery-test-secret-at-least-32-characters",
            "FRONTEND_BASE_URL": "https://agenda.example.test",
            "ADMIN_EMAILS": "admin@example.test",
        })
        cls.env.start()
        spec = importlib.util.spec_from_file_location("recovery_test_app", Path(__file__).with_name("app.py"))
        cls.module = importlib.util.module_from_spec(spec)
        with patch("dotenv.load_dotenv"):
            spec.loader.exec_module(cls.module)
        cls.app = cls.module.app
        cls.db = cls.module.db
        cls.app.config.update(TESTING=True, BREVO_API_KEY="", MAIL_USERNAME="sender@example.test",
                              MAIL_PASSWORD="test-only", MAIL_DEFAULT_SENDER="sender@example.test")
        models = {mapper.class_.__name__: mapper.class_ for mapper in cls.db.Model.registry.mappers}
        cls.User = models["User"]
        cls.ResetRequest = models["PasswordResetRequest"]
        cls.AuditLog = models["AdminAuditLog"]
        cls.old_hash = generate_password_hash("OldPassword123")

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            cls.db.session.remove()
            cls.db.engine.dispose()
        cls.env.stop()
        cls.temp.cleanup()

    def setUp(self):
        with self.app.app_context():
            self.AuditLog.query.delete()
            self.ResetRequest.query.delete()
            self.User.query.delete()
            self.db.session.add_all([
                self.User(id=1, email="person@example.test", password_hash=self.old_hash, email_verified=True),
                self.User(id=2, email="inactive@example.test", password_hash=self.old_hash, is_active=False),
                self.User(id=3, email="admin@example.test", password_hash=self.old_hash, role="admin", email_verified=True),
            ])
            self.db.session.commit()
        self.client = self.app.test_client()
        self.mail_patch = patch.object(self.module.mail, "send")
        self.send = self.mail_patch.start()
        self.addCleanup(self.mail_patch.stop)

    def request_link(self, email="person@example.test"):
        response = self.client.post("/auth/forgot-password", json={"email": email})
        self.assertEqual(response.status_code, 200)
        message = self.send.call_args.args[0]
        self.assertEqual(message.recipients, [email.strip().lower()])
        token = re.search(r"/reset-password#token=([\w-]+)", message.body).group(1)
        self.assertIn("https://agenda.example.test/reset-password#token=", message.body)
        self.assertIn(token, message.html)
        return token

    def reset(self, token, password="NewPassword123"):
        return self.client.post("/auth/reset-password", json={"token": token, "password": password})

    def login(self, password, email="person@example.test"):
        return self.client.post("/auth/login", json={"email": email, "password": password})

    def test_complete_recovery_consumes_token_and_revokes_old_sessions(self):
        previous_session = self.login("OldPassword123").json["access_token"]
        with self.app.app_context():
            # Tokens created before this migration have no session_version claim.
            legacy_payload = decode_token(create_access_token(identity="1"))
            del legacy_payload["session_version"]
            legacy_session = pyjwt.encode(legacy_payload, self.app.config["JWT_SECRET_KEY"], algorithm="HS256")
            self.db.session.add(self.ResetRequest(user_id=1, email="person@example.test"))
            self.db.session.commit()
        token = self.request_link(" PERSON@EXAMPLE.TEST ")
        self.assertEqual(self.client.get("/me", headers={"Authorization": f"Bearer {legacy_session}"}).status_code, 200)
        with self.app.app_context():
            user = self.db.session.get(self.User, 1)
            self.assertEqual(user.password_reset_token_hash, hashlib.sha256(token.encode()).hexdigest())
            self.assertNotEqual(user.password_reset_token_hash, token)
            self.assertEqual(user.password_hash, self.old_hash)
            remaining = user.password_reset_expires_at - datetime.now(timezone.utc).replace(tzinfo=None)
            self.assertGreater(remaining.total_seconds(), 29 * 60)
            self.assertLessEqual(remaining.total_seconds(), 30 * 60)
        self.assertEqual(self.reset(token).status_code, 200)
        self.assertEqual(self.reset(token).status_code, 400)
        self.assertEqual(self.login("OldPassword123").status_code, 401)
        new_session = self.login("NewPassword123").json["access_token"]
        for old_session in (previous_session, legacy_session):
            self.assertEqual(self.client.get("/me", headers={"Authorization": f"Bearer {old_session}"}).status_code, 401)
        self.assertEqual(self.client.get("/me", headers={"Authorization": f"Bearer {new_session}"}).status_code, 200)
        with self.app.app_context():
            self.assertIsNone(self.db.session.get(self.User, 1).password_reset_token_hash)
            self.assertEqual(self.ResetRequest.query.one().status, "resolved")

    def test_unknown_inactive_and_known_accounts_have_identical_response(self):
        responses = [self.client.post("/auth/forgot-password", json={"email": email})
                     for email in ("unknown@example.test", "inactive@example.test", "person@example.test")]
        self.assertTrue(all(response.status_code == 200 for response in responses))
        self.assertEqual(responses[0].json, responses[1].json)
        self.assertEqual(responses[0].json, responses[2].json)
        self.assertEqual(self.send.call_count, 1)
        with self.app.app_context():
            self.assertEqual(self.ResetRequest.query.count(), 0)
            self.assertEqual(self.AuditLog.query.count(), 0)

    def test_expired_unknown_and_inactive_tokens_are_rejected(self):
        token = self.request_link()
        self.assertEqual(self.reset("x" * 43).status_code, 400)
        with self.app.app_context():
            self.db.session.get(self.User, 1).password_reset_expires_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=1)
            self.db.session.commit()
        self.assertEqual(self.reset(token).status_code, 400)
        with self.app.app_context():
            user = self.db.session.get(self.User, 1)
            user.password_reset_expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=10)
            user.is_active = False
            self.db.session.commit()
        self.assertEqual(self.reset(token).status_code, 400)

    def test_cooldown_and_resend_replaces_old_link(self):
        first = self.request_link()
        self.client.post("/auth/forgot-password", json={"email": "person@example.test"})
        self.assertEqual(self.send.call_count, 1)
        with self.app.app_context():
            user = self.db.session.get(self.User, 1)
            self.assertEqual(user.password_reset_token_hash, hashlib.sha256(first.encode()).hexdigest())
            user.password_reset_requested_at -= timedelta(minutes=2)
            self.db.session.commit()
        second = self.request_link()
        self.assertNotEqual(first, second)
        self.assertEqual(self.reset(first).status_code, 400)
        self.assertEqual(self.reset(second).status_code, 200)

    def test_weak_or_malformed_password_does_not_consume_link(self):
        token = self.request_link()
        for password in (None, {}, [], 123, "x" * 257, "Short1", "lowercase123", "UPPERCASE123", "NoDigitsHere"):
            self.assertEqual(self.reset(token, password).status_code, 400)
        self.assertEqual(self.reset(token).status_code, 200)

    def test_invalid_requests(self):
        for body in ([], [1], {"email": 123}, {"email": {}}, {"email": "invalid"}, {}):
            self.assertEqual(self.client.post("/auth/forgot-password", json=body).status_code, 400)
        for token in (None, {}, [], 123, "short", "!" * 43):
            self.assertEqual(self.reset(token).status_code, 400)
        self.assertEqual(self.client.post("/auth/reset-password", json=[1]).status_code, 400)
        self.send.assert_not_called()

    def test_mail_failure_does_not_change_password_or_expose_account(self):
        unknown = self.client.post("/auth/forgot-password", json={"email": "unknown@example.test"})
        self.send.side_effect = RuntimeError("simulated mail outage")
        known = self.client.post("/auth/forgot-password", json={"email": "person@example.test"})
        self.assertEqual(unknown.json, known.json)
        self.assertEqual(known.status_code, 200)
        with self.app.app_context():
            user = self.db.session.get(self.User, 1)
            self.assertIsNone(user.password_reset_token_hash)
            self.assertEqual(user.password_hash, self.old_hash)

    def test_admin_can_recover_without_another_administrator(self):
        token = self.request_link("admin@example.test")
        self.assertEqual(self.reset(token).status_code, 200)
        self.assertEqual(self.login("NewPassword123", "admin@example.test").json["user"]["role"], "admin")

    def test_manual_admin_reset_invalidates_pending_email_link(self):
        token = self.request_link()
        admin_token = self.login("OldPassword123", "admin@example.test").json["access_token"]
        response = self.client.patch("/admin/psychologists/1/password", json={"password": "ManualPassword123"},
                                     headers={"Authorization": f"Bearer {admin_token}"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.reset(token).status_code, 400)
        self.assertEqual(self.login("ManualPassword123").status_code, 200)

    def test_concurrent_submissions_only_one_succeeds(self):
        token = self.request_link()
        def submit(_):
            with self.app.test_client() as client:
                return client.post("/auth/reset-password", json={"token": token, "password": "NewPassword123"}).status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(submit, range(2)))
        self.assertEqual(sorted(statuses), [200, 400])

    def test_bad_frontend_origin_never_sends_recovery_link(self):
        with patch.dict(os.environ, {"FRONTEND_BASE_URL": "javascript:alert(1)"}):
            self.client.post("/auth/forgot-password", json={"email": "person@example.test"})
        self.send.assert_not_called()


if __name__ == "__main__":
    unittest.main()
