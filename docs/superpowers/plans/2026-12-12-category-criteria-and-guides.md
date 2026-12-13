# Category Criteria & Per-Category Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store year-scoped shared admission/eligibility criteria and rich per-category guides (summary, official scope, sub-topics, plain-language example works, overlap hint, and optional extra criteria) in PostgreSQL, expose Admin editors + rollover cloning, and sync all applicant-facing views (Home, Guidelines, Domain Modal, and Submission Step 1 helper) to `/api/config`.

**Architecture:** Follow the existing Hybrid JSON Config pattern (`rubricConfig` on `CompetitionYear`, `prizeBreakdown` on `CompetitionYearLevel`) by adding `sharedCriteriaConfig` to `CompetitionYear` and `customNameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria` to `CompetitionYearCategory`. Backend sanitizers/normalizers guarantee null-safe fallbacks to 2570 defaults, while the React client merges live `/api/config` categories with `DOMAIN_CATALOG` asset metadata into a single `activeDomains` source of truth without mutating `HeroThreeStage.jsx`'s 5 fixed WebGL panels.

**Tech Stack:** Bun, ElysiaJS, Prisma 6 + PostgreSQL, React 19 + Vite 8, `bun test`, `node --test`, `oxlint`.

**Spec:** [2026-12-12-category-criteria-and-guides-design.md](file:///Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-12-category-criteria-and-guides-design.md)

## Global Constraints

- All 3 competition tiers (`general_public`, `higher_education`, `below_higher`) remain eligible for all 5 official 2570 categories; do not alter prize pools (255,000 THB / 18 awards) or judging rubric weights.
- Never mention plaques (`โล่`) anywhere in seeded data, defaults, API responses, or UI copy.
- Never show raw JSON textareas in the Admin UI; all list fields (`admissionRules`, `subTopics`, `exampleWorks`, `extraCriteria`) use structured row editors.
- Hide the per-category extra-criteria section completely when `extraCriteria.length === 0` (2570 default is `[]` for all 5 categories).
- Preserve strict Year-State Isolation: inspecting or editing a non-current year (`selectedJudgeYear !== activeCompetitionYear`) must never overwrite public active-year React state or mutate shared `Category` master records (`nameTh`, `nameEn`, `descriptionTh`).
- Keep `DOMAIN_CATALOG` exports and all existing assertions in `client/src/components/domainCatalog.test.mjs` and `client/src/components/heroThreeStageConfig.test.mjs` passing; do not alter legacy 2566–2569 data.

## Review Focus

1. **Cross-year mutation leak:** Editing a category's `nameTh`/`nameEn`/`descriptionTh` on year `2571` via `POST /api/config/categories` must update only `CompetitionYearCategory` for `2571` and leave year `2570` and `Category` master unchanged (tested in Task 2).
2. **Partial update vs. explicit clear:** Legacy/partial `POST /api/config/categories` calls omitting optional fields (`subTopics`, `exampleWorks`, `extraCriteria`, `summaryTh`, `overlapHintTh`) must preserve existing values, while explicitly sending `extraCriteria: []` must clear it (tested in Task 2).
3. **Malformed or null JSON in DB:** Null or corrupted JSON arrays (`[null, 123, { title: "  " }]`) in `sharedCriteriaConfig`, `subTopics`, `exampleWorks`, or `extraCriteria` must sanitize cleanly and fall back without crashing API responses or UI rendering (tested in Task 1 & Task 3).
4. **Dynamic 6th+ category added by Admin:** `mergeDynamicDomains` must provide safe visual defaults (`iconKey: 'Box'`, `bgImage: '/domain-engineering.jpg'`, `indexLabel: 'DOMAIN 06'`, `relatedCategoryIds: [code]`), and Hero 3D Stage must stay bound to its 5 fixed panels via `DOMAIN_CATALOG[idx].id` lookup without index-out-of-range errors (tested in Task 3 & verified in Task 4).
5. **Stacked modal Escape & draft preservation:** Opening `detailDomainModal` from inside Submission Form Step 1 (`showPortalModal = true`) and pressing `Escape` or clicking "ใช้หมวดนี้และกลับไปกรอกฟอร์ม" must close ONLY `detailDomainModal`, keep `showPortalModal` open, preserve all typed `subForm` fields, and trap keyboard focus in the topmost `[role="dialog"]` (verified in Task 4).

---

## File Structure Map

| File                                                | Responsibility                                                                                                                                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/prisma/schema.prisma`                       | Add nullable columns on `CompetitionYear` (`sharedCriteriaConfig`) and `CompetitionYearCategory` (`customNameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`).                                                                   |
| `server/src/modules/config/competition-defaults.ts` | Shared criteria & per-category guide TypeScript interfaces, `DEFAULT_SHARED_CRITERIA_2570`, enriched `CATEGORIES_2570_DEFAULTS`, normalizers/validators/sanitizers.                                                                                              |
| `server/prisma/seed.ts`                             | Idempotently seed `sharedCriteriaConfig` on year 2570 and rich guide columns on 2570 `CompetitionYearCategory` rows.                                                                                                                                             |
| `server/tests/category-criteria-utils.test.ts`      | Unit tests for shared criteria normalizer/validator, category field sanitizers, and curated 2570 default invariants.                                                                                                                                             |
| `server/src/modules/config/config.controller.ts`    | Expose `sharedCriteria` + rich category fields in `GET /api/config`, add `PATCH /api/config/shared-criteria`, upgrade `POST /api/config/categories` (year-isolated, partial-safe), extend `POST /api/config/years` rollover.                                     |
| `server/tests/masters.test.ts`                      | Integration tests for `GET /api/config`, `PATCH /api/config/shared-criteria`, `POST /api/config/categories` (year isolation + partial update + clear), and `POST /api/config/years` cloning.                                                                     |
| `client/src/components/domainCatalog.js`            | Add `DEFAULT_SHARED_CRITERIA`, enrich `DOMAIN_CATALOG` with `exampleWorks`/`overlapHintTh`/`extraCriteria: []`, export `mergeDynamicDomains` and `normalizeClientSharedCriteria`.                                                                                |
| `client/src/components/domainCatalog.test.mjs`      | Unit tests for `mergeDynamicDomains` (overrides, 6th+ category fallback, malformed input) and `normalizeClientSharedCriteria`.                                                                                                                                   |
| `client/src/App.jsx` & `client/src/App.css`         | Sync public views to `activeDomains` + `sharedCriteria`, Hero ID mapping, redesigned `detailDomainModal`, dynamic Guidelines Section 1 & 2, Submission Step 1 category helper with safe modal stacking, and Admin Setup Tab Sections 2A & 2B structured editors. |

---

### Task 1: Schema Migration, Shared Criteria & Per-Category Guide Defaults, Normalizers, and Seed

**Files:**

- Modify: `server/prisma/schema.prisma:59-129`
- Create: `server/prisma/migrations/<timestamp>_add_category_guides_and_shared_criteria/migration.sql` (generated via Prisma)
- Modify: `server/src/modules/config/competition-defaults.ts:26-355`
- Modify: `server/prisma/seed.ts:10-255`
- Test: `server/tests/category-criteria-utils.test.ts` (create)

**Interfaces:**

- Consumes: existing `CategorySeedSpec`, `PROTOTYPE_RULE_TH`, `CATEGORIES_2570_DEFAULTS` in `server/src/modules/config/competition-defaults.ts`.
- Produces (exported from `server/src/modules/config/competition-defaults.ts`):
  - `SharedCriterionItem` (`{ key: string; titleTh: string; detailTh: string; badgeTh?: string }`)
  - `SharedCriteriaConfig` (`{ headlineTh: string; summaryTh: string; eligibilitySummaryTh: string; admissionRules: SharedCriterionItem[] }`)
  - `CategorySubTopicItem` (`{ title: string; detail: string }`)
  - `CategoryExtraCriterionItem` (`{ title: string; detail: string }`)
  - `DEFAULT_SHARED_CRITERIA_2570: SharedCriteriaConfig`
  - `normalizeSharedCriteriaConfig(raw: unknown): SharedCriteriaConfig`
  - `validateSharedCriteriaInput(raw: unknown): { valid: boolean; config?: SharedCriteriaConfig; message?: string }`
  - `sanitizeSubTopics(raw: unknown): CategorySubTopicItem[]`
  - `sanitizeExampleWorks(raw: unknown): string[]`
  - `sanitizeExtraCriteria(raw: unknown): CategoryExtraCriterionItem[]`
  - `getDefaultCategory2570ByCode(code: string): CategorySeedSpec | undefined`
  - Enriched `CategorySeedSpec` with `summaryTh: string`, `subTopics: CategorySubTopicItem[]`, `exampleWorks: string[]`, `overlapHintTh: string`, `extraCriteria: CategoryExtraCriterionItem[]`.

- [ ] **Step 1: Write failing unit tests in `server/tests/category-criteria-utils.test.ts`**

Create `server/tests/category-criteria-utils.test.ts` asserting:

1. `DEFAULT_SHARED_CRITERIA_2570` has non-empty `headlineTh`, `summaryTh`, `eligibilitySummaryTh`, exactly 5 `admissionRules` (`prototype_baseline`, `submission_deliverables`, `ip_ownership`, `prior_awards`, `academic_publication`), contains `Prototype` and `ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)`, and never contains `โล่`.
2. `normalizeSharedCriteriaConfig(null)` and `normalizeSharedCriteriaConfig({ headlineTh: " ", admissionRules: [null, 123] })` fall back cleanly to `DEFAULT_SHARED_CRITERIA_2570`.
3. `validateSharedCriteriaInput` rejects missing `headlineTh`, missing `summaryTh`, empty `admissionRules`, or rule with blank `titleTh`/`detailTh` (`valid === false`), and accepts valid payloads trimming whitespace and assigning fallback keys (`rule_1`, etc.).
4. `sanitizeSubTopics`, `sanitizeExampleWorks`, and `sanitizeExtraCriteria` strip `null`, primitives, and blank entries (`[null, 123, { title: "  ", detail: "x" }, { title: "หัวข้อ", detail: "รายละเอียด" }]` -> 1 clean item).
5. Every entry in `CATEGORIES_2570_DEFAULTS` has non-empty `summaryTh`, `subTopics.length >= 3`, `exampleWorks.length >= 4`, non-empty `overlapHintTh`, `extraCriteria` equal to `[]`, and zero occurrences of `โล่`.
6. `getDefaultCategory2570ByCode("agri_food")` returns the matching spec and `getDefaultCategory2570ByCode("unknown")` returns `undefined`.

- [ ] **Step 2: Run unit test to verify it fails**

Run: `cd server && bun test tests/category-criteria-utils.test.ts`
Expected: FAIL because exported symbols do not exist yet in `competition-defaults.ts`.

- [ ] **Step 3: Update `server/prisma/schema.prisma` and run additive Prisma migration**

1. In `server/prisma/schema.prisma`:
   - Add `sharedCriteriaConfig Json?` to `model CompetitionYear` (next to `rubricConfig Json?`).
   - Add `customNameEn String?`, `summaryTh String? @db.Text`, `subTopics Json?`, `exampleWorks Json?`, `overlapHintTh String? @db.Text`, `extraCriteria Json?` to `model CompetitionYearCategory`.
2. Run migration & generate client:
   `cd server && bunx prisma migrate dev --name add_category_guides_and_shared_criteria`
   Expected: Migration created and applied cleanly; Prisma Client regenerated.

- [ ] **Step 4: Implement types, curated 2570 defaults, and sanitizers/validators in `server/src/modules/config/competition-defaults.ts`**

Implement the exact interfaces, `DEFAULT_SHARED_CRITERIA_2570` (copying exact Thai strings from Spec §5.3), enrich all 5 entries of `CATEGORIES_2570_DEFAULTS` (copying exact `summaryTh`, `subTopics` matching `domainCatalog.js`, `exampleWorks`, `overlapHintTh`, and `extraCriteria: []` from Spec §5.4), and implement `normalizeSharedCriteriaConfig`, `validateSharedCriteriaInput`, `sanitizeSubTopics`, `sanitizeExampleWorks`, `sanitizeExtraCriteria`, and `getDefaultCategory2570ByCode`.

- [ ] **Step 5: Update `server/prisma/seed.ts` and re-seed**

1. Import `DEFAULT_SHARED_CRITERIA_2570` in `server/prisma/seed.ts`.
2. On the `2570` entry in `yearsData` (around line 155), include `sharedCriteriaConfig: DEFAULT_SHARED_CRITERIA_2570 as any`.
3. In the `y.year === 2570` `competitionYearCategory.upsert` loop (lines 228–252), set `customNameEn: catSpec.nameEn`, `summaryTh: catSpec.summaryTh`, `subTopics: catSpec.subTopics as any`, `exampleWorks: catSpec.exampleWorks as any`, `overlapHintTh: catSpec.overlapHintTh`, `extraCriteria: catSpec.extraCriteria as any` in both `update` and `create`.
4. Run: `cd server && bun run seed`
   Expected: Seed finishes cleanly without errors.

- [ ] **Step 6: Run tests to verify Task 1 passes**

Run: `cd server && bun test tests/category-criteria-utils.test.ts`
Expected: All tests PASS.

---

### Task 2: Backend Config API (`GET /api/config`, `PATCH /api/config/shared-criteria`, Year-Isolated `POST /api/config/categories`, Rollover)

**Files:**

- Modify: `server/src/modules/config/config.controller.ts:10-214,316-444,661-815`
- Test: `server/tests/masters.test.ts:118-638`

**Interfaces:**

- Consumes: `DEFAULT_SHARED_CRITERIA_2570`, `normalizeSharedCriteriaConfig`, `validateSharedCriteriaInput`, `sanitizeSubTopics`, `sanitizeExampleWorks`, `sanitizeExtraCriteria`, `getDefaultCategory2570ByCode` from `server/src/modules/config/competition-defaults.ts`.
- Produces (HTTP JSON contracts):
  - `GET /api/config?year=<int>`: returns `sharedCriteria: SharedCriteriaConfig` at root, and each `categories[]` item includes `nameEn`, `summaryTh`, `descriptionTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `orderIndex`.
  - `PATCH /api/config/shared-criteria`: Admin-only, body `{ year?: number, sharedCriteria: SharedCriteriaConfig }`, returns `{ success: true, message, sharedCriteria }`.
  - `POST /api/config/categories`: Admin-only, year-isolated (never mutates existing `Category` master `nameTh`/`nameEn`/`descriptionTh`), body extends with optional `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `icon`, `bgImage`, `orderIndex`; returns enriched category object in `data`.
  - `POST /api/config/years`: clones `sharedCriteriaConfig` and category guide fields (`customNameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`) into the newly created year.

- [ ] **Step 1: Add failing integration tests in `server/tests/masters.test.ts`**

Add tests in `server/tests/masters.test.ts` verifying:

1. `GET /api/config` (2570) returns `sharedCriteria` with 5 `admissionRules`, and every category in `categories` has non-empty `summaryTh`, `subTopics.length >= 3`, `exampleWorks.length >= 4`, non-empty `overlapHintTh`, and `extraCriteria: []`.
2. `PATCH /api/config/shared-criteria`:
   - Rejects unauthenticated (`401`) and non-admin `CONTESTANT` (`403`).
   - Rejects invalid payload (`headlineTh: ""` or `admissionRules: []`) with `400`.
   - Allows `ADMIN` to update `sharedCriteria` for a test year (`testFutureYear`) and persists cleanly without modifying year `2570`.
3. `POST /api/config/categories` year isolation & partial updates:
   - Updating `agri_food` on `testFutureYear` with custom `nameTh`, `nameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, and 1 `extraCriteria` item returns `200` and reflects on `GET /api/config?year=<testFutureYear>`, while `GET /api/config?year=2570` and `prisma.category.findUnique({ where: { code: "agri_food" } })` remain completely unchanged!
   - Sending a follow-up partial update to `agri_food` on `testFutureYear` with only `{ year, code, nameTh }` preserves existing `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, and `extraCriteria`.
   - Sending `{ year, code, nameTh, extraCriteria: [] }` explicitly clears `extraCriteria` back to `[]`.
4. `POST /api/config/years` rollover clones custom `sharedCriteria` and category `customNameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, and `extraCriteria` from `cloneFromYear` into the new year.

