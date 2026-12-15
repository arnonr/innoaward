# Pre-Launch Registration, Editable Submission, SMTP Notification & Password Recovery Design

- **Date:** 2026-12-15
- **Scope:** KMUTNB Innovation Awards 2027 (`innoaward`) — Pre-production hardening for contestant onboarding, 3-step submission editing lifecycle, email notifications, and password recovery.

## 1. Intent & Goals
Ensure contestants can register, save/edit their 2570 submissions smoothly up until administrative screening begins, verify their details before final submission, retain printable/emailed proof of submission (`KMUTNB-2570-XXXX`), and recover forgotten passwords cleanly via email or Admin assistance before deploying to production.

### Non-Goals
- No OTP/email-verification gate blocking initial signup (reduces applicant drop-off near deadline).
- No Redis/BullMQ queue infrastructure added (hundreds–low thousands of submissions are cleanly handled via async non-blocking SMTP calls with explicit socket timeouts and test outbox mocking).

## 2. Key Architecture Choices & Trade-offs
1. **Editable `SUBMITTED` Until `UNDER_REVIEW`:**
   - **Rule:** Authenticated owners may update their own submission via `POST /api/submissions` (with `id`) while `status` is `DRAFT` or `SUBMITTED`, provided the competition year is `OPEN_FOR_SUBMISSION` and before `submissionEnd`.
   - **Locking:** Once Admin advances status to `UNDER_REVIEW` (or `PASSED_FIRST_ROUND`, `FINALIST`, `AWARDED`, `REJECTED`), full-form edits return `403`, and UI hides `"แก้ไขข้อมูลใบสมัคร"`. Non-admin cannot downgrade an already-`SUBMITTED` record back to `DRAFT` (`400`).
2. **SMTP Mailer (`nodemailer`, SSL Port 465):**
   - Uses Google Workspace SMTP (`smtp.gmail.com:465`) configured strictly via environment variables (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_FROM_NAME`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `APP_PUBLIC_URL`).
   - All user-supplied fields interpolated into HTML are escaped via `escapeHtml`.
   - Email dispatches are non-blocking (`try/catch` + timeouts); SMTP failure logs safely (without secrets) and never aborts HTTP requests.
   - Under `NODE_ENV=test` (unless `SMTP_ALLOW_LIVE_TEST=true`), emails write to an inspectable in-memory `testEmailOutbox`.
3. **Database-Backed Single-Use Reset Tokens (`PasswordResetToken`):**
   - Generates a 32-byte CSPRNG hex token, stores only its SHA-256 hash (`tokenHash @unique`), expires after 30 minutes (`expiresAt`), invalidates prior unused tokens per user, and marks `usedAt` transactionally on password reset.
   - `POST /api/auth/forgot-password` enforces IP+email sliding-window rate limiting (`authForgotPasswordLimiter`: 5 / 15 min) and always returns a generic `200` message to prevent email enumeration.
4. **3 Email Triggers + Admin Recovery + Printable Receipt:**
   - **Trigger 1:** `POST /api/auth/forgot-password` -> link `#/reset-password?token=...`.
   - **Trigger 2:** `POST /api/submissions` when resulting status is `SUBMITTED` -> sends tracking code & status link to account email (and CCs valid distinct `primaryCoordEmail`).
   - **Trigger 3:** `PATCH /api/submissions/:id/status` transitioning into `DRAFT` -> notifies account owner (+ CC coordinator) with Admin `feedback` so applicant can revise before deadline.
   - **Fallbacks:** Admin `POST /api/auth/admin/reset-password` (for `CONTESTANT`/`JUDGE` only, returns one-time temporary password) + client-side printable A4 HTML receipt (`submissionReceiptUtils.js`).
   - **Placeholder Docs Fix:** Replace 1 KB placeholder `KMUTNB_Innovation_Awards_2027_Announcement.pdf` references in `client/src/App.jsx` with `/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf`.

## 3. Left to Implementation / Verification
- Apply Prisma schema change (`PasswordResetToken`), install `nodemailer`, implement endpoints & UI flows, update/expand `server/tests/` and `client/src/components/*.test.mjs`, verify live SMTP delivery, and spot-check Desktop/Mobile flows via headless Chromium.
