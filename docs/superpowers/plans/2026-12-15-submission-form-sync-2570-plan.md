# 2570 Submission Form Sync & Admin Screening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sync the 2570 web submission form, Prisma schema, submission API, tracking modal, and Admin/Judge screening queue with `แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx` (Approach B: Structured Screening Sync), including Admin category reassignment with EAS evaluation safety guards.

**Architecture:** Additive-only Prisma fields on `Submission` and `TeamMember` feed shared validation/normalization/PDPA-masking helpers in `dossier-utils.ts` and `submissionDossierUtils.js`. The existing 3-step form in `App.jsx` adds 5 click-to-select screening groups in Step 1, moves advisor contact (4 fields) and adds member status + 5-member cap + 2-member soft warning in Step 2 while hiding `idCard` inputs, expands declarations to 3 items in Step 3, and surfaces screening badges plus Admin-only category reassignment (`PATCH /api/submissions/:id/category`) on the Judging/Screening queue cards.

**Tech Stack:** PostgreSQL + Prisma 6.4, Bun + Elysia (TypeScript), React 19 + Vite 8 + Node built-in `node:test` (client) & `bun test` (server).

**Spec:** [2026-12-15-submission-form-sync-2570-design.md](../specs/2026-12-15-submission-form-sync-2570-design.md)

## Global Constraints

- All new Prisma columns on `Submission` and `TeamMember` must be nullable or have safe defaults (`@default("")`, `Json?`, `Boolean @default(false)`, `DateTime?`) — additive-only, zero data loss for 2569 archive records.
- Keep `TeamMember.idCard`, `Submission.primaryCoordIdCard`, `Submission.secondaryCoordIdCard`, and `maskIdCard` intact in DB/API for 2569 archive compatibility; hide `idCard` inputs in the 2570 registration form and omit empty `idCard` rows from display.
- Keep `POST /api/submissions` backward-compatible for legacy API callers/tests that omit optional new fields; enforce strict validation when new fields are provided and enforce all 2570 fields on frontend `validateSubmissionStep` for final submissions (`!isDraft`).
- Shared enum constants (exact string values on both server and client):
  - `memberStatus`: `'FACULTY' | 'STUDENT' | 'GENERAL'`
  - `developmentStatus`: `'NEW' | 'EXTENDED'`
  - `priorAwardStatus`: `'NONE' | 'AWARDED'`
  - `prototypeStage`: `'LAB_SIMULATED' | 'FIELD_TESTED' | 'READY_COMMERCIAL'`
  - `targetUsers`: deduplicated array subset of `'GOVERNMENT' | 'PRIVATE_INDUSTRY' | 'COMMUNITY_SOCIAL' | 'EDUCATION_OTHER'`
  - `ipStatus`: `'NONE' | 'PENDING' | 'REGISTERED'`
  - `ipType`: `'PATENT' | 'PETTY_PATENT' | 'DESIGN_PATENT' | 'COPYRIGHT_OTHER'`
  - `MAX_TEAM_MEMBERS = 5` (allow 1–5; soft non-blocking warning at 2; hard reject `> 5` with `400`).
- PDPA masking: unauthenticated requests (`isOwnerOrAdmin === false`) must mask `advisorPhone` via `maskPhone` and `advisorEmail` via `maskEmail` on both top-level fields and the `advisor` object.
- Admin category reassignment (`PATCH /api/submissions/:id/category`): ADMIN-only (`401`/`403`), target category must be active in `submission.competitionYearId` (`400`), return `409 Conflict` with `{ requiresConfirmation: true, evaluationsCount }` when `SubmissionEvaluation` rows exist and `forceClearEvaluations !== true`, and atomically delete evaluations + update `categoryId`/`competitionYearCategoryId` via `prisma.$transaction` when confirmed.
- Do NOT add long narrative fields (`.docx` 2.5–2.12), auto-PDF generation, or a new analytics dashboard page.

## Review Focus

