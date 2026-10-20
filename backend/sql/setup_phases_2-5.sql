-- =============================================================================
-- Thozilali: Phases 2-5 Database Setup
-- Run this in your Supabase SQL Editor.
-- =============================================================================

-- 1. Create call_logs table for Twilio masked call bridge
CREATE TABLE IF NOT EXISTS call_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    caller_user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    receiver_user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    twilio_call_sid VARCHAR(64) NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'initiated',
    duration_seconds INTEGER NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at TIMESTAMPTZ NULL
);

-- 2. Update Admin Email for OTP Delivery
-- Replace 'PUT_ADMIN_EMAIL_HERE' with your real administrator email address.
-- Until updated, admin logins with phone 7777777777 will fall back to on-screen Dev OTP.
UPDATE users SET email = 'thozilali.app@gmail.com' WHERE phone_number = '7777777777';

-- 3. Indexes for Call Log query performance, filters, and admin dashboard
CREATE INDEX IF NOT EXISTS idx_call_logs_booking_id ON call_logs (booking_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_caller ON call_logs (caller_user_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_receiver ON call_logs (receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_created_at ON call_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_logs_status ON call_logs (status);
CREATE INDEX IF NOT EXISTS idx_call_logs_twilio_sid ON call_logs (twilio_call_sid);
