# KMUTNB Innovation Awards 2027 — Production Go-Live Checklist

## 1. Environment Variables (`server/.env` on Production)
Set real production values (**never commit `server/.env`**):
- `NODE_ENV=production`
- `PORT=3001`
- `DATABASE_URL="postgresql://<user>:<strong-password>@<host>:5432/<db>?schema=public"`
- `JWT_SECRET="<48+ byte CSPRNG base64url secret>"`
- `JWT_EXPIRES_IN="8h"`
- `PII_ENCRYPTION_KEY="<64-char hex 32-byte CSPRNG key>"`
- `CORS_ORIGINS="https://technopark.kmutnb.ac.th"`
- `APP_PUBLIC_URL="https://technopark.kmutnb.ac.th/innoawards"`
- `EMAIL_HOST="smtp.gmail.com"`
- `EMAIL_PORT="465"`
- `EMAIL_FROM_NAME="KMUTNB Innovation Awards 2027"`
- `EMAIL_REPLY_TO="innoawards@technopark.kmutnb.ac.th"`
- `EMAIL_USERNAME="skillhub@technopark.kmutnb.ac.th"`
- `EMAIL_PASSWORD="<generate-a-fresh-google-workspace-app-password-for-prod>"`

> [!IMPORTANT]
> Recommend generating a fresh Google Workspace App Password on the production host and revoking any development/shared App Password before public launch.

## 2. Client Build & Production Paths
- Verify `client/.env.production` sets:
  - `VITE_BASE_PATH=/innoawards/`
  - `VITE_API_BASE=/innoawards/api`
- `client/vite.config.js` automatically strips `http://localhost:3001` from `<meta http-equiv="Content-Security-Policy">` during `npm run build` (verify `dist/index.html` contains no `localhost:3001` while `client/index.html` retains it for local dev).
- Build frontend bundle: `cd client && npm ci && npm run build`.

## 3. Reverse Proxy (Nginx) Checklist
- Proxy `/innoawards/api/` -> `http://127.0.0.1:3001/api/` and `/innoawards/` -> built `client/dist/`.
- Set:
  - `client_max_body_size 350M;` (matches video upload cap)
  - `proxy_set_header Host $host;`
  - `proxy_set_header X-Real-IP $remote_addr;`
  - `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`
  - `proxy_set_header X-Forwarded-Proto $scheme;` (required for `Secure` cookies & CSRF origin matching!)
  - `proxy_read_timeout 120s;`

## 4. PM2 Production Update Playbook (`innoaward-backend` / `innoaward-frontend`)
Run on the production server from the repository root:
```bash
git pull origin main

# 1) Backend dependencies, schema sync, and idempotent DB stub-link cleanup
cd server
bun install --frozen-lockfile
# One-time upgrade for round-scoped judge assignments (existing rows become ROUND_1).
# Run before `db push`, which otherwise stops and asks for --accept-data-loss.
bunx prisma db execute --file prisma/migrations/20261221160000_round_scoped_judge_assignments/migration.sql --schema prisma/schema.prisma
bunx prisma db push
bunx prisma generate
bun run launch:check          # review stub PDF count, 2570 submissions, and test accounts
bun run launch:apply          # safely replaces stale 1 KB PDF URLs in Announcement & Submission rows

# 2) Build production frontend bundle
cd ../client
npm ci
npm run build

# 3) Reload PM2 processes with updated environment variables
pm2 restart innoaward-backend innoaward-frontend --update-env
pm2 logs innoaward-backend --lines 50 --nostream
```

## 5. Database Hygiene Before Public Announcement
- Run `bun run launch:check` on production and verify **0 test/seeded 2570 submissions** or synthetic `qa-*` / `test-*` accounts remain, while preserving:
  - Historical `2569` Hall of Fame (`KMUTNB-2569-0001..0006`)
  - `2570` `CompetitionYear` (`status: OPEN_FOR_SUBMISSION`, `submissionEnd: 2027-02-28T16:59:59.000Z`, `royalTrophyPublished: false`)
  - `2570` `CompetitionYearCategory` (5 active categories + EAS criteria trees) & `CompetitionYearLevel` (3 levels)
- Rotate/remove development `admin@kmutnb.ac.th`, `judge@kmutnb.ac.th`, and `contestant@kmutnb.ac.th` passwords immediately after initial production login.

## 6. Post-Deploy Smoke Checks
1. Register a real test contestant -> verify immediate 3-step form access & draft save.
2. Upload sample PDF + image -> verify `/api/uploads/...` preview loads cleanly.
3. Submit final (`SUBMITTED`) -> verify Pre-Submit Review confirmation -> verify confirmation email arrives with `KMUTNB-2570-XXXX` and `Reply-To: innoawards@technopark.kmutnb.ac.th` -> verify `"พิมพ์ / บันทึกใบยืนยันการสมัคร"` works -> verify editing while `SUBMITTED` succeeds (`200`), then lock test (`UNDER_REVIEW` -> `403`), and clean up the test submission.
4. Test `"ลืมรหัสผ่าน?"` -> click `#/reset-password?token=...` link from inbox -> log in with new password.
