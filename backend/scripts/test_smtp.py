import os
import sys
from pathlib import Path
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
    if len(sys.argv) < 2:
        print("Usage: python test_smtp.py <recipient_email>")
        sys.exit(1)

    recipient = sys.argv[1].strip()
    if "@" not in recipient:
        print("ERROR: Invalid recipient email address.")
        sys.exit(1)

    masked = mask_email(recipient)
    port = os.getenv("SMTP_PORT", "587")
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")

    print(f"Testing SMTP connection to {host}:{port}...")

    try:
        # Send a diagnostic test OTP code
        send_otp_email_sync(recipient, "987654")
        print(f"SUCCESS: Test email successfully sent to {masked}")
        sys.exit(0)
    except EmailDeliveryError as e:
        print(f"FAILED: [{e.category}] {e}")
        sys.exit(1)
    except Exception as e:
        print(f"FAILED: [general] Unexpected error: {type(e).__name__}")
        sys.exit(1)


if __name__ == "__main__":
    main()
