import os
import re
import logging
from typing import Dict, Any, Optional
from collections import defaultdict
from datetime import datetime, timezone, timedelta
import httpx
from twilio.request_validator import RequestValidator

logger = logging.getLogger("thozilali.calls")


class CallBridgeError(Exception):
    """Raised when initiating or processing a Twilio call bridge fails."""
    def __init__(self, message: str, status_code: int = 500, twilio_code: Optional[int] = None):
        super().__init__(message)
        self.status_code = status_code
        self.twilio_code = twilio_code


def normalize_phone_e164(phone: str, default_country_code: str = "+91") -> str:
    """
    Normalise phone number to E.164 format.
    Default country: India (+91).
    Indian numbers are reduced to the canonical bare 10-digit form, then prefixed with +91.
    Already-formatted non-Indian E.164 numbers are preserved.
    """
    if not phone:
        return ""
    cleaned = phone.strip()
    digits = re.sub(r"\D", "", cleaned)
    cc_digits = default_country_code.lstrip("+")

    # Non-default country E.164 — preserve as-is
    if cleaned.startswith("+") and not digits.startswith(cc_digits):
        return f"+{digits}"

    # Reduce Indian input to canonical 10-digit, then build E.164
    if len(digits) == 12 and digits.startswith(cc_digits):
        digits = digits[len(cc_digits):]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    if len(digits) == 10:
        return f"{default_country_code}{digits}"

    return f"+{digits}"


def mask_phone(phone: Optional[str]) -> str:
    """
    Mask phone number for logging and display without exposing full digits.
    e.g. +919876543210 -> +91******10
    """
    if not phone:
        return "N/A"
    clean = str(phone).strip()
    if len(clean) <= 4:
        return "****"
    return f"{clean[:4]}******{clean[-2:]}"


def mask_phone_display(phone: Optional[str]) -> str:
    """
    Mask phone number for display in admin Twilio verification table.
    e.g. +919876543210 -> +91••••••3210
    """
    if not phone:
        return "N/A"
    clean = str(phone).strip()
    if clean.startswith("+91") and len(clean) >= 12:
        return f"+91••••••{clean[-4:]}"
    if len(clean) >= 8:
        prefix = clean[:3] if clean.startswith("+") else clean[:2]
        return f"{prefix}••••••{clean[-4:]}"
    return "****"


def normalize_public_backend_url() -> str:
    """PUBLIC_BACKEND_URL as https, no trailing slash. Never use request.url (proxy-unsafe)."""
    base = (os.getenv("PUBLIC_BACKEND_URL") or "https://thozilali.onrender.com").strip()
    if base.startswith("http://"):
        base = "https://" + base[len("http://"):]
    elif not base.startswith("https://"):
        base = "https://" + base.lstrip("/")
    return base.rstrip("/")


def build_twilio_webhook_url(path: str, query: Optional[str] = None) -> str:
    """Webhook URL Twilio signed: public base + path + optional query string."""
    if not path.startswith("/"):
        path = "/" + path
    url = f"{normalize_public_backend_url()}{path}"
    if query:
        url = f"{url}?{query}"
    return url


def form_params_as_strings(form) -> Dict[str, str]:
    """All posted form fields, including empty values, as a plain dict of strings."""
    params: Dict[str, str] = {}
    items = form.multi_items() if hasattr(form, "multi_items") else form.items()
    for key, value in items:
        params[str(key)] = "" if value is None else str(value)
    return params


def validate_twilio_signature(
    url: str,
    params: Dict[str, Any],
    signature: Optional[str],
    auth_token: Optional[str],
) -> bool:
    """
    Validate X-Twilio-Signature with Twilio's official RequestValidator.
    Params must include every posted form field (empty values included).
    """
    if not signature or not auth_token:
        return False
    string_params = {
        str(k): "" if v is None else str(v)
        for k, v in (params or {}).items()
    }
    return RequestValidator(auth_token).validate(url, string_params, signature)


def log_twilio_signature_failure(
    endpoint: str,
    url: str,
    param_names: list,
    auth_token_set: bool,
) -> None:
    """Safe failure log: no values, token, signature, or phone numbers."""
    logger.warning(
        "Twilio signature validation failed for %s: url=%s param_names=%s twilio_auth_token_set=%s",
        endpoint,
        url,
        param_names,
        bool(auth_token_set),
    )


