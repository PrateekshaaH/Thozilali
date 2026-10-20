import os
import re
import hmac
import hashlib
import base64
import logging
from typing import Dict, Any, Optional
from collections import defaultdict
from datetime import datetime, timezone, timedelta
import httpx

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
    Handles 10-digit local numbers, numbers with leading 0, or already formatted numbers.
    """
    if not phone:
        return ""
    cleaned = phone.strip()
    digits = re.sub(r"\D", "", cleaned)

    if cleaned.startswith("+"):
        return f"+{digits}"
    if len(digits) == 10:
        return f"{default_country_code}{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"{default_country_code}{digits[1:]}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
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


def validate_twilio_signature(
    url: str,
    params: Dict[str, Any],
    signature: Optional[str],
    auth_token: Optional[str],
) -> bool:
    """
    Validate Twilio's X-Twilio-Signature header using HMAC-SHA1.
    Follows Twilio's official validation specification without requiring external SDK.
    """
    if not signature or not auth_token:
        return False

    # Take the exact request URL
    data = url

    # Sort POST params alphabetically by key, then concatenate key and value
    if params:
        for key in sorted(params.keys()):
            val = params[key]
            data += f"{key}{val}"

    # HMAC-SHA1 with auth_token
    computed = base64.b64encode(
        hmac.new(auth_token.encode("utf-8"), data.encode("utf-8"), hashlib.sha1).digest()
    ).decode("utf-8")

    return hmac.compare_digest(computed, signature)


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