- [ ] **Step 2: Run backend test suite to verify new tests fail**

Run: `cd server && bun test tests/masters.test.ts`
Expected: FAIL on missing `sharedCriteria` field, 404 on `PATCH /api/config/shared-criteria`, and master mutation leak.

- [ ] **Step 3: Implement `GET /api/config`, `PATCH /api/config/shared-criteria`, `POST /api/config/categories`, and `POST /api/config/years` in `server/src/modules/config/config.controller.ts`**

1. **`GET /api/config`:**
   - Compute `sharedCriteria = normalizeSharedCriteriaConfig(targetYear?.sharedCriteriaConfig)`.
   - In `categoriesFormatted`, for each `yc`: look up `const fallbackSpec = getDefaultCategory2570ByCode(yc.category.code);`, resolve:
     - `nameEn: yc.customNameEn || yc.category.nameEn`
     - `summaryTh: yc.summaryTh ?? fallbackSpec?.summaryTh ?? ''`
     - `descriptionTh: yc.customDescription || yc.category.descriptionTh || fallbackSpec?.descriptionTh || ''`
     - `subTopics: yc.subTopics != null ? sanitizeSubTopics(yc.subTopics) : (fallbackSpec?.subTopics ?? [])`
     - `exampleWorks: yc.exampleWorks != null ? sanitizeExampleWorks(yc.exampleWorks) : (fallbackSpec?.exampleWorks ?? [])`
     - `overlapHintTh: yc.overlapHintTh ?? fallbackSpec?.overlapHintTh ?? ''`
     - `extraCriteria: yc.extraCriteria != null ? sanitizeExtraCriteria(yc.extraCriteria) : []`
     - `orderIndex: yc.orderIndex`
   - Include `sharedCriteria` in the returned JSON object (and in the `!targetYear` fallback branch).