1. **Stale conditional detail leakage when switching options:** Switching `developmentStatus` from `EXTENDED` → `NEW`, `priorAwardStatus` from `AWARDED` → `NONE`, `ipStatus` from `PENDING`/`REGISTERED` → `NONE`, or unchecking `EDUCATION_OTHER` in `targetUsers` must clear dependent detail fields (`developmentNote`, `priorAwardDetail`, `ipType`, `ipApplicationNo`, `ipFilingDate`, `targetUsersOther`) in both `buildSubmissionApiPayload` and backend persistence — pinned in Tasks 1, 2, 3.
2. **Unauthenticated PDPA leakage of advisor contact info:** Public tracking lookups (`GET /api/submissions/status/:trackingCode`, `GET /api/submissions/:id`) must mask `advisorPhone` and `advisorEmail` (both top-level and inside `advisor`) while owner/ADMIN/JUDGE see full values — pinned in Tasks 1, 2.
3. **2569 legacy record hydration & editing compatibility:** Records from 2569 with populated `idCard`, legacy member `role: 'ที่ปรึกษา'`, and blank 2570 screening fields must hydrate cleanly without throwing, preserve legacy `idCard` passthrough and `'ที่ปรึกษา'` role, and render in the Status Modal without broken/empty badges — pinned in Task 3.
4. **Stale `localStorage` draft shape merging:** Restoring an older `kmutnb_draft_submission` object lacking `targetUsers` (not an array), `members[].memberStatus`, or new boolean flags must safely normalize defaults without runtime `TypeError` — pinned in Task 3.
5. **Admin category reassignment safety edges:** Reassigning to the same category must be a `200` no-op preserving existing evaluations; reassigning to an inactive category must fail `400`; reassigning to another active category with existing evaluations must return `409` until `forceClearEvaluations: true`, then atomically clear evaluations and update both `categoryId` and `competitionYearCategoryId` — pinned in Task 2.

---

### Task 1: Prisma Schema Extension & Backend Screening/PDPA Helpers

**Files:**
- Modify: `server/prisma/schema.prisma` (`Submission` ~L205-276, `TeamMember` ~L278-289)
- Modify: `server/src/modules/submissions/dossier-utils.ts`
- Create: `server/tests/dossier-utils.test.ts`

**Interfaces:**
- Consumes: existing `maskPhone`, `maskEmail`, `maskIdCard`, `formatDossierResponse`, `normalizeMembersInput` in `server/src/modules/submissions/dossier-utils.ts`.
- Produces:
  - Prisma columns:
    - `TeamMember.memberStatus String? @default("")`
    - `Submission.advisorAffiliation String? @default("")`, `advisorPhone String? @default("")`, `advisorEmail String? @default("")`
    - `Submission.developmentStatus String? @default("")`, `developmentNote String? @db.Text @default("")`, `priorAwardStatus String? @default("")`, `priorAwardDetail String? @db.Text @default("")`
    - `Submission.prototypeStage String? @default("")`, `targetUsers Json?`, `targetUsersOther String? @default("")`
    - `Submission.ipStatus String? @default("")`, `ipType String? @default("")`, `ipApplicationNo String? @default("")`, `ipFilingDate String? @default("")`
    - `Submission.hasPrototypeConfirmed Boolean @default(false)`, `ipOriginalityConfirmed Boolean @default(false)`, `publicationConsentConfirmed Boolean @default(false)`, `declarationsConfirmedAt DateTime?`
  - `MAX_TEAM_MEMBERS = 5`
  - `normalizeMemberStatus(raw: unknown): { valid: boolean; value: string; error?: string }`
  - `NormalizedMember` with `memberStatus: string`
  - `validateAndNormalizeScreeningInput(payload: Record<string, unknown>, isDraft: boolean): { valid: boolean; error?: string; data: NormalizedScreeningFields }`
  - Updated `formatDossierResponse(found: any, isOwnerOrAdmin: boolean)` returning `memberDetails[].memberStatus`, `advisor: { name, affiliation, phone, email }`, top-level `advisorAffiliation`/`advisorPhone`/`advisorEmail` (PDPA-masked when `!isOwnerOrAdmin`), flat + `screening` object fields, `declarations` + top-level boolean flags, and `teamSizeWarning: memberDetails.length === 2`.

