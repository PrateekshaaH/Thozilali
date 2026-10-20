import os
import ssl
import smtplib
import logging
from email.utils import parseaddr
from typing import Optional, Tuple, Dict, Any
from email.message import EmailMessage
import requests
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger("thozilali.email")


class EmailDeliveryError(Exception):
    """Raised when an email cannot be delivered."""
    def __init__(
        self,
        message: str,
        category: str = "general",
        status_code: Optional[int] = None,
        provider: Optional[str] = None,
    ):
        super().__init__(message)
        self.category = category  # "auth", "connect-timeout", "connect-error", "refused", "config-missing", "config-invalid", "api-error", "general"
        self.status_code = status_code
        self.provider = provider


def mask_email(email: Optional[str]) -> Optional[str]:
    """
    Mask email address for logging and client responses.
    e.g. sarah@gmail.com -> s****@gmail.com
         a@gmail.com     -> a*@gmail.com
    """
    if not email or "@" not in email:
        return email
    username, domain = email.split("@", 1)
    if len(username) <= 1:
        masked_user = f"{username}*"
    elif len(username) == 2:
        masked_user = f"{username[0]}*"
    else:
        stars = "*" * min(4, len(username) - 1)
        masked_user = f"{username[0]}{stars}"
    return f"{masked_user}@{domain}"


def check_email_config_at_startup() -> None:
    """
    If OTP_DELIVERY is set to 'email', verify required credentials for the active EMAIL_PROVIDER.
    Logs a single clear warning if missing, with no secret values.
    """
    otp_delivery = os.getenv("OTP_DELIVERY", "").strip().lower()
    if otp_delivery != "email":
        return

    provider = (os.getenv("EMAIL_PROVIDER") or "smtp").strip().lower()
    if provider == "brevo":
        if not os.getenv("BREVO_API_KEY"):
            logger.warning("Brevo not configured: BREVO_API_KEY missing")
        from_val = os.getenv("EMAIL_FROM") or os.getenv("SMTP_USERNAME")
        if not from_val:
            logger.warning("Brevo not configured: EMAIL_FROM missing")
    elif provider == "smtp":
        required_vars = ["SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD"]
        missing = [var for var in required_vars if not os.getenv(var)]
        if missing:
            logger.warning("SMTP not configured")
    else:
        logger.warning("Invalid EMAIL_PROVIDER configured: '%s'. Expected 'smtp' or 'brevo'.", provider)


# Keep backwards compatibility alias
check_smtp_config_at_startup = check_email_config_at_startup

# Check configuration when module is loaded
check_email_config_at_startup()


def build_otp_email_content(code: str) -> Tuple[str, str, str]:
    """
    Build email subject, plain text body, and responsive HTML body.
    Separated from transport functions so templates are shared between SMTP and Brevo HTTPS.
    """
    subject = "Your Thozilali verification code"
    logo_url = os.getenv(
        "EMAIL_LOGO_URL",
        "https://thozilali-three.vercel.app/brand/icon-192.png",
    )

    text_content = (
        f"Your Thozilali verification code is: {code}\n\n"
        "This code expires in 5 minutes.\n"
        "If you didn't request this, you can ignore this email."
    )

    # Spaced code for display (e.g. 1 2 3 4 5 6)
    spaced_code = " ".join(list(code))

    # HTML body: ivory background #FFFCEF, burgundy #7A1F3D heading and code block,
    # logo image (width 56) with 'Thozilali' text, spaced code, expiry note.
    # Uses table-based inline styling for high compatibility across email clients.
    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FFFCEF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#FFFCEF" style="table-layout: fixed;">
    <tr>
      <td align="center" style="padding: 40px 16px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 480px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E8DFD3; box-shadow: 0 4px 12px rgba(122, 31, 61, 0.06); overflow: hidden;">
          <!-- Header with Logo and Brand -->
          <tr>
            <td align="center" style="padding: 36px 24px 20px 24px; text-align: center;">
              <img src="{logo_url}" alt="Thozilali" width="56" height="56" style="display: block; margin: 0 auto; border: 0; width: 56px; height: 56px;" />
              <div style="font-size: 20px; font-weight: 700; color: #7A1F3D; margin-top: 10px; letter-spacing: 0.5px;">Thozilali</div>
            </td>
          </tr>
          <!-- Content Body -->
          <tr>
            <td style="padding: 0 32px 32px 32px; text-align: center;">
              <h1 style="color: #7A1F3D; font-size: 22px; font-weight: 700; margin: 0 0 12px 0;">Verification Code</h1>
              <p style="color: #554841; font-size: 15px; line-height: 1.5; margin: 0 0 24px 0;">Use the 6-digit code below to verify your account:</p>
              
              <!-- Code block -->
              <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin: 0 auto 24px auto;">
                <tr>
                  <td align="center" style="background-color: #FFFCEF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 18px 28px;">
                    <div style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #7A1F3D; text-align: center;">
                      {spaced_code}
                    </div>
                  </td>
                </tr>
              </table>

              <p style="color: #7A1F3D; font-size: 13px; font-weight: 600; margin: 0 0 16px 0;">This code expires in 5 minutes.</p>
              <p style="color: #8C7E77; font-size: 12px; line-height: 1.5; margin: 0;">If you didn't request this, you can ignore this email.</p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #FFFCEF; border-top: 1px solid #F0E8DC; padding: 16px 24px; text-align: center;">
              <p style="color: #A0938C; font-size: 11px; margin: 0;">&copy; Thozilali Platform. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    return subject, text_content, html_content