2. **`PATCH /api/config/shared-criteria`:**
   - Mirror `PATCH /api/config/rubric` auth/role checks (`401`/`403`), call `validateSharedCriteriaInput(body.sharedCriteria)` (`400` on invalid), locate `targetYear` (`404` if missing), update `CompetitionYear.sharedCriteriaConfig`, and return `{ success: true, message: 'บันทึกคุณสมบัติและเกณฑ์การรับสมัครกลางเรียบร้อยแล้ว', sharedCriteria: validation.config }`.
3. **`POST /api/config/categories`:**
   - Look up `Category` by `code: cleanCode`. If not found, `create` it (setting `isActive: targetYear.isCurrent ? (body.isActive ?? true) : false`, `icon`, `color`, `bgImage`). If found, **do NOT overwrite** `nameTh`, `nameEn`, `descriptionTh`, `color` on `Category` master (only update `isActive` if `targetYear.isCurrent && body.isActive !== undefined`, mirroring `POST /api/config/levels`).
   - Query `existingYearCat` via `competitionYearId_categoryId`.
   - Resolve each optional field: when `body.<field> !== undefined`, sanitize/trim it; otherwise retain `existingYearCat?.<field>` (so partial updates never wipe existing rich fields, while explicit `extraCriteria: []` clears to `[]`).
   - Upsert `CompetitionYearCategory` with `customNameTh`, `customNameEn`, `customDescription`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `isActive`, `orderIndex`.
   - Return full enriched category object in `data`.