- [ ] **Step 1: Extend `server/prisma/schema.prisma` and sync database**

Add the additive columns listed in Interfaces to `Submission` and `TeamMember`, then push and regenerate Prisma client:
```bash
cd /Users/macbook-arnon/Projects/innoaward/server && bunx prisma db push && bunx prisma generate
```
Expected: `Your database is now in sync with your Prisma schema.` and generated Prisma Client exits `0`.

- [ ] **Step 2: Write the failing unit tests in `server/tests/dossier-utils.test.ts`**

Create `server/tests/dossier-utils.test.ts` testing:
1. `normalizeMemberStatus` accepts `'FACULTY' | 'STUDENT' | 'GENERAL'` and Thai labels (`'อาจารย์'`, `'นักเรียน/นักศึกษา'`, `'บุคคลทั่วไป'`), allows `''`, and rejects invalid values (`'ALIEN'`).
2. `validateAndNormalizeScreeningInput`:
   - Rejects invalid enum values (`developmentStatus: 'UNKNOWN'`, `prototypeStage: 'BAD'`, `ipStatus: 'BAD'`, `targetUsers: ['BAD']`, `ipType: 'BAD'`).
   - Enforces conditional required details on `isDraft = false`: `EXTENDED` without `developmentNote`, `AWARDED` without `priorAwardDetail`, `PENDING`/`REGISTERED` without `ipType`.
   - Clears stale dependent fields on normalization: `NEW` clears `developmentNote`, `NONE` clears `priorAwardDetail`, `ipStatus === 'NONE'` clears `ipType`/`ipApplicationNo`/`ipFilingDate`, `targetUsers` without `'EDUCATION_OTHER'` clears `targetUsersOther` and deduplicates array items.
3. `formatDossierResponse`:
   - Masks `advisorPhone` (`maskPhone`) and `advisorEmail` (`maskEmail`) on both top-level and `advisor` object when `isOwnerOrAdmin === false`, and returns full values when `true`.
   - Sets `teamSizeWarning === true` iff `members.length === 2` (`false` for 1, 3, 4, 5).
   - Preserves `memberDetails[].memberStatus`, `screening.*`, and `declarations.*`.

- [ ] **Step 3: Run unit test to verify it fails**

Run: `cd /Users/macbook-arnon/Projects/innoaward/server && bun test tests/dossier-utils.test.ts`
Expected: FAIL (`normalizeMemberStatus` / `validateAndNormalizeScreeningInput` not exported).

- [ ] **Step 4: Implement helpers & `formatDossierResponse` updates in `server/src/modules/submissions/dossier-utils.ts`**

Implement `MAX_TEAM_MEMBERS`, enum sets + Thai-label normalization maps, `normalizeMemberStatus`, `validateAndNormalizeScreeningInput`, updated `normalizeMembersInput` (retaining `memberStatus`), and updated `formatDossierResponse` (including `advisor` PDPA masking, `screening`, `declarations`, and `teamSizeWarning`).

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `cd /Users/macbook-arnon/Projects/innoaward/server && bun test tests/dossier-utils.test.ts`
Expected: PASS (all tests in `dossier-utils.test.ts`).

- [ ] **Step 6: Commit**

```bash
git add server/prisma/schema.prisma server/src/modules/submissions/dossier-utils.ts server/tests/dossier-utils.test.ts
git commit -m "feat(server): extend Prisma schema and dossier screening/PDPA helpers"
```

---

### Task 2: Submission API Validation & Admin Category Reassignment Endpoint

