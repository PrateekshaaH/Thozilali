# Thozilali: Email OTP (Gmail SMTP) + In-app Calls (Twilio) — Staged Build

Read this whole file first. Work in PHASES. After each phase, STOP, show me the
diff and what to test, and wait until I reply "continue". Never run git commands.
Never print, log or commit secrets.

## Global rules
- Do not touch logos, theme colours, the tab bar layout, or the Welcome/Legal screens.
- No hardcoded secrets. All keys come from environment variables. Update
  `backend/.env.example` with every new variable (empty values).
- Do not create database tables or columns yourself. When one is needed, output the exact
  Supabase SQL for me to run (match the real primary key names in `models.py`), then wait.
- Keep the existing dev-OTP fallback working (see Phase 1 rules).
- Keep existing JWT issuance, rate limits and the pending-signup-until-verified behaviour.
- Email is sent with Python's standard library (`smtplib`, `email.message`), so NO new
  package is needed for email. Only add `twilio` to `requirements.txt` (Phase 3).

## New environment variables (backend)
```
OTP_DELIVERY=email            # "email" or "dev"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587                 # 587 = STARTTLS (default). 465 = implicit SSL (support both)
SMTP_USERNAME=                # the Gmail address used to send
SMTP_PASSWORD=                # 16-character Google App Password (no spaces)
EMAIL_FROM=Thozilali <your_gmail@gmail.com>   # must use the same Gmail address as SMTP_USERNAME
EMAIL_LOGO_URL=https://thozilali-three.vercel.app/brand/icon-192.png
CALLS_ENABLED=true
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=          # E.164, voice-capable, e.g. +1XXXXXXXXXX
PUBLIC_BACKEND_URL=           # e.g. https://thozilali-api.onrender.com (no trailing slash)
```

---

## PHASE 0 — Read and report only (change nothing)