# In-memory rate limiting: user_id (str) -> list of start timestamps
_call_start_timestamps = defaultdict(list)


def check_call_rate_limit(user_id: str, max_calls: int = 5, window_seconds: int = 3600) -> bool:
    """
    Check if the user has exceeded the call rate limit (max 5 calls per hour).
    Returns True if allowed, False if exceeded.
    """
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=window_seconds)

    # Prune old timestamps
    history = [t for t in _call_start_timestamps[str(user_id)] if t > cutoff]
    _call_start_timestamps[str(user_id)] = history

    return len(history) < max_calls


def record_call_start(user_id: str) -> None:
    """Record a successful call start for rate limiting."""
    now = datetime.now(timezone.utc)
    _call_start_timestamps[str(user_id)].append(now)


def reset_call_rate_limits() -> None:
    """Reset the in-memory call start history (useful for test suites)."""
    _call_start_timestamps.clear()


def initiate_twilio_call(
    caller_phone: str,
    call_id: str,
    account_sid: str,
    auth_token: str,
    twilio_phone: str,
    public_backend_url: str,
    timeout_seconds: float = 10.0,
) -> Dict[str, Any]:
    """
    Call Twilio REST API to ring the caller's phone first.
    When caller answers, Twilio fetches TwiML from our /calls/twiml/{call_id} endpoint.
    """
    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Calls.json"
    clean_base = public_backend_url.rstrip("/")
    twiml_url = f"{clean_base}/calls/twiml/{call_id}"
    status_callback = f"{clean_base}/calls/status"

    data = {
        "To": caller_phone,
        "From": twilio_phone,
        "Url": twiml_url,
        "StatusCallback": status_callback,
        "StatusCallbackMethod": "POST",
        "Timeout": "25",
    }

    masked_to = mask_phone(caller_phone)
    masked_from = mask_phone(twilio_phone)
    logger.info("Initiating Twilio call bridge: From %s to %s", masked_from, masked_to)

    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.post(url, data=data, auth=(account_sid, auth_token))

            if not resp.is_success:
                logger.error("Twilio API error (%d): %s", resp.status_code, resp.text[:200])
                twilio_code = None
                detail_msg = ""
                try:
                    err_json = resp.json()
                    twilio_code = err_json.get("code")
                    detail_msg = err_json.get("message", "")
                except Exception:
                    detail_msg = resp.text[:100]

                raise CallBridgeError(
                    f"Twilio API call failed with status {resp.status_code}: {detail_msg}",
                    status_code=resp.status_code,
                    twilio_code=twilio_code,
                )

            result = resp.json()
            call_sid = result.get("sid", "")
            logger.info("Twilio call initiated successfully (SID: %s)", call_sid)
            return result

    except httpx.TimeoutException:
        logger.error("Twilio API request timed out after %s seconds", timeout_seconds)
        raise CallBridgeError("Twilio connection timed out", status_code=504)
    except httpx.RequestError as e:
        logger.error("Twilio API network error: %s", type(e).__name__)
        raise CallBridgeError(f"Twilio network error: {type(e).__name__}", status_code=502)


# Rate limiting for Twilio caller ID validation requests (max 10 starts per admin per hour)
_verification_start_timestamps = defaultdict(list)


def check_verification_rate_limit(admin_id: str, max_starts: int = 10, window_seconds: int = 3600) -> bool:
    """
    Check if admin has exceeded the verification request rate limit (max 10 starts per hour).
    """
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=window_seconds)

    history = [t for t in _verification_start_timestamps[str(admin_id)] if t > cutoff]
    _verification_start_timestamps[str(admin_id)] = history

    return len(history) < max_starts


def record_verification_start(admin_id: str) -> None:
    """Record an initiated verification request for rate limiting."""
    now = datetime.now(timezone.utc)
    _verification_start_timestamps[str(admin_id)].append(now)


def reset_verification_rate_limits() -> None:
    """Reset the in-memory verification start history (useful for test suites)."""
    _verification_start_timestamps.clear()