**Files:**
- Modify: `server/src/modules/submissions/submissions.schema.ts`
- Modify: `server/src/modules/submissions/submissions.controller.ts`
- Test: `server/tests/submissions.test.ts`

**Interfaces:**
- Consumes: `MAX_TEAM_MEMBERS`, `normalizeMemberStatus`, `validateAndNormalizeScreeningInput`, `normalizeMembersInput`, `formatDossierResponse` from Task 1.
- Produces:
  - Extended `POST /api/submissions` accepting & persisting all 2570 screening, advisor, `memberStatus`, and 3-declaration fields (`declarationsConfirmedAt`), hard-rejecting `members.length > 5` (`400`), validating enums and conditional details (`400`), enforcing all 4 advisor fields on `!isDraft && educationLevel === 'below_higher'` when any advisor contact key (`advisorAffiliation`/`advisorPhone`/`advisorEmail`) is present (`400`), and rejecting `=== false` on `hasPrototypeConfirmed` (when `requiresPrototype`), `ipOriginalityConfirmed`, or `publicationConsentConfirmed` when `!isDraft` (`400`).
  - New `PATCH /api/submissions/:id/category` (`reassignCategorySchema: { category: string, forceClearEvaluations?: boolean }`):
    - `401` unauthenticated, `403` non-`ADMIN`, `404` missing submission, `400` unknown or inactive target category for `submission.competitionYearId`.
    - `200` no-op (`{ success: true, unchanged: true, clearedEvaluationsCount: 0, data }`) if target equals current `categoryId`.
    - `409` (`{ success: false, requiresConfirmation: true, evaluationsCount, message }`) if `SubmissionEvaluation` count > 0 and `forceClearEvaluations !== true`.
    - `200` (`{ success: true, clearedEvaluationsCount, message, data }`) after `prisma.$transaction` deletes evaluations (if any) and updates `categoryId` + `competitionYearCategoryId`.

- [ ] **Step 1: Write failing integration tests in `server/tests/submissions.test.ts`**

Add tests (using fresh isolated contestant/admin/judge test users cleaned up in `afterAll`) covering:
1. Full 2570 submission create + update + `GET /api/submissions/my` + `GET /api/submissions/status/:trackingCode`:
   - Persists `memberStatus`, 4 advisor fields, all 5 screening sections, 3 declarations, and `declarationsConfirmedAt`.
   - Public `GET /status/:code` masks `advisorPhone` and `advisorEmail` while owner/ADMIN sees unmasked values.
   - 2-member team succeeds with `teamSizeWarning: true`; updating `EXTENDED` → `NEW` / `PENDING` → `NONE` clears stale detail fields in DB.
2. Validation rejections (`400`):
   - `members` with 6 items rejected.
   - `developmentStatus: 'EXTENDED'` without `developmentNote` on `!isDraft`; `priorAwardStatus: 'AWARDED'` without `priorAwardDetail`; `ipStatus: 'PENDING'` without `ipType`.
   - `below_higher` with `advisorName` present + `advisorAffiliation` provided as empty string / missing `advisorPhone` on `!isDraft` rejected (while existing legacy test with only `advisorName` still passes).
   - `ipOriginalityConfirmed: false` or `publicationConsentConfirmed: false` on `!isDraft` rejected.
3. `PATCH /api/submissions/:id/category`:
   - `401` unauthenticated, `403` contestant/judge.
   - `400` when target category is inactive or non-existent.
   - `200` no-op when target category matches current category (existing `SubmissionEvaluation` preserved).
   - `409` with `requiresConfirmation: true` and `evaluationsCount: 1` when `SubmissionEvaluation` exists and `forceClearEvaluations` is omitted.
   - `200` with `forceClearEvaluations: true`: clears evaluations (`clearedEvaluationsCount: 1`), updates `categoryId` & `competitionYearCategoryId`, verified via DB query.

- [ ] **Step 2: Run submissions tests to verify the new tests fail**

