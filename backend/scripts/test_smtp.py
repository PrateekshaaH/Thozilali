import os
import sys
from pathlib import Path
from email.utils import parseaddr
from dotenv import load_dotenv

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

# Load .env file
load_dotenv(backend_dir / ".env")

from services.email_service import (
    send_otp_email_sync,
    mask_email,
    EmailDeliveryError,
)


def main():
    if len(sys.argv) >= 2:
        recipient = sys.argv[1].strip()
    else:
        # Fallback to configured sender email if available for quick diagnostic runs
        raw_from = os.getenv("EMAIL_FROM") or os.getenv("SMTP_USERNAME") or ""
        _, parsed_email = parseaddr(raw_from)
        recipient = (parsed_email or raw_from).strip()

    if not recipient or "@" not in recipient:
        print("Usage: python test_smtp.py <recipient_email>")
        sys.exit(1)

    masked = mask_email(recipient)
    provider = (os.getenv("EMAIL_PROVIDER") or "smtp").strip().lower()

    print(f"Provider: {provider}")

    if provider == "brevo":
        print("Endpoint: https://api.brevo.com/v3/smtp/email")
    else:
        port = os.getenv("SMTP_PORT", "587")
        host = os.getenv("SMTP_HOST", "smtp.gmail.com")
        print(f"Server: {host}:{port}")

    print(f"Sending test OTP email to {masked}...")

    try:
        # Send a diagnostic test OTP code
        result = send_otp_email_sync(recipient, "987654")
        if provider == "brevo":
            http_status = result.get("status_code", 201) if isinstance(result, dict) else 201
            print(f"HTTP Status: {http_status}")
            print(f"SUCCESS: Test email successfully sent to {masked} via Brevo (HTTP {http_status})")
        else:
            print(f"SUCCESS: Test email successfully sent to {masked} via SMTP")
        sys.exit(0)
    except EmailDeliveryError as e:
        if provider == "brevo" or getattr(e, "provider", None) == "brevo":
            if getattr(e, "status_code", None):
                print(f"HTTP Status: {e.status_code}")
        print(f"FAILED: [{e.category}] {e}")
        sys.exit(1)
    except Exception as e:
        print(f"FAILED: [general] Unexpected error: {type(e).__name__}")
        sys.exit(1)


if __name__ == "__main__":
    main()
