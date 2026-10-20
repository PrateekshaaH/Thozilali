-- =============================================================================
-- Fix mixed phone_number formats: strip '+91' to bare 10-digit canonical form.
-- Run this in the Supabase SQL Editor. Do NOT run automatically from the app.
-- =============================================================================
-- Manual step required after the SELECT:
-- Review any conflicting rows and decide what to do with them yourself
-- (e.g. keep the older account, deactivate a duplicate, or merge profiles).
-- Never delete or merge users automatically from this script.
-- =============================================================================

-- (a) Conflicts: users whose phone starts with '+91' AND whose bare 10-digit
-- form already exists on another user. Decide what to do with these rows.
SELECT
    u_plus.user_id        AS plus91_user_id,
    u_plus.phone_number   AS plus91_phone,
    u_plus.full_name      AS plus91_name,
    u_plus.email          AS plus91_email,
    u_plus.created_at     AS plus91_created_at,
    u_bare.user_id        AS bare_user_id,
    u_bare.phone_number   AS bare_phone,
    u_bare.full_name      AS bare_name,
    u_bare.email          AS bare_email,
    u_bare.created_at     AS bare_created_at
FROM users u_plus
JOIN users u_bare
  ON u_bare.phone_number = SUBSTRING(u_plus.phone_number FROM 4)  -- strip '+91'
WHERE u_plus.phone_number LIKE '+91%'
  AND LENGTH(u_plus.phone_number) = 13  -- '+91' + 10 digits
  AND u_plus.user_id <> u_bare.user_id;

-- (b) Strip '+91' ONLY for rows that have no conflicting bare-number twin.
UPDATE users
SET phone_number = SUBSTRING(phone_number FROM 4)
WHERE phone_number LIKE '+91%'
  AND LENGTH(phone_number) = 13
  AND NOT EXISTS (
      SELECT 1
      FROM users u2
      WHERE u2.phone_number = SUBSTRING(users.phone_number FROM 4)
        AND u2.user_id <> users.user_id
  );

-- (c) Decide what to do with any conflicting rows returned by the SELECT above.
-- Do NOT delete or merge anything automatically.