Run: `cd /Users/macbook-arnon/Projects/innoaward/server && bun test tests/submissions.test.ts`
Expected: FAIL on new assertions / 404 on `/category`.

- [ ] **Step 3: Update `submissions.schema.ts` and `submissions.controller.ts`**

1. In `server/src/modules/submissions/submissions.schema.ts`, extend `memberObjectSchema` and `submissionPayloadSchema`, and export `reassignCategorySchema`.
2. In `server/src/modules/submissions/submissions.controller.ts`:
   - Enforce `normalizedMembers.length > MAX_TEAM_MEMBERS` (`400`), validate each member's `memberStatus`, persist `memberStatus` on both create and update `TeamMember` writes.
   - Run `validateAndNormalizeScreeningInput(payload, isDraft)` (`400` on invalid).
   - Extend `below_higher` advisor check: if any of `advisorAffiliation !== undefined || advisorPhone !== undefined || advisorEmail !== undefined`, require all 4 advisor fields non-empty on `!isDraft`.
   - Enforce `ipOriginalityConfirmed === false` and `publicationConsentConfirmed === false` on `!isDraft` (`400`), persist the 3 booleans and `declarationsConfirmedAt` (`isDraft ? null : new Date()`).
   - Implement `PATCH /:id/category` with `reassignCategorySchema`, active year-category check, `409` guard, and `prisma.$transaction`.

- [ ] **Step 4: Run entire server test suite**