def send_smtp_transport(to_email: str, subject: str, text_content: str, html_content: str) -> None:
    """
    Core SMTP transport function.
    Handles credential retrieval, message construction, socket connection, login and sending.
    """
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    port_str = os.getenv("SMTP_PORT", "587")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    email_from = os.getenv("EMAIL_FROM") or (f"Thozilali <{username}>" if username else "Thozilali")

    if not username or not password or not host:
        logger.error("SMTP transport error: missing required SMTP configuration")
        raise EmailDeliveryError("SMTP configuration is missing or incomplete", category="config-missing", provider="smtp")

    try:
        port = int(port_str)
    except ValueError:
        logger.error("SMTP transport error: invalid SMTP_PORT '%s'", port_str)
        raise EmailDeliveryError("Invalid SMTP port configuration", category="config-missing", provider="smtp")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = email_from
    msg["To"] = to_email
    msg.set_content(text_content)
    msg.add_alternative(html_content, subtype="html")

    masked = mask_email(to_email)

    try:
        if port == 465:
            # Implicit SSL
            context = ssl.create_default_context()
            with smtplib.SMTP_SSL(host, port, timeout=10, context=context) as server:
                server.login(username, password)
                server.send_message(msg)
        else:
            # Explicit STARTTLS (default port 587)
            with smtplib.SMTP(host, port, timeout=10) as server:
                context = ssl.create_default_context()
                server.starttls(context=context)
                server.login(username, password)
                server.send_message(msg)

        logger.info("Successfully sent email via SMTP to %s", masked)

    except smtplib.SMTPAuthenticationError:
        logger.error("SMTP authentication failed while sending to %s", masked)
        raise EmailDeliveryError("Authentication failed with email server", category="auth", provider="smtp")
    except smtplib.SMTPRecipientsRefused:
        logger.error("Recipient was refused by SMTP server for %s", masked)
        raise EmailDeliveryError("Recipient email refused by server", category="refused", provider="smtp")
    except (smtplib.SMTPConnectError, TimeoutError, OSError) as e:
        logger.error("SMTP connection or timeout error while sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Connection to email server timed out or failed", category="connect-timeout", provider="smtp")
    except smtplib.SMTPException as e:
        logger.error("SMTP error while sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Email delivery failed", category="general", provider="smtp")
    except Exception as e:
        logger.error("Unexpected error sending email via SMTP to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Unexpected error sending email", category="general", provider="smtp")