4. **`POST /api/config/years`:**
   - Clone `sharedCriteriaConfig: normalizeSharedCriteriaConfig(previousCurrent?.sharedCriteriaConfig) as any` on `createdYear` (`create` only, or when not yet set).
   - Clone `customNameEn`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria` inside `sourceCategories` (from `previousCurrent.categories` or fallback `CATEGORIES_2570_DEFAULTS`) and persist them on the new `CompetitionYearCategory` rows.

- [ ] **Step 4: Run full server test suite to verify Task 2 passes**

Run: `cd server && bun test`
Expected: All server tests PASS (including existing tests and all new tests in `masters.test.ts` and `category-criteria-utils.test.ts`).

---

### Task 3: Frontend Domain Merge Helper & Shared Criteria Fallback

**Files:**

- Modify: `client/src/components/domainCatalog.js:1-279`
- Test: `client/src/components/domainCatalog.test.mjs:1-145`

**Interfaces:**

- Consumes: API shape of `GET /api/config` (`sharedCriteria`, `categories[]`) from Task 2.
- Produces (exported from `client/src/components/domainCatalog.js`):
  - `DOMAIN_CATALOG` (existing 5 frozen objects preserved + new properties `summaryTh`, `exampleWorks`, `overlapHintTh`, `extraCriteria: Object.freeze([])`)
  - `DEFAULT_SHARED_CRITERIA` (frozen JS mirror of `DEFAULT_SHARED_CRITERIA_2570`)
  - `normalizeClientSharedCriteria(raw)` -> normalized `{ headlineTh, summaryTh, eligibilitySummaryTh, admissionRules }`
  - `mergeDynamicDomains(apiCategories, fallbackCatalog = DOMAIN_CATALOG)` -> array of domain objects ready for UI rendering (`id`, `code`, `indexLabel`, `nameTh`, `nameEn`, `titleTh`, `titleEn`, `desc`, `summaryTh`, `overview`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `initialCriteria`, `relatedCategoryIds`, `iconKey`, `color`, `bgImage`, `orderIndex`, `isActive`)

- [ ] **Step 1: Add failing unit tests in `client/src/components/domainCatalog.test.mjs`**

Append tests to `client/src/components/domainCatalog.test.mjs` asserting:

1. Each item in `DOMAIN_CATALOG` has `summaryTh`, `exampleWorks.length >= 4`, non-empty `overlapHintTh`, and `extraCriteria` equal to `[]` (while all existing assertions continue passing unchanged).
2. `DEFAULT_SHARED_CRITERIA` has 5 `admissionRules` and never contains `โล่`.
3. `normalizeClientSharedCriteria(null)` and malformed objects fall back cleanly to `DEFAULT_SHARED_CRITERIA`; valid custom payload overrides cleanly.
4. `mergeDynamicDomains(null)` returns all 5 `DOMAIN_CATALOG` entries.
5. `mergeDynamicDomains(apiCategories)` overrides `titleTh`, `titleEn`, `summaryTh`, `overview`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria` from API while preserving `relatedCategoryIds` and `bgImage` from `DOMAIN_CATALOG` for known IDs.
6. `mergeDynamicDomains` handles a brand-new 6th category (`{ code: 'space_tech', nameTh: 'เทคโนโลยีอวกาศ' }`) safely with `indexLabel: 'DOMAIN 06'`, `iconKey: 'Box'`, `bgImage: '/domain-engineering.jpg'`, `relatedCategoryIds: ['space_tech']`, `subTopics: []`, `exampleWorks: []`, `extraCriteria: []`.
7. `mergeDynamicDomains` filters out `isActive === false` items and ignores malformed entries (`null`, `{}`).