Run: `cd /Users/macbook-arnon/Projects/innoaward/server && bun test`
Expected: PASS across ALL server test files (0 failures).

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/submissions/submissions.schema.ts server/src/modules/submissions/submissions.controller.ts server/tests/submissions.test.ts
git commit -m "feat(server): add 2570 submission validation and admin category reassignment"
```

---

### Task 3: Client Submission Metadata, Validation, Hydration & Screening Summary Utils

**Files:**
- Modify: `client/src/components/submissionDossierUtils.js`
- Test: `client/src/components/submissionDossierUtils.test.mjs`

**Interfaces:**
- Consumes: API payload and `formatDossierResponse` contract from Tasks 1–2.
- Produces in `client/src/components/submissionDossierUtils.js`:
  - Constants & label maps: `MAX_TEAM_MEMBERS = 5`, `MEMBER_STATUS_OPTIONS`, `MEMBER_STATUS_LABELS_TH`, `DEVELOPMENT_STATUS_OPTIONS`, `PRIOR_AWARD_OPTIONS`, `PROTOTYPE_STAGE_OPTIONS`, `TARGET_USER_OPTIONS`, `IP_STATUS_OPTIONS`, `IP_TYPE_OPTIONS`.
  - `normalizeDraftSubmission(raw)`: merges partial/legacy `localStorage` draft safely onto `createInitialSubmissionForm()` (ensures `Array.isArray(targetUsers)`, valid `members[]` objects with `memberStatus`, and boolean declarations).
  - `getScreeningSummaryBadges(record)`: returns structured summary descriptors `{ label, tone, detail? }[]` for Admin/Judge cards & Status Modal (empty-safe for 2569 records, highlights `AWARDED` and `teamSizeWarning` for 2 members).
  - Updated `createInitialSubmissionForm()`, `validateSubmissionStep(form, step, isDraft, options)`, `buildSubmissionApiPayload(form, isDraft, userId)`, `hydrateSubmissionFormFromServer(record)`, `normalizeStatusDossier(raw)`.

- [ ] **Step 1: Update existing fixtures & write failing unit tests in `submissionDossierUtils.test.mjs`**

1. Update existing full-submit fixtures in `client/src/components/submissionDossierUtils.test.mjs` (lines ~36–55, ~382–466, ~558–600) to include valid 2570 screening fields (`developmentStatus`, `priorAwardStatus`, `prototypeStage`, `targetUsers`, `ipStatus`), `memberStatus`, and the 3 declarations (`hasPrototypeConfirmed`, `ipOriginalityConfirmed`, `publicationConsentConfirmed`) so existing assertions reflect the 2570 rules accurately.
2. Add tests covering:
   - Step 1 screening validation (missing each of the 5 groups, `EXTENDED` without `developmentNote`, `AWARDED` without `priorAwardDetail`, `PENDING`/`REGISTERED` without `ipType`).
   - Step 2 validation (rejects > 5 members, allows 2 members, requires `memberStatus` on every named member, requires all 4 advisor fields when `educationLevel === 'below_higher'` and keeps them optional for `higher_education`/`general_public`).
   - Step 3 validation (requires all 3 declarations for `!isDraft`; allows unchecked for `isDraft = true`).
   - Stale conditional detail clearing in `buildSubmissionApiPayload` (`NEW` clears `developmentNote`, `NONE` clears `priorAwardDetail`, `ipStatus: 'NONE'` clears `ipType`/`ipApplicationNo`/`ipFilingDate`, removing `'EDUCATION_OTHER'` clears `targetUsersOther`).
   - Legacy 2569 hydration (`idCard` passthrough, legacy `'ที่ปรึกษา'` member role, blank screening fields, `getScreeningSummaryBadges` returning safe non-crashing badges without empty noise).
   - `normalizeDraftSubmission` safely merging a stale 2569-shape `localStorage` object (`targetUsers: null`, string/object `members` missing `memberStatus`).
   - `getScreeningSummaryBadges` highlighting `AWARDED` (`priorAwardDetail`) and `teamSizeWarning` (2 members).

- [ ] **Step 2: Run client tests to verify failures**

Run: `node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.test.mjs`
Expected: FAIL (`normalizeDraftSubmission` / `getScreeningSummaryBadges` / new validation errors missing).

- [ ] **Step 3: Implement all constants, helpers, validation, payload builder & hydration in `submissionDossierUtils.js`**

Implement all exported constants, `normalizeDraftSubmission`, `getScreeningSummaryBadges`, and updates to `createInitialSubmissionForm`, `validateSubmissionStep`, `buildSubmissionApiPayload`, `hydrateSubmissionFormFromServer`, and `normalizeStatusDossier` (matching exact server enum codes and PDPA/legacy passthrough rules).

- [ ] **Step 4: Run all client unit tests**

Run: `node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/*.test.mjs`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add client/src/components/submissionDossierUtils.js client/src/components/submissionDossierUtils.test.mjs
git commit -m "feat(client): add 2570 screening metadata, validation, and hydration utils"
```

---

### Task 4: Frontend 3-Step Submission Form & Status Tracking Modal UI

**Files:**
- Modify: `client/src/App.jsx` (`localStorage` draft restore ~L1563-1575, Step 1 ~L5168-5351, Step 2 ~L5354-5693, Step 3 ~L5696-5867, Status Modal ~L5970-6048)
- Modify: `client/src/App.css` (screening radio/checkbox option cards, 3-item declaration cards, 2-member soft warning banner, status screening pills)
- Modify: `client/src/index.css` (update `.member-column-headers` & `.member-input-row` grid columns ~L3456-3469 for 4 columns: `ลำดับ / ชื่อ-สกุล / บทบาท / สถานภาพ` + remove button)
- Test: `client/src/components/submissionDossierUtils.test.mjs`

**Interfaces:**
- Consumes: `normalizeDraftSubmission`, `MAX_TEAM_MEMBERS`, `MEMBER_STATUS_OPTIONS`, `DEVELOPMENT_STATUS_OPTIONS`, `PRIOR_AWARD_OPTIONS`, `PROTOTYPE_STAGE_OPTIONS`, `TARGET_USER_OPTIONS`, `IP_STATUS_OPTIONS`, `IP_TYPE_OPTIONS`, `getScreeningSummaryBadges`, `validateSubmissionStep`, `buildSubmissionApiPayload`, `hydrateSubmissionFormFromServer` from Task 3.
- Produces: Complete 3-step 2570 submission UX & updated Status Tracking Modal in `client/src/App.jsx`.

- [ ] **Step 1: Write failing source-wiring regression test in `submissionDossierUtils.test.mjs`**

Add a test reading `client/src/App.jsx` asserting:
- Imports & calls `normalizeDraftSubmission` on `localStorage.getItem('kmutnb_draft_submission')`
- Step 1 includes `สรุปผลงานโดยย่อ (3–5 บรรทัด)` and controls for `developmentStatus`, `priorAwardStatus`, `prototypeStage`, `targetUsers`, `ipStatus`
- Step 2 includes `advisorAffiliation`, `advisorPhone`, `advisorEmail`, `memberStatus`, `MAX_TEAM_MEMBERS`, and does NOT render `primary-coord-id`, `secondary-coord-id`, or member `เลขบัตรประชาชน` inputs
- Step 3 includes `ipOriginalityConfirmed` and `publicationConsentConfirmed` alongside `hasPrototypeConfirmed`.

- [ ] **Step 2: Run client tests to verify new regression test fails**

Run: `node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.test.mjs`
Expected: FAIL on the new `App.jsx` wiring assertions.

- [ ] **Step 3: Implement 3-Step Form, Draft Normalization, Status Modal & CSS**

1. In `client/src/App.jsx`:
   - Import new constants/helpers from `./components/submissionDossierUtils`.
   - Use `normalizeDraftSubmission(parsed)` when restoring `kmutnb_draft_submission` (~L1568).
   - **Step 1:** Move Advisor input out; rename `abstractTh` label to `สรุปผลงานโดยย่อ (3–5 บรรทัด) *` with `.docx` 2.4 guidance; add boxed `"ข้อมูลคัดกรองผลงาน (ตรงตามแบบฟอร์ม .docx ส่วนที่ 2)"` with the 5 click-to-select groups and conditional detail inputs (`developmentNote`, `priorAwardDetail`, `targetUsersOther`, `ipType`/`ipApplicationNo`/`ipFilingDate`).
   - **Step 2:**
     - Update Team Members table: columns `ลำดับ`, `ชื่อ-สกุล *`, `บทบาทในทีม` (`หัวหน้าทีม` / `สมาชิก`, preserving `'ที่ปรึกษา'` only when already present on an existing row), `สถานภาพ *` (`EditorialSelect` using `MEMBER_STATUS_OPTIONS`). Remove member `idCard` input & citizen-ID PDPA notice; cap adding members at `MAX_TEAM_MEMBERS` (5); render non-blocking amber warning banner when `membersList.length === 2`.
     - Add dedicated **อาจารย์ที่ปรึกษา** `dossier-section-box` with 2×2 grid (`advisorName`, `advisorAffiliation`, `advisorPhone`, `advisorEmail`), marking `*` when `educationLevel === 'below_higher'`.
     - Remove `idCard` inputs from Primary & Secondary Coordinator boxes.
   - **Step 3:** Replace single prototype checkbox card with the 3-item Declarations Card (`hasPrototypeConfirmed`, `ipOriginalityConfirmed`, `publicationConsentConfirmed`), keeping draft save unblocked.
   - **Status Tracking Modal (~L5970-6048):** Rename `รายละเอียดผลงาน` → `สรุปผลงานโดยย่อ`, render `getScreeningSummaryBadges(statusResult)` chips when non-empty, show `m.memberStatus` badge, render Advisor box when `statusResult.advisor?.name || statusResult.advisorName` is present, and keep `idCard` lines conditional on non-empty values (2569 compatibility).
2. Update `client/src/index.css` (~L3456-3469) and `client/src/App.css` for clean responsive grid alignment and editorial styling.

- [ ] **Step 4: Run client tests, linter, and production build**

Run:
```bash
node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/*.test.mjs && cd /Users/macbook-arnon/Projects/innoaward/client && npm run lint && npm run build
```
Expected: All tests PASS, `oxlint` reports 0 errors, `vite build` succeeds cleanly.

- [ ] **Step 5: Commit**

```bash
git add client/src/App.jsx client/src/App.css client/src/index.css client/src/components/submissionDossierUtils.test.mjs
git commit -m "feat(client): sync 3-step submission form and tracking modal with 2570 docx"
```

---

### Task 5: Admin & Judge Screening Card Summary, Admin Category Reassignment UI & Full Verification

**Files:**
- Modify: `client/src/App.jsx` (add `handleAdminCategoryReassign` near `handleAdminStatusAdvance` ~L970, update Judging/Screening Queue cards ~L7118-7260)
- Modify: `client/src/App.css` (screening summary strip, expandable abstract, amber/red warning badges, Admin category reassignment bar/confirmation box)
- Test: `client/src/components/submissionDossierUtils.test.mjs`

**Interfaces:**
- Consumes: `PATCH /api/submissions/:id/category` (Task 2), `getScreeningSummaryBadges` (Task 3), `formatDossierResponse` output from `GET /api/judging/submissions` (Task 1).
- Produces: `handleAdminCategoryReassign(submissionId, targetCategory, forceClearEvaluations)` and full screening + category-reassignment UI on the Judging/Screening queue cards.

- [ ] **Step 1: Add failing source-wiring test in `submissionDossierUtils.test.mjs`**

Assert `client/src/App.jsx` wires `getScreeningSummaryBadges`, `/submissions/${submissionId}/category` (`PATCH`), `forceClearEvaluations`, expandable abstract toggle, and missing-advisor warning check for `below_higher`.

- [ ] **Step 2: Run client tests to verify the new test fails**

Run: `node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.test.mjs`
Expected: FAIL on the new Task 5 assertions.

- [ ] **Step 3: Implement Screening Card Summary & Admin Category Reassignment UI**

1. Add state & `handleAdminCategoryReassign` in `client/src/App.jsx` calling `PATCH ${API_BASE}/submissions/${submissionId}/category`:
   - On `409` with `requiresConfirmation: true`, display an inline confirmation prompt/panel on that submission card showing `evaluationsCount` and buttons `"ยืนยันย้ายหมวดและล้างคะแนนเดิม"` (`forceClearEvaluations: true`) / `"ยกเลิก"`.
   - On `200`, refresh `fetchJudgingWorkspace(selectedJudgeYear, authToken)` + `setLeaderboardRefreshKey(k => k + 1)` and set `judgingNotice`.
2. On each Judging/Screening queue card (~L7118-7260):
   - Render expandable `abstractTh` preview (2–3 lines + toggle button).
   - Render Screening Chips from `getScreeningSummaryBadges(sub)` (prototype stage, development status/note, prior award highlight, IP status, target users, team member count + 2-member amber warning).
   - Render Contact & Advisor strip (Primary Coordinator phone/email + Advisor name/affiliation/phone/email, plus red warning pill when `sub.educationLevel === 'below_higher'` and any advisor field is missing).
   - When `user?.role === 'ADMIN'`, render compact `"ย้ายหมวดหมู่"` toggle opening an inline `EditorialSelect` over `judgeDynamicCategories` + confirm/cancel actions.
3. Add matching styles in `client/src/App.css`.

- [ ] **Step 4: Run full cross-stack verification**

Run:
```bash
cd /Users/macbook-arnon/Projects/innoaward/server && bun test
node --test /Users/macbook-arnon/Projects/innoaward/client/src/components/*.test.mjs
cd /Users/macbook-arnon/Projects/innoaward/client && npm run lint && npm run build
```
Expected: ALL server tests PASS, ALL client tests PASS, `oxlint` clean, `vite build` succeeds.

- [ ] **Step 5: Commit**

```bash
git add client/src/App.jsx client/src/App.css client/src/components/submissionDossierUtils.test.mjs
git commit -m "feat(client): add admin/judge screening summary and category reassignment"
```