def send_brevo_transport(to_email: str, subject: str, text_content: str, html_content: str) -> int:
    """
    HTTPS transport function for Brevo's v3 transactional email API.
    Sends over port 443 with a 10-second timeout.
    Returns HTTP status code on success.
    """
    api_key = (os.getenv("BREVO_API_KEY") or "").strip()
    if not api_key:
        logger.error("Brevo transport error: BREVO_API_KEY is not configured")
        raise EmailDeliveryError("Brevo API key is missing", category="config-missing", provider="brevo")

    email_from_raw = (os.getenv("EMAIL_FROM") or "").strip()
    sender_name = "Thozilali"
    sender_email = ""

    if email_from_raw:
        parsed_name, parsed_email = parseaddr(email_from_raw)
        if parsed_name:
            sender_name = parsed_name
        if parsed_email:
            sender_email = parsed_email
        else:
            sender_email = email_from_raw
    else:
        sender_email = (os.getenv("SMTP_USERNAME") or "").strip()

    if not sender_email or "@" not in sender_email:
        logger.error("Brevo transport error: EMAIL_FROM is not configured with a valid email address")
        raise EmailDeliveryError("EMAIL_FROM configuration is missing or invalid", category="config-missing", provider="brevo")

    masked = mask_email(to_email)

    headers = {
        "api-key": api_key,
        "accept": "application/json",
        "content-type": "application/json",
    }

    payload = {
        "sender": {
            "name": sender_name,
            "email": sender_email,
        },
        "to": [
            {"email": to_email.strip()}
        ],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": text_content,
    }

    url = "https://api.brevo.com/v3/smtp/email"

    try:
        response = requests.post(url, headers=headers, json=payload, timeout=10)

        if 200 <= response.status_code < 300:
            logger.info("Successfully sent email via Brevo (HTTP %d) to %s", response.status_code, masked)
            return response.status_code

        # Non-2xx response: extract error message from response body
        error_message = ""
        try:
            err_body = response.json()
            if isinstance(err_body, dict):
                error_message = err_body.get("message") or str(err_body)
            else:
                error_message = response.text[:200]
        except Exception:
            error_message = response.text[:200] if response.text else "No response body"

        logger.error("Brevo API error (status %d) sending to %s: %s", response.status_code, masked, error_message)
        raise EmailDeliveryError(
            f"Brevo API error (HTTP {response.status_code}): {error_message}",
            category="api-error",
            status_code=response.status_code,
            provider="brevo",
        )

    except requests.exceptions.Timeout:
        logger.error("Brevo connection timed out sending to %s", masked)
        raise EmailDeliveryError("Brevo request timed out", category="connect-timeout", provider="brevo")
    except requests.exceptions.RequestException as e:
        logger.error("Brevo network error sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError(f"Brevo network error: {type(e).__name__}", category="connect-error", provider="brevo")
    except EmailDeliveryError:
        raise
    except Exception as e:
        logger.error("Unexpected error in Brevo transport sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Unexpected error sending email", category="general", provider="brevo")


def send_email_transport(to_email: str, subject: str, text_content: str, html_content: str) -> Dict[str, Any]:
    """
    Route email delivery to the configured transport provider (SMTP or Brevo).
    Default is 'smtp' if EMAIL_PROVIDER is unset.
    """
    provider = (os.getenv("EMAIL_PROVIDER") or "smtp").strip().lower()

    if provider == "brevo":
        status_code = send_brevo_transport(to_email, subject, text_content, html_content)
        return {"provider": "brevo", "status_code": status_code}
    elif provider == "smtp":
        send_smtp_transport(to_email, subject, text_content, html_content)
        return {"provider": "smtp", "status_code": None}
    else:
        logger.error("Invalid EMAIL_PROVIDER configured: '%s'. Expected 'smtp' or 'brevo'.", provider)
        raise EmailDeliveryError(
            f"Unsupported EMAIL_PROVIDER '{provider}'. Expected 'smtp' or 'brevo'.",
            category="config-invalid",
            provider=provider,
        )


async def send_otp_email(to_email: str, code: str) -> None:
    """
    Asynchronous OTP email dispatcher.
    Delegates blocking network operations to a worker thread via starlette run_in_threadpool.
    """
    subject, text_content, html_content = build_otp_email_content(code)
    await run_in_threadpool(send_email_transport, to_email, subject, text_content, html_content)


def send_otp_email_sync(to_email: str, code: str) -> Dict[str, Any]:
    """
    Synchronous OTP email dispatcher for CLI diagnostic scripts.
    Returns info dict: {"provider": str, "status_code": Optional[int]}
    """
    subject, text_content, html_content = build_otp_email_content(code)
    return send_email_transport(to_email, subject, text_content, html_content)