- [ ] **Step 2: Run client unit tests to verify new tests fail**

Run: `node --test client/src/components/domainCatalog.test.mjs`
Expected: FAIL because `DEFAULT_SHARED_CRITERIA`, `normalizeClientSharedCriteria`, and `mergeDynamicDomains` are not exported yet.

- [ ] **Step 3: Implement `DEFAULT_SHARED_CRITERIA`, enriched `DOMAIN_CATALOG`, `normalizeClientSharedCriteria`, and `mergeDynamicDomains` in `client/src/components/domainCatalog.js`**

- Add `summaryTh` (matching `desc`), `exampleWorks`, `overlapHintTh`, `extraCriteria: Object.freeze([])`, and `iconKey` (`'Leaf' | 'Activity' | 'Cpu' | 'Zap' | 'Sparkles'`) to the 5 entries in `DOMAIN_CATALOG` without breaking any existing fields (`initialCriteria`, `subTopics`, `overview`, etc.).
- Export `DEFAULT_SHARED_CRITERIA`, `normalizeClientSharedCriteria(raw)`, and `mergeDynamicDomains(apiCategories, fallbackCatalog = DOMAIN_CATALOG)`.

- [ ] **Step 4: Run all client unit tests to verify Task 3 passes**

Run: `node --test client/src/components/*.test.mjs`
Expected: All client unit tests (`domainCatalog.test.mjs`, `heroThreeStageConfig.test.mjs`, `submissionDossierUtils.test.mjs`, `artifactUpload.test.mjs`) PASS.

