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

---

## Masked In-App Calls (Twilio Bridge)

Thozilali features privacy-preserving in-app calling between customers and service providers on active bookings (`accepted` or `in_progress`). Neither party's real phone number is ever exposed to the client or to the other party.

### How the Call Bridge Works

1. **Initiation**: The customer or provider taps "Call" on their mobile Booking Detail screen. The mobile app posts to `POST /calls/start` with the `booking_id`.
2. **Authorization & Privacy**: The backend verifies that the caller is a party to an active booking, checks the 5-calls/hour rate limit, creates an audit record in `call_logs`, and calls the Twilio REST API (`POST https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Calls.json`).
3. **First Leg (Ring Caller)**: Twilio rings the *caller's* phone first from your official Twilio phone number (`TWILIO_PHONE_NUMBER`).
4. **Bridge Leg (TwiML Bridge)**: When the caller answers, Twilio requests TwiML instructions from `POST /calls/twiml/{call_id}`. The backend validates the `X-Twilio-Signature` and returns TwiML with a `<Say>` prompt followed by `<Dial callerId="TWILIO_PHONE_NUMBER"><Number>+91...</Number></Dial>` dialing the receiver.
5. **Caller ID Preservation**: Both parties see only the platform's Twilio number on their caller ID screens.
6. **Status Callback**: When the call finishes, Twilio posts duration and status to `POST /calls/status`, updating the `call_logs` table.

### Environment Variables

Configure the following variables in your `backend/.env` (and Render dashboard):

| Variable | Description | Example / Notes |
| :--- | :--- | :--- |
| `CALLS_ENABLED` | Feature flag to enable/disable calling across platform. When `false`, calling is safely disabled with 503 and hidden from UI. | `true` or `false` (default `false`) |
| `TWILIO_ACCOUNT_SID` | Your Twilio Account SID. | `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` |
| `TWILIO_AUTH_TOKEN` | Your Twilio Auth Token (used for API basic auth and webhook signature validation). | Secret auth token |
| `TWILIO_PHONE_NUMBER` | Your Twilio voice-capable phone number in E.164 format. | `+1xxxxxxxxxx` or `+91xxxxxxxxxx` |
| `PUBLIC_BACKEND_URL` | Publicly accessible URL of the backend used by Twilio for TwiML and status webhooks. | `https://thozilali.onrender.com` |

### Twilio Trial Account Requirements & Gotchas

> [!WARNING]
> If you are using a **Twilio Trial Account**, calls will fail unless these two requirements are met:
> 1. **Verified Phone Numbers Only**: Twilio trial accounts can only place calls to numbers verified in your Twilio Console or via the Thozilali Admin **"Call numbers"** page (`/admin/twilio-numbers`). Unverified numbers receive a clear friendly error: *"This number isn't verified for calling yet. Please contact support."*
> 2. **India Voice Geo-Permissions**: Twilio blocks outbound calls to Indian phone numbers (`+91`) by default on new accounts. You **must enable India** in the Twilio Console:
>    - Go to: **Twilio Console -> Voice -> Settings -> Geo Permissions**
>    - Find **India (+91)** and check the box to allow outbound calls.

### Database Setup

Run `backend/sql/setup_phases_2-5.sql` in your Supabase SQL Editor to create the `call_logs` table, indexes, and update your administrator email for OTP login.

---

## Running Tests and Building

### 1. Backend Unit and Integration Tests
Backend tests run locally with Twilio and Email services fully mocked (no live calls or emails sent):
```bash
python -m unittest backend/tests/test_calls.py
```

### 2. Mobile App Type Check
Validate the React Native / Expo TypeScript codebase:
```bash
cd mobile
npx tsc --noEmit
```

### 3. Admin Panel Build
Compile and bundle the React / Vite admin console:
```bash
cd admin-panel
npm run build
```