1. Confirm whether the **provider onboarding banner** exists in
   `ProviderRequestsScreen` (banner "Complete your service profile to start receiving
   requests." with a "Create Profile" button, shown only when the provider has no profiles).
   Report yes/no. If no, implement it now exactly as described, then continue.
2. Show me: `models.py` (User, Booking, any call/log models), the auth router
   (`signup`, `login`, `verify-otp`), `auth.py` OTP store functions, `schemas.py`
   (OTPResponse, UserSignup), the booking router, and mobile
   `BookingDetailScreen`, `OTPScreen`, `SignupScreen`, `PhoneScreen`,
   and the admin panel login page.
3. List every possible booking status value and say which ones mean "active"
   (accepted / in progress / not yet completed or cancelled).
4. Tell me how the backend reads env vars and how it is deployed (host, config files).
   Also tell me which host/plan the backend runs on, because some free hosting plans block
   outbound SMTP ports (25, 465, 587). If you can tell from the config files, say so.
5. Write the exact **Supabase SQL** for a new `call_logs` table using the real
   column names/types of `users` and `bookings`:
   - call_id UUID PK default gen_random_uuid()
   - booking_id (FK to bookings, ON DELETE CASCADE)
   - caller_id, callee_id (FK to users)
   - twilio_call_sid VARCHAR(64) nullable
   - status VARCHAR(32) not null default 'initiated'
   - duration_seconds INTEGER nullable
   - created_at TIMESTAMPTZ not null default now()
   Output the SQL only; I will run it. Then add the matching `CallLog` model to
   `models.py` in Phase 3 once I confirm the table exists.

STOP. Wait for "continue".

---

## PHASE 1 — Email OTP backend (Gmail SMTP)

Goal: OTPs are delivered to the user's email instead of shown on screen.

1. Create `backend/services/email_service.py` with `send_otp_email(to_email, code)`:
   - Sends through Gmail SMTP using `smtplib`. Read `SMTP_HOST`, `SMTP_PORT`,
     `SMTP_USERNAME`, `SMTP_PASSWORD`, `EMAIL_FROM` from env.
   - Port 587: `SMTP(...)` then `starttls()` with a default SSL context.
     Port 465: `SMTP_SSL(...)`. Use a 10-second timeout. Always close the connection.
   - Subject: `Your Thozilali verification code`.
   - Build a `multipart/alternative` message: plain-text part plus HTML part.
   - HTML body: ivory background `#FFFCEF`, burgundy `#7A1F3D` heading and code block,
     the logo image from `EMAIL_LOGO_URL` (width 56) with the text "Thozilali" under it,
     the 6-digit code large and spaced, "This code expires in 5 minutes.",
     and "If you didn't request this, you can ignore this email."
     Use inline CSS and table-based layout so it renders in Gmail/Outlook.
   - Raises a clean internal error on failure (auth failure, connection/timeout, refused
     recipient); never logs the code, the password, or the full email address
     (mask like `s****@gmail.com` in logs).
   - `smtplib` is blocking: run it with `run_in_threadpool` (or `asyncio.to_thread`)
     so the event loop is not blocked.
   - If any SMTP env var is missing while `OTP_DELIVERY=email`, treat it as a send failure
     (503 below) and log a single clear "SMTP not configured" warning at startup, with no values.
2. Email on signup: `UserSignup` gets a required `email` field (trim, lowercase, validate
   format). `POST /auth/signup` returns 400 `"Email is already registered"` if the email
   exists (case-insensitive) and 400 `"Phone number is already registered"` as today.
   Store `email` inside the pending signup data; create the `User` with `email`
   when the OTP is verified. The `email` column already exists on `User`.
3. Delivery rules in `signup` and `login`:
   - If `OTP_DELIVERY == "email"` and the user (or pending signup) has an email:
     send the OTP by email, return `otp_code: null`, `delivery: "email"`, and
     `masked_email` like `s****@gmail.com`.
   - Otherwise, if `DEV_OTP` is true (existing behaviour): return the OTP in the response with
     `delivery: "dev"` and `masked_email: null`. This keeps old seeded users (no email) working.
   - Otherwise return 400 `"No email on file for this account. Please contact support."`
   - If sending fails: return 503 `"We couldn't send the code right now. Please try again."`
     and remove the stored OTP so rate limits are not burned unfairly.
4. Add `delivery` (str) and `masked_email` (optional str) to `OTPResponse`.
5. Keep: 5 wrong attempts lockout, 3 sends per 10 minutes per phone, 300 s expiry.
6. Do not expose email addresses in any other endpoint.
7. Add a small admin-safe diagnostic: a script `backend/scripts/test_smtp.py` that reads the
   same env vars, connects, authenticates, and sends a test email to an address I pass as an
   argument. It prints only success or a short error category (auth / connect-timeout / refused),
   never secrets. I will use it to check that my host allows SMTP before I test the app.

Test plan to give me: (a) signup with email, (b) login of a user with email, (c) login of an
old user with no email (dev fallback), (d) duplicate email, (e) SMTP failure handling
(wrong app password, blocked port), (f) running `test_smtp.py` locally and on the deployed host.
Also tell me Gmail's limits: a personal Gmail account can send roughly 500 emails per day,
which is plenty for a demo, and emails sent via SMTP always show my Gmail address as the sender.

STOP. Wait for "continue".

---

## PHASE 2 — Email OTP in the mobile app and admin panel

Mobile:
1. `SignupScreen`: add a required **Email** field (keyboardType email-address, autoCapitalize none,
   inline validation) between Full Name and the role cards. Send it in the signup request.
   Show inline errors for "Email is already registered" with a "Sign in instead" button.
2. Pass `email` and `delivery`/`masked_email` through navigation params to `OTPScreen`.
   Update `types.ts` accordingly.
3. `OTPScreen`:
   - If `delivery === "email"`: show "We sent a 6-digit code to {masked_email}" and
     "Check your inbox and spam folder."; do NOT show any on-screen code.
   - If `delivery === "dev"`: keep the existing dev hint.
   - Add a **Resend code** button with a 30-second countdown that calls the same
     signup/login endpoint again; show the 429 messages cleanly.
4. Keep the layout rules: ScrollView, single centred column, no absolute positioning.

Admin panel:
5. Login page: same behaviour. Show "Code sent to {masked_email}" and hide the
   "Development Mode OTP" box when `delivery === "email"`. Keep it when `delivery === "dev"`.
   Add the Resend button with countdown. Do not change colours or logos.

STOP. Wait for "continue". (I will test email delivery end to end before Phase 3.)

---

## PHASE 3 — Twilio masked call bridge (backend)

Design: user taps Call -> Twilio calls THEIR phone -> when they answer, Twilio dials the
other person. Both sides only ever see the Twilio number. No phone number is ever sent to
the mobile app or admin panel.

1. Add the `CallLog` model (use the table I created from your Phase 0 SQL).
2. `backend/services/call_service.py`: wrapper around the Twilio REST client.
   Add `twilio` to `requirements.txt`. Run the blocking Twilio call with `run_in_threadpool`.
3. `POST /bookings/{booking_id}/call` (JWT required):
   - 503 `"Calling is currently unavailable."` if `CALLS_ENABLED` is not true or Twilio env vars are missing.
   - Requester must be the customer or the provider of that booking, else 403.
   - Booking must be in an ACTIVE status (use the list from Phase 0), else 400
     `"Calls are only available for active bookings."`
   - Rate limits: max 5 calls per booking per hour and 20 per user per day, else 429.
   - Callee = the other party of the booking. Normalise both numbers to E.164 (+91 for 10-digit).
   - Create a `CallLog` row (status `initiated`), then
     `client.calls.create(to=requester_phone, from_=TWILIO_PHONE_NUMBER,
     url=f"{PUBLIC_BACKEND_URL}/twilio/voice/bridge/{call_id}", method="POST",
     status_callback=f"{PUBLIC_BACKEND_URL}/twilio/voice/status/{call_id}",
     status_callback_event=["completed"], timeout=25)`.
     Save `twilio_call_sid`.
   - Return only `{call_id, status: "calling"}`. Never return phone numbers.
   - Handle Twilio errors (unverified number on trial, geo permission, invalid number)
     with friendly 4xx/503 messages; never leak raw Twilio errors.
4. `POST /twilio/voice/bridge/{call_id}` (no JWT; Twilio calls this):
   - Validate the `X-Twilio-Signature` header with `twilio.request_validator.RequestValidator`
     using `TWILIO_AUTH_TOKEN` and the exact public URL (`PUBLIC_BACKEND_URL` + path).
     Reject with 403 if invalid.
   - Look up the call and its callee. Return TwiML: `<Say>` "Connecting you to your Thozilali
     {customer|provider}. Please hold." then
     `<Dial callerId="{TWILIO_PHONE_NUMBER}" timeout="25" action="{PUBLIC_BACKEND_URL}/twilio/voice/dial-status/{call_id}"><Number>{callee_e164}</Number></Dial>`.
   - Content type `application/xml`.
5. `POST /twilio/voice/dial-status/{call_id}` (signature validated): update the log with
   `DialCallStatus` (completed / no-answer / busy / failed / canceled) and `DialCallDuration`.
   Return an empty `<Response/>`.
6. `POST /twilio/voice/status/{call_id}` (signature validated): if the first leg never
   connected (no-answer, busy, failed, canceled) and the log is still `initiated`, mark it that status.
7. Do not log full phone numbers anywhere (mask all but the last 2 digits).

Test plan to give me: Twilio trial prerequisites (verified numbers, India geo permission),
a local tunnel option (ngrok/cloudflared) or testing on the deployed backend, and curl examples.

STOP. Wait for "continue".

---

## PHASE 4 — Call button in the mobile app

1. In `BookingDetailScreen`, for both customers and providers, show a **Call** button
   (outlined burgundy with a phone icon from the existing icon library) ONLY when the booking
   is in an active status. Use the other person's role in the label, for example
   "Call provider" / "Call customer".
2. On tap, show a confirm dialog: "We'll call your phone and connect you to {name}. Your number
   stays private." with Cancel / Call me. On confirm, call `POST /bookings/{id}/call`.
3. After success, show a state "Calling you now... answer your phone to connect." and disable
   the button for 30 seconds. Handle errors with the backend messages: 429
   ("Too many calls, try later"), 403/400 (not available), 503 (unavailable).
4. Do not display or store any phone number in the new UI.
5. Match existing styling and layout rules.

STOP. Wait for "continue".

---

## PHASE 5 — Admin call log + docs

1. Backend: `GET /admin/calls` (admin only, paginated, newest first) returning
   booking id, caller name, callee name, status, duration, created_at. No phone numbers.
2. Admin panel: new **Calls** page and sidebar entry, same table styling as Bookings.
   Columns: Time, Booking, Caller, Callee, Status, Duration. Add a status filter.
3. Update `backend/.env.example` and add a short "Email OTP and Calls setup" section to the
   README covering:
   - Gmail SMTP: enabling 2-Step Verification, creating an App Password, the SMTP_* env vars,
     the ~500/day limit, and the note that SMTP ports can be blocked on some free hosts
     (what to do if `test_smtp.py` times out).
   - Twilio number + India geo permission, trial-account limits.
   - Webhook URLs (`/twilio/voice/bridge/...`, `/dial-status/...`, `/status/...`).
4. Give me a final checklist to verify everything end to end.

END.