def list_twilio_verified_caller_ids(
    account_sid: str,
    auth_token: str,
    timeout_seconds: float = 10.0,
) -> list[Dict[str, Any]]:
    """
    Fetch all verified Outgoing Caller IDs from Twilio REST API.
    """
    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/OutgoingCallerIds.json"
    logger.info("Fetching Twilio Outgoing Caller IDs list")
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(url, auth=(account_sid, auth_token))
            if not resp.is_success:
                logger.error("Twilio Outgoing Caller IDs fetch failed (%d): %s", resp.status_code, resp.text[:200])
                raise CallBridgeError(
                    f"Failed to fetch Twilio verified numbers ({resp.status_code})",
                    status_code=resp.status_code,
                )
            data = resp.json()
            return data.get("outgoing_caller_ids", [])
    except httpx.TimeoutException:
        logger.error("Twilio Outgoing Caller IDs request timed out after %s seconds", timeout_seconds)
        raise CallBridgeError("Twilio connection timed out", status_code=504)
    except httpx.RequestError as e:
        logger.error("Twilio Outgoing Caller IDs network error: %s", type(e).__name__)
        raise CallBridgeError(f"Twilio network error: {type(e).__name__}", status_code=502)


def check_twilio_number_verified(
    phone_e164: str,
    account_sid: str,
    auth_token: str,
    timeout_seconds: float = 10.0,
) -> bool:
    """
    Check if a specific E.164 phone number is verified in Twilio Outgoing Caller IDs.
    """
    from urllib.parse import quote_plus
    encoded_phone = quote_plus(phone_e164)
    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/OutgoingCallerIds.json?PhoneNumber={encoded_phone}"
    masked = mask_phone_display(phone_e164)
    logger.info("Checking Twilio verification status for %s", masked)
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(url, auth=(account_sid, auth_token))
            if not resp.is_success:
                logger.error("Twilio status check failed (%d): %s", resp.status_code, resp.text[:200])
                raise CallBridgeError(
                    f"Failed to check Twilio number status ({resp.status_code})",
                    status_code=resp.status_code,
                )
            data = resp.json()
            items = data.get("outgoing_caller_ids", [])
            for item in items:
                if item.get("phone_number") == phone_e164:
                    return True
            return False
    except httpx.TimeoutException:
        logger.error("Twilio status check timed out after %s seconds", timeout_seconds)
        raise CallBridgeError("Twilio connection timed out", status_code=504)
    except httpx.RequestError as e:
        logger.error("Twilio status check network error: %s", type(e).__name__)
        raise CallBridgeError(f"Twilio network error: {type(e).__name__}", status_code=502)


def request_twilio_caller_id_validation(
    phone_e164: str,
    account_sid: str,
    auth_token: str,
    friendly_name: str = "Thozilali test",
    timeout_seconds: float = 10.0,
) -> Dict[str, Any]:
    """
    Initiate a Twilio Outgoing Caller ID validation call to a phone number.
    Twilio calls the number and asks the person to enter the validation_code.
    """
    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/OutgoingCallerIds.json"
    data = {
        "PhoneNumber": phone_e164,
        "FriendlyName": friendly_name,
    }
    masked = mask_phone_display(phone_e164)
    logger.info("Starting Twilio caller ID validation request for %s", masked)
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.post(url, data=data, auth=(account_sid, auth_token))
            if not resp.is_success:
                logger.error("Twilio validation request failed (%d): %s", resp.status_code, resp.text[:200])
                err_msg = ""
                try:
                    err_json = resp.json()
                    err_msg = err_json.get("message", "")
                except Exception:
                    err_msg = resp.text[:100]
                raise CallBridgeError(
                    f"Twilio validation request failed: {err_msg}",
                    status_code=resp.status_code,
                )
            return resp.json()
    except httpx.TimeoutException:
        logger.error("Twilio validation request timed out after %s seconds", timeout_seconds)
        raise CallBridgeError("Twilio connection timed out", status_code=504)
    except httpx.RequestError as e:
        logger.error("Twilio validation request network error: %s", type(e).__name__)
        raise CallBridgeError(f"Twilio network error: {type(e).__name__}", status_code=502)