---

### Task 4: Public UI Integration — Active Domains Sync, Hero ID Mapping, Redesigned Domain Modal, Dynamic Guidelines, and Submission Step 1 Helper

**Files:**

- Modify: `client/src/App.jsx:18,84-105,609-825,1364-1399,2639-2935,3220-3306,4583-4636,5685-5841`
- Modify: `client/src/App.css`

**Interfaces:**

- Consumes: `DOMAIN_CATALOG`, `DEFAULT_SHARED_CRITERIA`, `mergeDynamicDomains`, `normalizeClientSharedCriteria` from `client/src/components/domainCatalog.js`; `GET /api/config` response (`sharedCriteria`, `categories[]`) from Task 2.
- Produces (React state in `App.jsx` consumed by Task 5):
  - `sharedCriteria` / `setSharedCriteria` (public active-year state)
  - `judgeSharedCriteria` / `setJudgeSharedCriteria` (admin/judge year-scoped state hydrated by `fetchConfigForYear`)
  - `activeDomains` (`useMemo` merging `dynamicCategories` with `DOMAIN_CATALOG` + Lucide `icon` component)
  - `domainModalFromSubmission` (`boolean` state tracking modal stacking above `showPortalModal`)

- [ ] **Step 1: Hydrate `sharedCriteria` and rich `dynamicCategories` in `App.jsx` & derive `activeDomains`**

1. Import `DEFAULT_SHARED_CRITERIA`, `mergeDynamicDomains`, `normalizeClientSharedCriteria` from `./components/domainCatalog`.
2. Add state:
   - `const [sharedCriteria, setSharedCriteria] = useState(DEFAULT_SHARED_CRITERIA);`
   - `const [judgeSharedCriteria, setJudgeSharedCriteria] = useState(DEFAULT_SHARED_CRITERIA);`
   - `const [domainModalFromSubmission, setDomainModalFromSubmission] = useState(false);`
