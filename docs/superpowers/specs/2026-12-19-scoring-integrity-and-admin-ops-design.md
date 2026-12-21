# Scoring Integrity & Admin Ops Overhaul Design Spec

**Date:** 2026-12-19  
**Scope:** Backend judging integrity, criteria tree recalculation, competition year lifecycle controls, and admin operations (`innoaward`).

## 1. Agreed Policies

### Option A — Blind Scoring + Admin Inspector-Only
- **`Role.JUDGE`:**
  - Evaluates submissions in assigned categories only (`POST /api/judging/submissions/:submissionId/evaluate`).
  - Sees **only** their own evaluations, scores, and comments in `GET /api/judging/submissions`. Peer `avgScore`, `sd`, `trimmedMean`, `minScore`, `maxScore`, `count`, and peer comments are never exposed:
    - `avgScore`: `myEval ? myEval.weightedTotal : null`
    - `sd`, `trimmedMean`, `minScore`, `maxScore`: `null`
    - `count`: `myEval ? 1 : 0`
    - `evaluations`: `myEval ? [mappedMyEval] : []`
  - Has **no** access to `GET /api/judging/leaderboard` (`403`).
- **`Role.ADMIN`:**
  - Cannot submit evaluations (`403` on `POST /api/judging/submissions/:submissionId/evaluate`).
  - Inspects all statuses (`DRAFT`..`REJECTED`), full aggregate statistics, and all individual judge evaluations including `judgeEmail`.
  - Can delete mistaken evaluations (`DELETE /api/judging/evaluations/:evaluationId`, blocked when `CompetitionStatus.COMPLETED`).

### Option 1 — Strict Stage 0 → Round 1 → Round 2 → Round 3 Gate
Applied consistently across evaluation submission (`POST /evaluate`), judge queue visibility (`GET /judging/submissions`), leaderboard (`GET /judging/leaderboard`), and scores CSV export:
- **Stage 0 → `ROUND_1`:** `submission.status` ∈ `['UNDER_REVIEW', 'PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED']`. (`DRAFT`, `SUBMITTED`, `REJECTED` excluded from judge queue and blocked from scoring.)
- **Round 1 → `ROUND_2`:** `submission.status` ∉ `['DRAFT', 'REJECTED']` AND (`round1Status === 'PASSED'` OR `status` ∈ `['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED']`).
- **Round 2 → `ROUND_3`:** `submission.status` ∉ `['DRAFT', 'REJECTED']` AND (`round2Status === 'PASSED'` OR `status` ∈ `['FINALIST', 'AWARDED']`).

### Royal Trophy Masking Invariant
Canonical database records store `ถ้วยพระราชทานฯ` for royal `GRAND_WINNER` awards. Public/unmasked-restricted responses must mask `ถ้วยพระราชทาน`, `พระเทพ`, `สมเด็จพระกนิษฐา`, `กรมสมเด็จ`, `สยามบรมราชกุมารี`, `Royal Trophy`, and `โล่` whenever `royalTrophyPublished === false`.

## 2. API Changes Owned by `be-scoring`

### Judging (`server/src/modules/judging/judging.controller.ts`)
- **`POST /api/judging/submissions/:submissionId/evaluate`** — `JUDGE` only (`403` for `ADMIN`), `COMPLETED` guard (`400`), category assignment check (`403`), `DRAFT`/`REJECTED` check (`400`), strict Option 1 round gating (`400`).
- **`GET /api/judging/submissions`** — `JUDGE` sees only `ROUND_1`-eligible statuses and blind own-score summaries; `ADMIN` sees all statuses, full aggregates, and `judgeEmail` per evaluation.
- **`GET /api/judging/leaderboard`** — `ADMIN` only (`403` for `JUDGE`), strict Option 1 round filter per `round`.
- **`DELETE /api/judging/evaluations/:evaluationId`** — `ADMIN` only, `404` if missing, `400` if year `COMPLETED`, deletes evaluation and returns `{ success, message, deletedId, submissionId, round }`.
- **`GET /api/judging/judges`** — adds `evaluationsByRound: { ROUND_1, ROUND_2, ROUND_3 }` and `eligibleSubmissionsCount` (count of `ROUND_1`-eligible submissions in the judge's assigned categories for `compYear`).
- **`PATCH /api/judging/judges/:judgeId`** — `ADMIN` only, updates `{ fullName?, phone?, institution?, password? }` (password ≥ 8 chars if provided) for `Role.JUDGE` targets.
- **`DELETE /api/judging/judges/:judgeId?force=true`** — `ADMIN` only. Counts evaluations and submissions across all years. Returns `409` (`requiresConfirmation: true`, `evaluationsCount`) if `evaluationsCount > 0` without `force=true`. Inside `$transaction`: removes category assignments; deletes `User` (`action: 'deleted'`) if zero evaluations & zero submissions, otherwise demotes to `Role.CONTESTANT` (`action: 'demoted'`) preserving evaluation history.

### Config (`server/src/modules/config/config.controller.ts`)
- **`PUT /api/config/categories/:categoryCode/criteria-tree`** and **`POST /api/config/categories/:categoryCode/criteria-tree/reset`**:
  - Accept optional `force?: boolean`.
  - Evaluate all existing `SubmissionEvaluation` records for that year & category against `nextTree` via `computeCriteriaTreeScore` plus orphaned scored-leaf detection (comparing `ev.scores` keys against `getActiveLeavesForRound`).
  - If any evaluation is incompatible and `force !== true`, return `409` with `{ success: false, requiresConfirmation: true, affectedEvaluationsCount, incompatibleCount, message }`.
  - Otherwise execute `prisma.$transaction` to persist `criteriaTree` and update `weightedTotal` on all recalculable evaluations.
- **`PATCH /api/config/year-status`** — `ADMIN` only, accepts `{ year?, status: CompetitionStatus }`, updates `CompetitionYear.status` (`404` if explicit year not found).

## 3. Admin Ops Alignment (Companion Module)
- Award tier defaults for all 4 tiers (`GRAND_WINNER`, `RUNNER_UP_1`, `RUNNER_UP_2`, `HONORABLE_MENTION`), `REJECTED` round preservation, bulk status updates, admin submission delete with `409` guard, PDPA-safe/formula-safe CSV export (`submissions` and Option 1 `scores`), and announcements admin CRUD are specified for `be-admin-ops`.

## 4. Verification Plan
- `cd server && npx tsc --noEmit`
- Serialized `bun test` covering:
  - Option A (`ADMIN` evaluate `403`, `JUDGE` leaderboard `403`, Blind Scoring peer redaction + `ADMIN` inspector visibility with `judgeEmail`).
  - Option 1 (`SUBMITTED` rejected for `ROUND_1`, `PENDING`/`FAILED` blocked for `ROUND_2`/`ROUND_3`, leaderboard exclusion for non-advancing items).
  - `DELETE /api/judging/evaluations/:id`, `PATCH`/`DELETE /api/judging/judges/:id`, `PATCH /api/config/year-status`.
  - Criteria tree weight edit auto-recalculation and `409` guard on removing a scored leaf (with `force=true` override and clean reset).
  - Legacy 2569 rubric scoring via assigned `JUDGE` token.
