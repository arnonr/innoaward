# Pre-Launch Polish & PM2 Deployment Readiness Design

**Date:** 2026-12-16
**Target Environment:** Production server running PM2 (`innoaward-backend`, `innoaward-frontend`) behind Nginx at `https://technopark.kmutnb.ac.th/innoawards`

## Intent & Why
Before opening public registration for KMUTNB Innovation Awards 2027 (2570), eliminate remaining pre-launch rough edges discovered during final audit:
1. Two 1 KB stub PDFs (`KMUTNB_Innovation_Awards_2026_Winners.pdf`, `KMUTNB_Innovation_Awards_2027_Announcement.pdf`) were still referenced by seeded DB records, fallback dossiers, and announcements. Since no real 2569 Winners PDF exists, the 2569 Winners announcement should render its 6-team roster without a broken/stub PDF button, while 2570 announcement PDFs should point to the real `KMUTNB_Innovation_Awards_2027_Guidelines.pdf`.
2. Outbound SMTP notifications send from `skillhub@technopark.kmutnb.ac.th`, whereas public contact replies go to `innoawards@technopark.kmutnb.ac.th`. Adding `Reply-To` and footer contact aligns replies with the project inbox.
3. Because the production server already runs PM2 with an existing PostgreSQL database (`innoaward-backend`, `innoaward-frontend`), wiping and re-seeding would risk destroying real data. An idempotent `--dry-run`/`--apply` preparation script plus exact PM2 deploy steps makes production rollout safe and repeatable.

## Approaches Considered
- **Option A (Rejected):** Edit only `prisma/seed.ts` and wipe/re-seed production DB. Unsafe for an already-running PM2 environment with existing data.
- **Option B (Chosen):** Fix frontend fallback/normalization + `seed.ts` + remove stub PDFs, configure `EMAIL_REPLY_TO`, and add an idempotent `server/scripts/prepare-prod-launch.ts` (`--dry-run` default, `--apply` to fix legacy stub URLs safely) alongside a PM2 deployment playbook in `docs/GO_LIVE_CHECKLIST.md`.

## Decisions & Deliverables
1. **Stub PDF Removal & Normalization:** Delete both 1 KB stub PDFs; map `Announcement.pdf` -> `Guidelines.pdf` and `2026_Winners.pdf` -> `''` across `client/src/App.jsx`, `client/src/components/submissionDossierUtils.js`, and `server/prisma/seed.ts`.
2. **Mailer `Reply-To`:** Add `EMAIL_REPLY_TO` (default `innoawards@technopark.kmutnb.ac.th`) to `server/src/lib/mailer.ts`, `server/.env.example`, email footer, and `auth.test.ts`.
3. **PM2 Production Readiness:** Add `server/scripts/prepare-prod-launch.ts` (`launch:check` / `launch:apply` in `server/package.json`) and expand `docs/GO_LIVE_CHECKLIST.md` with step-by-step PM2 update commands.
