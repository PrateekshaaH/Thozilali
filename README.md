# Thozilali Platform

Thozilali is an on-demand blue-collar services marketplace connecting customers with verified local service professionals across India.

## Architecture

- **Backend**: FastAPI (Python 3.12+), SQLAlchemy, PostgreSQL (Supabase / Render)
- **Mobile**: React Native / Expo
- **Admin Panel**: React, TypeScript, Vite

---

## Email OTP Delivery Configuration

The backend supports two email transport providers for delivering 6-digit verification codes (OTP):

1. **SMTP (Gmail SMTP)**: Used for local development and testing.
2. **Brevo (HTTPS API)**: Required for production environments such as **Render**.

> [!IMPORTANT]
> **Render blocks outbound SMTP traffic (ports 25, 465, 587)** on free and standard instances, resulting in `OSError` connection aborts or timeouts. In production deployments on Render, you **must set `EMAIL_PROVIDER=brevo`** so emails are transmitted over secure HTTPS (port 443).

### When to Use SMTP vs Brevo

| Environment | Provider | Why |
| :--- | :--- | :--- |
| **Local Development** | `EMAIL_PROVIDER=smtp` (or `OTP_DELIVERY=dev`) | Quick testing using a personal Gmail account and Google App Password (or instant on-screen OTP via `OTP_DELIVERY=dev`). |
| **Production (Render / Cloud)** | `EMAIL_PROVIDER=brevo` | Outbound SMTP is blocked on cloud hosts like Render. Brevo dispatches transactional emails via REST API (`POST https://api.brevo.com/v3/smtp/email`) over standard HTTPS (port 443). |

### Environment Variables

Configure the following variables in your `backend/.env`:

| Variable | Required For | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `OTP_DELIVERY` | All | OTP delivery mode: `"email"` or `"dev"`. | `"dev"` |
| `EMAIL_PROVIDER` | Email | Email transport provider: `"smtp"` or `"brevo"`. Unknown values fail loudly. | `"smtp"` |
| `BREVO_API_KEY` | Brevo | Brevo v3 API key (obtained from Brevo dashboard -> SMTP & API -> API Keys). | Empty placeholder |
| `EMAIL_FROM` | Brevo & SMTP | Sender name and email address. For Brevo, this must be a verified sender domain/address. | `Thozilali <noreply@yourdomain.com>` |
| `EMAIL_LOGO_URL` | Both | Public URL for the brand logo rendered inside the OTP email template. | `https://thozilali-three.vercel.app/brand/icon-192.png` |
| `SMTP_HOST` | SMTP | SMTP server hostname. | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP | SMTP server port (`587` for STARTTLS, `465` for SSL). | `587` |
| `SMTP_USERNAME` | SMTP | Gmail address used for SMTP login. | `your.app@gmail.com` |
| `SMTP_PASSWORD` | SMTP | 16-character Google App Password (no spaces). | `abcd efgh ijkl mnop` |

### Testing Email Delivery

You can run the diagnostic script from the backend directory to test email delivery using whichever provider is currently configured:

```bash
python backend/scripts/test_smtp.py <recipient_email>
```

The script will report:
- Active provider (`smtp` or `brevo`)
- Target endpoint or host
- HTTP response status code (for Brevo)
- Masked recipient status (without exposing secrets or full email addresses)
