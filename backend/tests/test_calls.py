import os
import sys
import unittest
from unittest.mock import patch, MagicMock
from uuid import uuid4
from datetime import datetime, timezone
from pathlib import Path

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from fastapi.testclient import TestClient
from main import app
from database import get_db
from models import User, Booking, CallLog
from auth import create_access_token
from twilio.request_validator import RequestValidator
from services.call_service import (
    normalize_phone_e164,
    mask_phone,
    mask_phone_display,
    validate_twilio_signature,
    check_call_rate_limit,
    record_call_start,
    reset_call_rate_limits,
    check_verification_rate_limit,
    record_verification_start,
    reset_verification_rate_limits,
)


class TestCallBridgeUnit(unittest.TestCase):
    """Unit tests for phone normalization, masking, signature validation, and rate limiting."""

    def test_e164_normalization_10_digits(self):
        self.assertEqual(normalize_phone_e164("9876543210"), "+919876543210")
        self.assertEqual(normalize_phone_e164(" 98765 43210 "), "+919876543210")

    def test_e164_normalization_leading_zero(self):
        self.assertEqual(normalize_phone_e164("09876543210"), "+919876543210")

    def test_e164_normalization_already_e164(self):
        self.assertEqual(normalize_phone_e164("+919876543210"), "+919876543210")
        self.assertEqual(normalize_phone_e164("+14155552671"), "+14155552671")

    def test_e164_normalization_country_code_no_plus(self):
        self.assertEqual(normalize_phone_e164("919876543210"), "+919876543210")

    def test_mask_phone(self):
        masked = mask_phone("+919876543210")
        self.assertTrue(masked.startswith("+919"))
        self.assertTrue(masked.endswith("10"))
        self.assertNotIn("8765432", masked)

    def test_mask_phone_display(self):
        masked = mask_phone_display("+919876543210")
        self.assertEqual(masked, "+91••••••3210")
        self.assertEqual(mask_phone_display(""), "N/A")

    def test_twilio_signature_validation(self):
        auth_token = "test_auth_token_secret_123"
        url = "https://thozilali.onrender.com/calls/status"
        params = {"CallSid": "CA123456", "CallStatus": "completed", "ForwardedFrom": ""}
        valid_sig = RequestValidator(auth_token).compute_signature(url, params)

        self.assertTrue(validate_twilio_signature(url, params, valid_sig, auth_token))
        self.assertFalse(validate_twilio_signature(url, params, "tampered_signature", auth_token))
        self.assertFalse(validate_twilio_signature(url, params, None, auth_token))
        self.assertFalse(validate_twilio_signature(url, params, valid_sig, ""))
        self.assertFalse(validate_twilio_signature(url, params, valid_sig, "wrong_token"))

    def test_in_memory_rate_limiting(self):
        reset_call_rate_limits()
        test_user = "user_rate_limit_test"

        # Up to 5 calls allowed
        for _ in range(5):
            self.assertTrue(check_call_rate_limit(test_user, max_calls=5))
            record_call_start(test_user)

        # 6th call should be blocked
        self.assertFalse(check_call_rate_limit(test_user, max_calls=5))