3. In `fetchConfigForYear` (around lines 730–824):
   - Preserve all rich fields on `normalizedCats` (`summaryTh`, `descriptionTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `orderIndex`, `nameEn`, `icon`, `color`, `bgImage`, `isActive`).
   - Normalize `data?.sharedCriteria` with `normalizeClientSharedCriteria`; update `setJudgeSharedCriteria(resolvedShared)` always, and `setSharedCriteria(resolvedShared)` ONLY when `isPublicActiveYear` is true.
   - In `handleLogout` (around line 1483), also reset `setJudgeSharedCriteria(sharedCriteria)`.
4. Compute `activeDomains` via `useMemo` from `dynamicCategories` using `mergeDynamicDomains`, attaching `icon: DOMAIN_ICONS[d.id] || DOMAIN_ICONS_BY_KEY[d.iconKey] || Box`.
5. Compute `heroStageDomains` (`useMemo` of length 5): map each `DOMAIN_CATALOG[idx]` to `activeDomains.find((d) => d.id === base.id) || fallbackWithIcon` so `HeroThreeStage` keeps its 5 fixed WebGL panels while HUD labels and click modals show live DB text!

- [ ] **Step 2: Update Hero, Home Domain Cards, and Guidelines Section 1 & 2**

1. **Hero (lines 2639–2802):** Replace `DOMAINS[idx]` reads with `heroStageDomains[idx]` (so clicking a 3D panel or HUD pill opens `detailDomainModal` with live DB content, and `setDomainModalFromSubmission(false)`).
2. **Home Domain Cards (lines 2898–2933) & Guidelines Section 2 Cards (lines 3270–3305):** Render from `activeDomains` showing `domain.summaryTh || domain.desc`; in Guidelines Section 2 header, add concise note: `"ผู้สมัครทั้ง 3 ประเภทการแข่งขัน (บุคคลทั่วไป, อุดมศึกษา และต่ำกว่าอุดมศึกษา) สามารถเลือกส่งผลงานได้ทุกหมวด"`.
3. **Guidelines Section 1 `general-rules-box` (lines 3221–3257):** Render dynamically from `sharedCriteria.admissionRules` (showing index `01`, `02`..., optional `badgeTh`, `titleTh`, `detailTh`) plus `sharedCriteria.eligibilitySummaryTh` banner line.

- [ ] **Step 3: Redesign `detailDomainModal` (lines 5685–5841) and fix stacked modal Escape/Focus handling (lines 1364–1399)**

1. **Stacked modal handling (lines 1364–1399):**
   - Query `const dialogs = document.querySelectorAll('[role="dialog"]'); const modal = dialogs[dialogs.length - 1];` so focus trap targets the topmost dialog.
   - On `Escape`: if `detailDomainModal && showPortalModal`, close ONLY `setDetailDomainModal(null); setDomainModalFromSubmission(false);` and return (never close `showPortalModal` or clear `subForm`).
2. **Modal overlay stacking:** Give `detailDomainModal`'s `.modal-overlay` an elevated class/style (e.g., `zIndex: 1200` when `domainModalFromSubmission` is true) so it sits cleanly above `showPortalModal`.
3. **Modal 2-layer body:**
   - Keep banner + `titleTh` + `overview || descriptionTh`.
   - Keep `ขอบเขตและด้านที่เกี่ยวข้อง (Scope & Sub-Topics)` (`subTopics`).
   - Add **`ตัวอย่างผลงานที่ส่งได้ในหมวดนี้`** (`exampleWorks` rendered as scannable chips/pills) + conditional **`คำแนะนำกรณีผลงานคาบเกี่ยว`** callout when `overlapHintTh` is non-empty.
   - Replace old per-domain `initialCriteria` box with **`คุณสมบัติและเกณฑ์การรับสมัคร`** reading `sharedCriteria.headlineTh`, `sharedCriteria.summaryTh`, and `sharedCriteria.admissionRules` (with `badgeTh`, `titleTh`, `detailTh`).
   - Add conditional **`เกณฑ์เพิ่มเติมเฉพาะหมวดนี้`** callout box rendered ONLY when `Array.isArray(detailDomainModal.extraCriteria) && detailDomainModal.extraCriteria.length > 0`.
   - Keep `ตัวอย่างวิดีโอผลงานที่เคยได้รับรางวัลในหมวดนี้`.
   - Footer CTAs: when `domainModalFromSubmission` is true, primary button reads `"ใช้หมวดนี้และกลับไปกรอกฟอร์ม"` (sets `subForm.category = detailDomainModal.id`, closes only `detailDomainModal`, resets `domainModalFromSubmission(false)`); otherwise keep `"สมัครประกวดในหมวดนี้"` + `"ดูกติกาฉบับเต็ม"`.

- [ ] **Step 4: Add Submission Form Step 1 Category Helper (lines 4584–4601) & CSS styles in `client/src/App.css`**

1. Directly beneath `#submission-category` `<select>`, look up `activeCategory = activeDomains.find((d) => d.id === subForm.category)`.
2. When `activeCategory` exists, render a compact helper card showing:
   - `activeCategory.summaryTh || activeCategory.desc`
   - Up to 3 `exampleWorks` chips (`activeCategory.exampleWorks.slice(0, 3)`)
   - Action button `"ดูรายละเอียดและเกณฑ์หมวดนี้"` (`type="button"`) calling `setDomainModalFromSubmission(true); setDetailDomainModal(activeCategory);` (does NOT close `showPortalModal` or mutate other `subForm` fields).
3. Add matching dark-navy/cyan/emerald/gold CSS classes in `client/src/App.css` for `.domain-example-chips`, `.domain-overlap-callout`, `.domain-shared-criteria-box`, `.domain-extra-criteria-box`, `.submission-category-helper`, and `.modal-overlay-stacked`.

- [ ] **Step 5: Verify client build, lint, and unit tests**

Run: `cd client && npm run lint && npm run build && node --test src/components/*.test.mjs`
Expected: Zero oxlint errors, Vite production build succeeds, and all client tests PASS.

---

### Task 5: Admin Setup Tab — Structured Editors for Shared Criteria (2A) & Per-Category Guides (2B) + Full End-to-End Verification

**Files:**

- Modify: `client/src/App.jsx:668-675,1037-1068,6405-6446`
- Modify: `client/src/App.css`

**Interfaces:**

- Consumes: `PATCH /api/config/shared-criteria` and enriched `POST /api/config/categories` from Task 2; `judgeSharedCriteria`, `judgeDynamicCategories`, `selectedJudgeYear`, `activeCompetitionYear`, `fetchConfigForYear` from Task 4.
- Produces: Admin Setup Tab structured editors (no raw JSON) synced with year-state isolation.

- [ ] **Step 1: Add Admin Shared Criteria Editor (Section 2A) in `client/src/App.jsx`**

1. Add `sharedCriteriaForm` state initialized from `judgeSharedCriteria` (synced via `useEffect` whenever `judgeSharedCriteria` updates on year switch).
2. Implement `handleSaveSharedCriteria(e)` calling `PATCH ${API_BASE}/config/shared-criteria` with `{ year: selectedJudgeYear, sharedCriteria: sharedCriteriaForm }`:
   - On success: set `judgingNotice`, call `fetchConfigForYear(selectedJudgeYear)` (which updates public `sharedCriteria` ONLY if `selectedJudgeYear === activeCompetitionYear`, preserving Year-State Isolation).
   - On error: set `judgingError(data.message || 'ไม่สามารถบันทึกเกณฑ์รับสมัครกลางได้')`.
3. Render **Section 2A: ตั้งค่าคุณสมบัติและเกณฑ์การรับสมัครกลางประจำปี `{selectedJudgeYear}`** in `judgingTab === 'setup'`:
   - Inputs for `headlineTh`, `summaryTh`, `eligibilitySummaryTh`.
   - Structured row editor for `admissionRules[]`: each row edits `badgeTh`, `titleTh`, `detailTh` + Remove button, plus "+ เพิ่มข้อเกณฑ์กลาง" button and "บันทึกคุณสมบัติและเกณฑ์กลางประจำปี {selectedJudgeYear}" submit button.

- [ ] **Step 2: Upgrade Admin Category Editor (Section 2B) in `client/src/App.jsx`**

1. Expand `newCategoryForm` state to `{ code, nameTh, nameEn, summaryTh, descriptionTh, overlapHintTh, subTopics: [], exampleWorks: [], extraCriteria: [], color: '#06B6D4', isActive: true }`.
2. Upgrade existing category chips in Section 2B (lines 6413–6422) from static `<span>` badges into clickable `<button type="button">` chips (mirroring Section 2B/Levels at lines 6459–6491) that populate `newCategoryForm` with all fields of the clicked category (`code`, `nameTh`, `nameEn`, `summaryTh`, `descriptionTh`, `overlapHintTh`, `subTopics`, `exampleWorks`, `extraCriteria`, `color`, `isActive`), plus a `"ล้างฟอร์ม / เพิ่มหมวดใหม่"` button.
3. Add structured row editors inside the form (zero raw JSON):
   - Text inputs/textareas: `code`, `nameTh`, `nameEn`, `summaryTh`, `descriptionTh`, `overlapHintTh`.
   - `subTopics[]` list editor (title + detail per row, add/remove).
   - `exampleWorks[]` list editor (single text input per row, add/remove).
   - `extraCriteria[]` list editor (title + detail per row, add/remove) with clear helper text: `"เว้นว่างได้หากหมวดนี้ใช้คุณสมบัติและเกณฑ์รับสมัครกลาง 100%"`.
4. Update `handleSaveDynamicCategory` to send the full structured payload to `POST ${API_BASE}/config/categories` (always sending `extraCriteria` array so admins can both add and clear extra criteria cleanly) and call `fetchConfigForYear(selectedJudgeYear)` on success.
5. Add tidy styling for `.admin-list-editor` and `.admin-list-row` in `client/src/App.css`.

- [ ] **Step 3: Run full verification suite across Backend & Frontend**

1. Backend tests: `cd server && bun test`
   Expected: All tests PASS.
2. Client lint, unit tests, and production build:
   `cd client && npm run lint && node --test src/components/*.test.mjs && npm run build`
   Expected: Zero lint errors, all unit tests PASS, Vite build succeeds.
3. Live smoke check (if DB & API available): verify `GET /api/config` returns `sharedCriteria` and all 5 enriched categories with `extraCriteria: []`, and verify `git status` shows only intended files.
