"""Tests for canonical phone normalisation and auth lookup by format."""
import os
import sys
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from fastapi import HTTPException
from fastapi.testclient import TestClient

from main import app
from database import get_db
from auth import normalize_phone, otp_store, otp_send_history


class TestNormalizePhone(unittest.TestCase):
    """Unit tests for normalize_phone covering all accepted and rejected formats."""

    def test_bare_10_digit(self):
        self.assertEqual(normalize_phone("9000000063"), "9000000063")

    def test_plus_91_prefix(self):
        self.assertEqual(normalize_phone("+919000000063"), "9000000063")

    def test_91_prefix_without_plus(self):
        self.assertEqual(normalize_phone("919000000063"), "9000000063")

    def test_leading_zero(self):
        self.assertEqual(normalize_phone("09000000063"), "9000000063")

    def test_spaces_and_dashes(self):
        self.assertEqual(normalize_phone("90000 00063"), "9000000063")
        self.assertEqual(normalize_phone("90000-00063"), "9000000063")
        self.assertEqual(normalize_phone("+91 90000-00063"), "9000000063")
        self.assertEqual(normalize_phone("(900) 000-0063"), "9000000063")

    def test_too_short(self):
        with self.assertRaises(HTTPException) as ctx:
            normalize_phone("900000063")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_too_long(self):
        with self.assertRaises(HTTPException) as ctx:
            normalize_phone("90000000631")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_letters_rejected(self):
        with self.assertRaises(HTTPException) as ctx:
            normalize_phone("90abc00063")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_empty_rejected(self):
        with self.assertRaises(HTTPException) as ctx:
            normalize_phone("")
        self.assertEqual(ctx.exception.status_code, 400)
        with self.assertRaises(HTTPException) as ctx2:
            normalize_phone(None)
        self.assertEqual(ctx2.exception.status_code, 400)


class TestAuthPhoneFormats(unittest.TestCase):
    """Login and signup treat bare and +91 forms as the same number."""

    def setUp(self):
        self.client = TestClient(app)
        otp_store.clear()
        otp_send_history.clear()
        self.seeded_phone = "9000000063"
        self.user = MagicMock()
        self.user.user_id = uuid4()
        self.user.user_type = "customer"
        self.user.phone_number = self.seeded_phone
        self.user.email = "seeded@example.com"
        self.user.full_name = "Seeded User"

    def tearDown(self):
        app.dependency_overrides.pop(get_db, None)
        otp_store.clear()
        otp_send_history.clear()

    def _override_db_with_user(self, user):
        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = user
        app.dependency_overrides[get_db] = lambda: mock_db
        return mock_db

    def test_login_succeeds_with_bare_number(self):
        self._override_db_with_user(self.user)
        with patch.dict(os.environ, {"OTP_DELIVERY": "dev", "DEV_OTP": "true"}):
            resp = self.client.post("/auth/login", json={"phone_number": "9000000063"})
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["phone_number"], "9000000063")
        self.assertIn("otp_code", body)

    def test_login_succeeds_with_plus91_for_same_seeded_user(self):
        self._override_db_with_user(self.user)
        with patch.dict(os.environ, {"OTP_DELIVERY": "dev", "DEV_OTP": "true"}):
            resp = self.client.post("/auth/login", json={"phone_number": "+919000000063"})
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["phone_number"], "9000000063")
        self.assertIn("otp_code", body)

    def _override_db_signup_phone_hit(self, phone_user):
        """Email uniqueness returns None; phone uniqueness returns the conflicting user."""
        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.side_effect = [
            None,  # email check
            phone_user,  # phone check (matches bare or +91)
        ]
        app.dependency_overrides[get_db] = lambda: mock_db
        return mock_db

    def test_signup_duplicate_detects_plus91_when_bare_exists(self):
        """Signing up with +91XXXXXXXXXX must fail if bare 10-digit already registered."""
        self._override_db_signup_phone_hit(self.user)
        with patch.dict(os.environ, {"OTP_DELIVERY": "dev", "DEV_OTP": "true"}):
            resp = self.client.post(
                "/auth/signup",
                json={
                    "full_name": "Dup User",
                    "email": "dup@example.com",
                    "phone_number": "+919000000063",
                    "user_type": "customer",
                    "accepted_terms": True,
                },
            )
        self.assertEqual(resp.status_code, 400)
        detail = resp.json()["detail"].lower()
        self.assertIn("phone", detail)
        self.assertIn("already registered", detail)

    def test_signup_duplicate_detects_bare_when_plus91_exists(self):
        """Signing up with bare digits must fail if +91 form already registered."""
        plus_user = MagicMock()
        plus_user.user_id = uuid4()
        plus_user.phone_number = "+919000000063"
        plus_user.email = "plus@example.com"
        self._override_db_signup_phone_hit(plus_user)
        with patch.dict(os.environ, {"OTP_DELIVERY": "dev", "DEV_OTP": "true"}):
            resp = self.client.post(
                "/auth/signup",
                json={
                    "full_name": "Dup User",
                    "email": "dup2@example.com",
                    "phone_number": "9000000063",
                    "user_type": "customer",
                    "accepted_terms": True,
                },
            )
        self.assertEqual(resp.status_code, 400)
        detail = resp.json()["detail"].lower()
        self.assertIn("phone", detail)
        self.assertIn("already registered", detail)


if __name__ == "__main__":
    unittest.main()