class TestCallRouterEndpoints(unittest.TestCase):
    """Integration tests for /calls/config, /calls/start, /calls/twiml, and /calls/status."""

    def setUp(self):
        self.client = TestClient(app)
        reset_call_rate_limits()

        # Generate test user IDs
        self.client_user_id = uuid4()
        self.provider_user_id = uuid4()
        self.other_user_id = uuid4()

        # Create JWT tokens
        self.client_token = create_access_token({"user_id": str(self.client_user_id), "user_type": "customer"})
        self.provider_token = create_access_token({"user_id": str(self.provider_user_id), "user_type": "provider"})
        self.other_token = create_access_token({"user_id": str(self.other_user_id), "user_type": "customer"})

    def test_calls_config_disabled(self):
        with patch.dict(os.environ, {"CALLS_ENABLED": "false"}):
            resp = self.client.get(
                "/calls/config",
                headers={"Authorization": f"Bearer {self.client_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"enabled": False})

    def test_calls_config_enabled(self):
        with patch.dict(os.environ, {"CALLS_ENABLED": "true"}):
            resp = self.client.get(
                "/calls/config",
                headers={"Authorization": f"Bearer {self.client_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"enabled": True})

    def test_calls_start_flag_off_returns_503(self):
        with patch.dict(os.environ, {"CALLS_ENABLED": "false"}):
            resp = self.client.post(
                "/calls/start",
                json={"booking_id": str(uuid4())},
                headers={"Authorization": f"Bearer {self.client_token}"},
            )
            self.assertEqual(resp.status_code, 503)
            self.assertIn("Calling is not available right now", resp.json()["detail"])

    def test_calls_start_missing_booking_returns_404(self):
        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = None

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "CALLS_ENABLED": "true",
                "TWILIO_ACCOUNT_SID": "AC_mock_sid",
                "TWILIO_AUTH_TOKEN": "mock_auth_token",
                "TWILIO_PHONE_NUMBER": "+1234567890",
            }):
                resp = self.client.post(
                    "/calls/start",
                    json={"booking_id": str(uuid4())},
                    headers={"Authorization": f"Bearer {self.client_token}"},
                )
                self.assertEqual(resp.status_code, 404)
                self.assertIn("Booking not found", resp.json()["detail"])
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_calls_start_inactive_booking_returns_400(self):
        inactive_statuses = ["pending", "completed", "cancelled", "paid", "rejected"]
        for st in inactive_statuses:
            mock_booking = MagicMock()
            mock_booking.booking_id = uuid4()
            mock_booking.status = st
            mock_booking.client_id = self.client_user_id
            mock_booking.provider_id = self.provider_user_id

            mock_db = MagicMock()
            mock_db.query.return_value.filter.return_value.first.return_value = mock_booking

            app.dependency_overrides[get_db] = lambda: mock_db
            try:
                with patch.dict(os.environ, {
                    "CALLS_ENABLED": "true",
                    "TWILIO_ACCOUNT_SID": "AC_mock_sid",
                    "TWILIO_AUTH_TOKEN": "mock_auth_token",
                    "TWILIO_PHONE_NUMBER": "+1234567890",
                }):
                    resp = self.client.post(
                        "/calls/start",
                        json={"booking_id": str(mock_booking.booking_id)},
                        headers={"Authorization": f"Bearer {self.client_token}"},
                    )
                    self.assertEqual(resp.status_code, 400, f"Expected 400 for status '{st}'")
                    self.assertIn("active bookings", resp.json()["detail"])
            finally:
                app.dependency_overrides.pop(get_db, None)

    def test_calls_start_unauthorized_user_returns_403(self):
        mock_booking = MagicMock()
        mock_booking.booking_id = uuid4()
        mock_booking.status = "accepted"
        mock_booking.client_id = self.client_user_id
        mock_booking.provider_id = self.provider_user_id

        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = mock_booking

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "CALLS_ENABLED": "true",
                "TWILIO_ACCOUNT_SID": "AC_mock_sid",
                "TWILIO_AUTH_TOKEN": "mock_auth_token",
                "TWILIO_PHONE_NUMBER": "+1234567890",
            }):
                # A 3rd user not on the booking tries to start call
                resp = self.client.post(
                    "/calls/start",
                    json={"booking_id": str(mock_booking.booking_id)},
                    headers={"Authorization": f"Bearer {self.other_token}"},
                )
                self.assertEqual(resp.status_code, 403)
                self.assertIn("not authorized", resp.json()["detail"])
        finally:
            app.dependency_overrides.pop(get_db, None)

    @patch("routers.call_router.initiate_twilio_call")
    def test_calls_start_success_customer_caller(self, mock_twilio):
        mock_twilio.return_value = {"sid": "CA_mock_sid_12345", "status": "queued"}

        mock_booking = MagicMock()
        mock_booking.booking_id = uuid4()
        mock_booking.status = "accepted"
        mock_booking.client_id = self.client_user_id
        mock_booking.provider_id = self.provider_user_id

        mock_client_user = MagicMock()
        mock_client_user.user_id = self.client_user_id
        mock_client_user.phone_number = "9876543210"

        mock_provider_user = MagicMock()
        mock_provider_user.user_id = self.provider_user_id
        mock_provider_user.phone_number = "9123456780"

        def query_side_effect(model):
            q = MagicMock()
            if model == Booking:
                q.filter.return_value.first.return_value = mock_booking
            elif model == User:
                def filter_user(cond):
                    user_q = MagicMock()
                    # return client or provider user
                    user_q.first.return_value = mock_client_user
                    return user_q
                q.filter.side_effect = filter_user
            return q

        mock_db = MagicMock()
        mock_db.query.side_effect = query_side_effect

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "CALLS_ENABLED": "true",
                "TWILIO_ACCOUNT_SID": "AC_test",
                "TWILIO_AUTH_TOKEN": "mock_auth_token",
                "TWILIO_PHONE_NUMBER": "+1234567890",
                "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
            }):
                resp = self.client.post(
                    "/calls/start",
                    json={"booking_id": str(mock_booking.booking_id)},
                    headers={"Authorization": f"Bearer {self.client_token}"},
                )
                self.assertEqual(resp.status_code, 200)
                data = resp.json()
                self.assertEqual(data["status"], "calling")
                self.assertIn("Pick up to be connected", data["message"])
                self.assertTrue(mock_twilio.called)
        finally:
            app.dependency_overrides.pop(get_db, None)

    @patch("routers.call_router.initiate_twilio_call")
    def test_calls_start_unverified_number_maps_to_400(self, mock_twilio):
        from services.call_service import CallBridgeError
        mock_twilio.side_effect = CallBridgeError(
            "Twilio API call failed with status 400: The number is unverified",
            status_code=400,
            twilio_code=21608,
        )

        mock_booking = MagicMock()
        mock_booking.booking_id = uuid4()
        mock_booking.status = "accepted"
        mock_booking.client_id = self.client_user_id
        mock_booking.provider_id = self.provider_user_id

        mock_client_user = MagicMock()
        mock_client_user.user_id = self.client_user_id
        mock_client_user.phone_number = "9876543210"

        mock_provider_user = MagicMock()
        mock_provider_user.user_id = self.provider_user_id
        mock_provider_user.phone_number = "9123456780"

        def query_side_effect(model):
            q = MagicMock()
            if model == Booking:
                q.filter.return_value.first.return_value = mock_booking
            elif model == User:
                q.filter.return_value.first.return_value = mock_client_user
            elif model == CallLog:
                q.filter.return_value.first.return_value = MagicMock()
            return q

        mock_db = MagicMock()
        mock_db.query.side_effect = query_side_effect

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "CALLS_ENABLED": "true",
                "TWILIO_ACCOUNT_SID": "AC_test",
                "TWILIO_AUTH_TOKEN": "mock_auth_token",
                "TWILIO_PHONE_NUMBER": "+1234567890",
                "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
            }):
                resp = self.client.post(
                    "/calls/start",
                    json={"booking_id": str(mock_booking.booking_id)},
                    headers={"Authorization": f"Bearer {self.client_token}"},
                )
                self.assertEqual(resp.status_code, 400)
                self.assertIn("isn't verified for calling yet", resp.json()["detail"])
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_calls_start_rate_limit_exceeded(self):
        reset_call_rate_limits()
        # Exhaust 5 calls
        for _ in range(5):
            record_call_start(str(self.client_user_id))

        mock_booking = MagicMock()
        mock_booking.booking_id = uuid4()
        mock_booking.status = "in_progress"
        mock_booking.client_id = self.client_user_id
        mock_booking.provider_id = self.provider_user_id

        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = mock_booking

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "CALLS_ENABLED": "true",
                "TWILIO_ACCOUNT_SID": "AC_test",
                "TWILIO_AUTH_TOKEN": "mock_auth_token",
                "TWILIO_PHONE_NUMBER": "+1234567890",
            }):
                resp = self.client.post(
                    "/calls/start",
                    json={"booking_id": str(mock_booking.booking_id)},
                    headers={"Authorization": f"Bearer {self.client_token}"},
                )
                self.assertEqual(resp.status_code, 429)
                self.assertIn("Too many call attempts", resp.json()["detail"])
        finally:
            app.dependency_overrides.pop(get_db, None)

    def _realistic_twilio_voice_params(self, extra=None):
        params = {
            "CallSid": "CA1234567890abcdef1234567890abcdef",
            "AccountSid": "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
            "From": "+919876543210",
            "To": "+1234567890",
            "CallStatus": "in-progress",
            "ApiVersion": "2010-04-01",
            "Direction": "outbound-api",
            "ForwardedFrom": "",  # empty value — previously dropped by parse_qs
        }
        if extra:
            params.update(extra)
        return params

    def test_calls_twiml_invalid_signature_returns_403(self):
        call_id = uuid4()
        with patch.dict(os.environ, {
            "TWILIO_AUTH_TOKEN": "mock_token",
            "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
        }):
            resp = self.client.post(
                f"/calls/twiml/{call_id}",
                data=self._realistic_twilio_voice_params(),
                headers={"X-Twilio-Signature": "invalid_sig"},
            )
            self.assertEqual(resp.status_code, 403)

    def test_calls_twiml_tampered_param_returns_403(self):
        call_id = uuid4()
        auth_token = "valid_auth_token_123"
        url = f"https://thozilali.onrender.com/calls/twiml/{call_id}"
        params = self._realistic_twilio_voice_params()
        sig = RequestValidator(auth_token).compute_signature(url, params)
        tampered = dict(params)
        tampered["CallStatus"] = "completed"
        with patch.dict(os.environ, {
            "TWILIO_AUTH_TOKEN": auth_token,
            "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
        }):
            resp = self.client.post(
                f"/calls/twiml/{call_id}",
                data=tampered,
                headers={"X-Twilio-Signature": sig},
            )
            self.assertEqual(resp.status_code, 403)

    def test_calls_twiml_wrong_token_returns_403(self):
        call_id = uuid4()
        params = self._realistic_twilio_voice_params()
        url = f"https://thozilali.onrender.com/calls/twiml/{call_id}"
        sig = RequestValidator("correct_token").compute_signature(url, params)
        with patch.dict(os.environ, {
            "TWILIO_AUTH_TOKEN": "different_token",
            "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
        }):
            resp = self.client.post(
                f"/calls/twiml/{call_id}",
                data=params,
                headers={"X-Twilio-Signature": sig},
            )
            self.assertEqual(resp.status_code, 403)

    def test_calls_twiml_valid_signature_returns_twiml(self):
        call_id = uuid4()
        auth_token = "valid_auth_token_123"
        params = self._realistic_twilio_voice_params()
        url = f"https://thozilali.onrender.com/calls/twiml/{call_id}"
        sig = RequestValidator(auth_token).compute_signature(url, params)

        mock_call_log = MagicMock()
        mock_call_log.id = call_id
        mock_call_log.receiver_user_id = self.provider_user_id

        mock_receiver = MagicMock()
        mock_receiver.phone_number = "9876543210"

        mock_db = MagicMock()
        def query_side_effect(model):
            q = MagicMock()
            if model == CallLog:
                q.filter.return_value.first.return_value = mock_call_log
            elif model == User:
                q.filter.return_value.first.return_value = mock_receiver
            return q
        mock_db.query.side_effect = query_side_effect

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "TWILIO_AUTH_TOKEN": auth_token,
                "TWILIO_PHONE_NUMBER": "+1234567890",
                "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
            }):
                resp = self.client.post(
                    f"/calls/twiml/{call_id}",
                    data=params,
                    headers={"X-Twilio-Signature": sig},
                )
                self.assertEqual(resp.status_code, 200)
                self.assertIn("application/xml", resp.headers.get("content-type", ""))
                self.assertIn("Connecting your call.", resp.text)
                self.assertIn('<Dial callerId="+1234567890">+919876543210</Dial>', resp.text)
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_calls_twiml_unknown_call_id_returns_hangup_not_500(self):
        call_id = uuid4()
        auth_token = "valid_auth_token_123"
        params = self._realistic_twilio_voice_params()
        url = f"https://thozilali.onrender.com/calls/twiml/{call_id}"
        sig = RequestValidator(auth_token).compute_signature(url, params)

        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = None
        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "TWILIO_AUTH_TOKEN": auth_token,
                "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
            }):
                resp = self.client.post(
                    f"/calls/twiml/{call_id}",
                    data=params,
                    headers={"X-Twilio-Signature": sig},
                )
                self.assertEqual(resp.status_code, 200)
                self.assertIn("application/xml", resp.headers.get("content-type", ""))
                self.assertIn("<Hangup/>", resp.text)
                self.assertIn("Sorry, we could not connect your call.", resp.text)
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_calls_status_valid_signature_updates_db(self):
        auth_token = "valid_auth_token_status"
        url = "https://thozilali.onrender.com/calls/status"
        params = {
            "CallSid": "CA999",
            "CallStatus": "completed",
            "CallDuration": "45",
            "ForwardedFrom": "",
        }
        sig = RequestValidator(auth_token).compute_signature(url, params)

        mock_call_log = MagicMock()
        mock_call_log.twilio_call_sid = "CA999"

        mock_db = MagicMock()
        mock_db.query.return_value.filter.return_value.first.return_value = mock_call_log

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            with patch.dict(os.environ, {
                "TWILIO_AUTH_TOKEN": auth_token,
                "PUBLIC_BACKEND_URL": "https://thozilali.onrender.com",
            }):
                resp = self.client.post(
                    "/calls/status",
                    data=params,
                    headers={"X-Twilio-Signature": sig},
                )
                self.assertEqual(resp.status_code, 200)
                self.assertEqual(mock_call_log.status, "completed")
                self.assertEqual(mock_call_log.duration_seconds, 45)
                self.assertTrue(mock_db.commit.called)
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_admin_calls_forbidden_for_non_admin(self):
        resp = self.client.get(
            "/admin/calls",
            headers={"Authorization": f"Bearer {self.client_token}"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_admin_calls_success_for_admin(self):
        admin_token = create_access_token({"user_id": str(uuid4()), "user_type": "admin"})
        mock_db = MagicMock()
        mock_db.query.return_value.count.return_value = 0
        mock_db.query.return_value.order_by.return_value.offset.return_value.limit.return_value.all.return_value = []

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            resp = self.client.get(
                "/admin/calls",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["total"], 0)
            self.assertEqual(data["items"], [])
        finally:
            app.dependency_overrides.pop(get_db, None)

    def test_admin_calls_with_filters_and_pagination(self):
        admin_token = create_access_token({"user_id": str(uuid4()), "user_type": "admin"})
        mock_log = MagicMock()
        mock_log.id = uuid4()
        mock_log.booking_id = uuid4()
        mock_log.caller_user_id = self.client_user_id
        mock_log.receiver_user_id = self.provider_user_id
        mock_log.twilio_call_sid = "CA111"
        mock_log.status = "completed"
        mock_log.duration_seconds = 60
        mock_log.created_at = datetime.now(timezone.utc)
        mock_log.ended_at = datetime.now(timezone.utc)

        mock_user = MagicMock()
        mock_user.full_name = "Test Person"
        mock_user.phone_number = "+919876543210"

        mock_query = MagicMock()
        mock_query.filter.return_value = mock_query
        mock_query.count.return_value = 1
        mock_query.order_by.return_value.offset.return_value.limit.return_value.all.return_value = [mock_log]

        def query_side_effect(model):
            if model == CallLog:
                return mock_query
            elif model == User:
                uq = MagicMock()
                uq.filter.return_value.first.return_value = mock_user
                return uq
            return MagicMock()

        mock_db = MagicMock()
        mock_db.query.side_effect = query_side_effect

        app.dependency_overrides[get_db] = lambda: mock_db
        try:
            resp = self.client.get(
                "/admin/calls?status=completed&page=1&limit=10&start_date=2026-01-01T00:00:00Z&end_date=2026-12-31T23:59:59Z",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["total"], 1)
            self.assertEqual(len(data["items"]), 1)
            item = data["items"][0]
            self.assertEqual(item["status"], "completed")
            self.assertEqual(item["duration_seconds"], 60)
            self.assertTrue(item["caller_phone"].startswith("+919"))
            self.assertNotIn("8765432", item["caller_phone"])
        finally:
            app.dependency_overrides.pop(get_db, None)


class TestTwilioNumberManagerEndpoints(unittest.TestCase):
    """Tests for /admin/twilio-numbers, /admin/twilio-numbers/status."""

    def setUp(self):
        self.client = TestClient(app)
        reset_verification_rate_limits()
        self.admin_id = uuid4()
        self.admin_token = create_access_token({"user_id": str(self.admin_id), "user_type": "admin"})
        self.user_token = create_access_token({"user_id": str(uuid4()), "user_type": "customer"})

    def test_auth_required_non_admin_rejected(self):
        # GET /admin/twilio-numbers
        resp = self.client.get(
            "/admin/twilio-numbers",
            headers={"Authorization": f"Bearer {self.user_token}"},
        )
        self.assertEqual(resp.status_code, 403)
        self.assertIn("Admin access required", resp.json()["detail"])

        # POST /admin/twilio-numbers
        resp = self.client.post(
            "/admin/twilio-numbers",
            json={"phone_number": "9876543210"},
            headers={"Authorization": f"Bearer {self.user_token}"},
        )
        self.assertEqual(resp.status_code, 403)

        # GET /admin/twilio-numbers/status
        resp = self.client.get(
            "/admin/twilio-numbers/status?phone_number=9876543210",
            headers={"Authorization": f"Bearer {self.user_token}"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_flag_off_returns_503(self):
        with patch.dict(os.environ, {"CALLS_ENABLED": "false"}):
            resp = self.client.get(
                "/admin/twilio-numbers",
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 503)
            self.assertIn("Calling is not available right now", resp.json()["detail"])

    def test_missing_credentials_returns_503(self):
        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "",
            "TWILIO_AUTH_TOKEN": "",
        }):
            resp = self.client.get(
                "/admin/twilio-numbers",
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 503)
            self.assertIn("credentials", resp.json()["detail"])

    @patch("routers.call_router.list_twilio_verified_caller_ids")
    def test_get_verified_numbers_list(self, mock_list):
        mock_list.return_value = [
            {
                "sid": "PN_test_123",
                "phone_number": "+919876543210",
                "friendly_name": "Test Phone",
                "date_created": "2026-10-20",
            }
        ]
        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "AC_mock",
            "TWILIO_AUTH_TOKEN": "token_mock",
        }):
            resp = self.client.get(
                "/admin/twilio-numbers",
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["total"], 1)
            self.assertEqual(data["items"][0]["phone_number"], "+91••••••3210")
            self.assertEqual(data["items"][0]["friendly_name"], "Test Phone")

    @patch("routers.call_router.check_twilio_number_verified")
    def test_post_already_verified(self, mock_check):
        mock_check.return_value = True
        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "AC_mock",
            "TWILIO_AUTH_TOKEN": "token_mock",
        }):
            resp = self.client.post(
                "/admin/twilio-numbers",
                json={"phone_number": "9876543210"},
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["status"], "already_verified")
            self.assertIsNone(data["validation_code"])
            self.assertEqual(data["phone_number"], "+91••••••3210")
            mock_check.assert_called_with("+919876543210", "AC_mock", "token_mock")

    @patch("routers.call_router.request_twilio_caller_id_validation")
    @patch("routers.call_router.check_twilio_number_verified")
    def test_post_pending_validation_flow(self, mock_check, mock_request):
        mock_check.return_value = False
        mock_request.return_value = {
            "validation_code": "481920",
            "call_sid": "CA_val_test",
        }
        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "AC_mock",
            "TWILIO_AUTH_TOKEN": "token_mock",
        }):
            resp = self.client.post(
                "/admin/twilio-numbers",
                json={"phone_number": "+919876543210"},
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertEqual(data["status"], "pending")
            self.assertEqual(data["validation_code"], "481920")
            self.assertIn("Twilio is calling this number now", data["message"])
            self.assertEqual(data["phone_number"], "+91••••••3210")

    @patch("routers.call_router.request_twilio_caller_id_validation")
    @patch("routers.call_router.check_twilio_number_verified")
    def test_post_rate_limit_exceeded(self, mock_check, mock_request):
        mock_check.return_value = False
        mock_request.return_value = {"validation_code": "123456"}

        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "AC_mock",
            "TWILIO_AUTH_TOKEN": "token_mock",
        }):
            # 10 allowed starts
            for _ in range(10):
                resp = self.client.post(
                    "/admin/twilio-numbers",
                    json={"phone_number": "9876543210"},
                    headers={"Authorization": f"Bearer {self.admin_token}"},
                )
                self.assertEqual(resp.status_code, 200)

            # 11th should be rate-limited (429)
            resp = self.client.post(
                "/admin/twilio-numbers",
                json={"phone_number": "9876543210"},
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 429)
            self.assertIn("Too many verification attempts", resp.json()["detail"])

    @patch("routers.call_router.check_twilio_number_verified")
    def test_get_status_polling(self, mock_check):
        mock_check.return_value = True
        with patch.dict(os.environ, {
            "CALLS_ENABLED": "true",
            "TWILIO_ACCOUNT_SID": "AC_mock",
            "TWILIO_AUTH_TOKEN": "token_mock",
        }):
            resp = self.client.get(
                "/admin/twilio-numbers/status?phone_number=9876543210",
                headers={"Authorization": f"Bearer {self.admin_token}"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertTrue(data["verified"])
            self.assertEqual(data["phone_number"], "+91••••••3210")


if __name__ == "__main__":
    unittest.main()

