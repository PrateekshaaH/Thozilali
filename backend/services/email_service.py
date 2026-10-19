import os
import ssl
import smtplib
import logging
from typing import Optional, Tuple
from email.message import EmailMessage
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger("thozilali.email")


class EmailDeliveryError(Exception):
    """Raised when an email cannot be delivered."""
    def __init__(self, message: str, category: str = "general"):
        super().__init__(message)
        self.category = category  # "auth", "connect-timeout", "refused", "config-missing", "general"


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


def check_smtp_config_at_startup() -> None:
    """
    If OTP_DELIVERY is set to 'email', verify required SMTP credentials are provided.
    Logs a single clear warning if missing, with no secret values.
    """
    otp_delivery = os.getenv("OTP_DELIVERY", "").strip().lower()
    if otp_delivery == "email":
        required_vars = ["SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD"]
        missing = [var for var in required_vars if not os.getenv(var)]
        if missing:
            logger.warning("SMTP not configured")


# Check configuration when module is loaded
check_smtp_config_at_startup()


def build_otp_email_content(code: str) -> Tuple[str, str, str]:
    """
    Build email subject, plain text body, and responsive HTML body.
    Separated from the transport function so templates are decoupled from email delivery.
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
    Kept as an isolated function so it can be swapped for an HTTPS email API if outbound SMTP is blocked.
    """
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    port_str = os.getenv("SMTP_PORT", "587")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    email_from = os.getenv("EMAIL_FROM") or (f"Thozilali <{username}>" if username else "Thozilali")

    if not username or not password or not host:
        logger.error("SMTP transport error: missing required SMTP configuration")
        raise EmailDeliveryError("SMTP configuration is missing or incomplete", category="config-missing")

    try:
        port = int(port_str)
    except ValueError:
        logger.error("SMTP transport error: invalid SMTP_PORT '%s'", port_str)
        raise EmailDeliveryError("Invalid SMTP port configuration", category="config-missing")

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

        logger.info("Successfully sent email to %s", masked)

    except smtplib.SMTPAuthenticationError:
        logger.error("SMTP authentication failed while sending to %s", masked)
        raise EmailDeliveryError("Authentication failed with email server", category="auth")
    except smtplib.SMTPRecipientsRefused:
        logger.error("Recipient was refused by SMTP server for %s", masked)
        raise EmailDeliveryError("Recipient email refused by server", category="refused")
    except (smtplib.SMTPConnectError, TimeoutError, OSError) as e:
        logger.error("SMTP connection or timeout error while sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Connection to email server timed out or failed", category="connect-timeout")
    except smtplib.SMTPException as e:
        logger.error("SMTP error while sending to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Email delivery failed", category="general")
    except Exception as e:
        logger.error("Unexpected error sending email to %s: %s", masked, type(e).__name__)
        raise EmailDeliveryError("Unexpected error sending email", category="general")


async def send_otp_email(to_email: str, code: str) -> None:
    """
    Asynchronous OTP email dispatcher.
    Delegates the blocking SMTP transport to a worker thread via starlette run_in_threadpool.
    """
    subject, text_content, html_content = build_otp_email_content(code)
    await run_in_threadpool(send_smtp_transport, to_email, subject, text_content, html_content)


def send_otp_email_sync(to_email: str, code: str) -> None:
    """
    Synchronous OTP email dispatcher for CLI diagnostic scripts.
    """
    subject, text_content, html_content = build_otp_email_content(code)
    send_smtp_transport(to_email, subject, text_content, html_content)
