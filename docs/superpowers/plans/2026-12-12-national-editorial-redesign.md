# KMUTNB Innovation Awards 2027 — National Editorial Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign KMUTNB Innovation Awards 2027 from a dark neon WebGL showcase into an authoritative National Architectural Editorial web platform (`Editorial Prestige`) with full data-integrity, PDPA privacy, video URL security, social shareability, and mobile-first conversion fixes across server, database, and client.

**Architecture:** The work splits into three strictly disjoint parallel tracks (Track 1 `backend` in `server/**`, Track 2 `client-core` in `DESIGN.md` + `client/public/favicon.svg` + `client/index.html` + `client/vite.config.js` + `client/src/components/*`, and Track 3 `frontend` in `client/package.json` + `client/src/index.css` + `client/src/App.css` + `client/src/App.jsx` + WebGL deletion) integrated via documented HTTP API, JS export, and CSS token interfaces, followed by a single verification gate. All existing competition rules (`royalTrophyPublished` masking, `sharedCriteria`, per-category `extraCriteria`, mandatory `Prototype`, zero `โล่`) remain intact.

**Tech Stack:** Bun + Elysia + Prisma + PostgreSQL (`server/`), React 19 + Vite 8 + Tailwind CSS v4 + Lucide React (`client/`), Node built-in `node:test`, `bun test`, `oxlint`, Impeccable CLI detector.

**Spec:** [2026-12-12-national-editorial-redesign-design.md](file:///Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-12-national-editorial-redesign-design.md) and [PRODUCT.md](file:///Users/macbook-arnon/Projects/innoaward/PRODUCT.md)

---

## Global Constraints

- **Color Palette (Editorial Prestige):** `--bg-canvas: #F8F7F4`, `--bg-surface: #FFFFFF`, `--bg-subtle: #EFECE6`, `--bg-stage: #0E1525`, `--bg-stage-elevated: #162036`, `--ink-primary: #111827`, `--ink-secondary: #374151`, `--ink-muted: #6B7280`, `--ink-on-dark: #F8FAFC`, `--ink-on-dark-muted: #CBD5E1`, `--kmutnb-vermilion: #C2410C`, `--kmutnb-vermilion-hover: #9A3412`, `--kmutnb-vermilion-bright: #EA580C`, `--honor-gold: #9A6B16`, `--honor-gold-bright: #E2B44B`, `--border-hairline: #E5E0D8`, `--border-dark-hairline: rgba(255, 255, 255, 0.14)`.
- **Typography:** `Archivo` (`600;700;800`) for display Latin & tabular numerals, `Anuphan` (`500;600;700`) for Thai display & UI, `Sarabun` (`400;500;600;700`) for Thai body & guidelines. Strict `letter-spacing: 0` on all Thai text; `font-variant-numeric: tabular-nums` on countdown, prize amounts, and scores.
- **Anti-Slop & Craft-Floor Bans:** Zero `#00F5A0` / `#00D9F5` neon accents, zero radial glow orbs, zero kickers/eyebrows above `<h2>`, zero nested cards inside 5-domain cards, zero `border-left`/`border-right` > `1px`, zero decorative `backdrop-filter`, zero gradient text, zero `0`-offset glow `box-shadow`, zero `codex-grid-background` CSS grid patterns, zero `DM Sans` / `Noto Sans Thai` / `JetBrains Mono` as UI costume. Custom `::selection`, `caret-color`, `:focus-visible`, and scrollbar themed from the palette.
- **WebGL & Legacy Assets:** Delete `HeroThreeStage.jsx`, `heroThreeStageConfig.js`, `heroThreeStageConfig.test.mjs`, `DomainLivingCardBg.jsx`, and remove `three` from `client/package.json`. Hero uses `/technopark-bg.jpg` + `/highlight-2569.mp4` — zero references to `/hero-bg.jpg` or `/hero-poster.jpg`.
- **Product & Trophy Integrity:** Zero mentions of `โล่` anywhere; `royalTrophyPublished` defaults to `false` for 2570 and toggles cleanly; `sharedCriteria` and per-category `extraCriteria` preserved 100%; `maskIdCard` preserves `5-1601-XXXXX-XX-X` format.
- **Accessibility & Mobile:** WCAG AA contrast (`>= 4.5:1` body, `>= 3:1` large text), `>= 44×44px` touch targets, `0px` horizontal overflow at `390×844`, proper `h1 -> h2 -> h3` hierarchy.
- **Full PII Scrubbing:** Zero real personal names, real Thai citizen IDs, real mobile numbers, or personal emails in `seed.ts`, PostgreSQL DB, `submissions.test.ts`, `submissionDossierUtils.js`, `submissionDossierUtils.test.mjs`, or `App.jsx` placeholders.

## Review Focus

1. **Un-published 2570 `AWARDED` test records leaking onto `GET /api/winners` while preserving `ROUND_3` publish:** Filtering `GET /api/winners` must exclude 2570 `AWARDED` records while `competitionYear.status` is `OPEN_FOR_SUBMISSION`, yet still return 2570 winners after `POST /api/judging/publish-results` (`stage: "ROUND_3"`) sets `status = COMPLETED` — pinned to Track 1 Task 1 (`server/tests/winners-announcements.test.ts`).
2. **Unsafe `videoUrl` scheme injection (`javascript:`, `data:`, `vbscript:`, `file:`) vs allowed upload/video URLs:** Both `POST /api/submissions` and `PATCH /api/submissions/tracking/:trackingCode/artifacts` (plus frontend validation) must accept `""`, `/api/uploads/...`, `/uploads/...`, `https://...`, and `http://...`, and reject dangerous schemes or malformed strings with HTTP `400` Thai error messages — pinned to Track 1 Task 2 (`server/tests/submissions.test.ts`) and Track 2 Task 6 (`client/src/components/artifactUpload.test.mjs`).
3. **Missing `advisorName` on `below_higher` final submissions without breaking drafts or prototype error precedence:** `isDraft: false` + `educationLevel === 'below_higher'` + blank `advisorName` must return HTTP `400` Thai error, while `isDraft: true` succeeds and unchecked `hasPrototypeConfirmed` still triggers the Prototype error first — pinned to Track 1 Task 2 (`server/tests/submissions.test.ts`) and Track 2 Task 5 (`client/src/components/submissionDossierUtils.test.mjs`).
4. **Scrambled `FALLBACK_DOSSIERS` (`0003..0006`) and residual `KMUTNB-2569-0002` PII across fallback data, seed, DB, tests, and placeholders:** `FALLBACK_WINNERS_2569` and `FALLBACK_DOSSIERS['KMUTNB-2569-0001'..'0006']` must match 1:1 with scrubbed fictional/institutional contacts — pinned to Track 1 Task 3, Track 2 Task 5, and Track 4 Task 10 PII grep audit.
5. **`App.jsx` contract test breakage or Impeccable detector regressions:** Rewriting `App.jsx`, `index.css`, and `App.css` must preserve all source-level invariants asserted in `submissionDossierUtils.test.mjs` while achieving `0` findings in `impeccable detect --json client/src` — pinned to Track 3 Tasks 8–9 and Track 4 Task 10.

---

## Disjoint Parallel Track Ownership & Interfaces

| Track | Worker Role | Owned Files (Exclusive Write Boundary) |
|---|---|---|
| **Track 1** | `backend` | `server/src/modules/winners/winners.controller.ts`, `server/src/modules/submissions/dossier-utils.ts`, `server/src/modules/submissions/submissions.controller.ts`, `server/prisma/seed.ts`, `server/tests/winners-announcements.test.ts`, `server/tests/submissions.test.ts`, PostgreSQL DB (`bun run seed`) |
| **Track 2** | `client-core` | `DESIGN.md`, `client/public/favicon.svg`, `client/index.html`, `client/vite.config.js`, `client/src/components/submissionDossierUtils.js`, `client/src/components/submissionDossierUtils.test.mjs`, `client/src/components/ArtifactUploadField.jsx`, `client/src/components/artifactUploadUtils.js`, `client/src/components/artifactUpload.test.mjs`, `client/src/components/domainCatalog.js`, `client/src/components/domainCatalog.test.mjs` |
| **Track 3** | `frontend` | `client/package.json`, `client/src/index.css`, `client/src/App.css`, `client/src/App.jsx`, delete `client/src/components/HeroThreeStage.jsx`, `client/src/components/heroThreeStageConfig.js`, `client/src/components/heroThreeStageConfig.test.mjs`, `client/src/components/DomainLivingCardBg.jsx` |

### Cross-Track Interfaces

- **Backend API (`Track 1` -> `Track 3`):**
  - `GET /api/winners`: returns `{ success: true, data: Winner[] }` filtered to `status === AWARDED` AND `(competitionYear.status === COMPLETED OR competitionYear.year <= 2569)`.
  - `POST /api/submissions` & `PATCH /api/submissions/tracking/:trackingCode/artifacts`: validate `videoUrl` via `validateVideoUrl(raw)` — returns HTTP `400` `{ success: false, message: 'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube, Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ' }` on unsafe/malformed values.
  - `POST /api/submissions`: when `isDraft !== true` and `educationLevel.code === 'below_higher'` and `!String(payload.advisorName || '').trim()`, returns HTTP `400` `{ success: false, message: 'ประเภทต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา) กรุณาระบุชื่ออาจารย์ที่ปรึกษาอย่างน้อย 1 ท่าน' }` (checked after the Prototype gate).
  - `GET /api/submissions/status/:trackingCode` & `GET /api/submissions/:id`: preserve `maskIdCard` (`5-1601-XXXXX-XX-X`), `maskPhone`, `maskEmail`.
- **Client Core Exports (`Track 2` -> `Track 3`):**
  - `client/src/components/submissionDossierUtils.js`:
    - Exports `FALLBACK_WINNERS_2569` (frozen array of 6 canonical 2569 winners matching `FALLBACK_DOSSIERS['KMUTNB-2569-0001'..'0006']` 1:1 with `id`, `trackingCode`, `year`, `awardTier`, `awardNameTh`, `awardNameEn`, `awardBadgeText`, `prizeDetails`, `titleTh`, `titleEn`, `category`, `educationLevel`, `teamName`, `institution`, `advisorName`, `abstractTh`, `coverImage`, `videoUrl`, `videoDuration`).
    - `createInitialSubmissionForm()` includes `round1Status: 'PENDING'`, and `hydrateSubmissionFormFromServer(record)` preserves `round1Status: String(record.round1Status || record.rounds?.round1?.status || 'PENDING')`.
    - Re-exports `validateVideoUrl` from `./artifactUploadUtils.js`.
    - `validateSubmissionStep(form, step, isDraft = false, options = {})`: checks non-empty `form.advisorName` in Step 1 (`!step || step === 1`) when `!isDraft && form?.educationLevel === 'below_higher'`, and checks `validateVideoUrl(form?.videoUrl, { required: true })` in Step 3 (`!step || step === 3`) when `!isDraft`.
  - `client/src/components/artifactUploadUtils.js`:
    - Exports `validateVideoUrl(rawUrl, { required = false } = {})` returning `{ valid: boolean, normalized: string, error: string }`.
  - `client/src/components/ArtifactUploadField.jsx`:
    - Props: `{ slot = 'proposal', id, label, badgeText, badgeColor = 'var(--kmutnb-vermilion)', value = '', onChange, apiBase = 'http://localhost:3001/api', authToken = '', year = '2570', disabled = false, resolveUrl, allowExternalLink, children }`.
    - When `slot === 'video'` (or `allowExternalLink === true`), renders 2-mode toggle buttons (`[อัปโหลดไฟล์วิดีโอ (.mp4/.mov)]` vs `[วางลิงก์ YouTube / Google Drive]`) using `.artifact-mode-tabs` and `.artifact-mode-tab` classes.
    - Uses Editorial CSS classes `.artifact-dropzone`, `.artifact-uploaded-card`, `.artifact-upload-progress-box`, `.artifact-upload-error`, `.btn-outline-editorial`, `.form-input`, `.form-label`.
  - `client/src/components/domainCatalog.js`:
    - `DOMAIN_CATALOG[2]` (`engineering_ai`) uses Editorial Cobalt `#1D4ED8` (replacing `#06B6D4`), and `mergeDynamicDomains` fallback accent color uses `#C2410C` (replacing `#06B6D4`).
- **Editorial CSS Token & Class Contract (`Track 2` + `Track 3`):**
  - `Track 3` `client/src/index.css` defines all `:root` variables listed in Global Constraints (`--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--bg-stage`, `--bg-stage-elevated`, `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--ink-on-dark`, `--ink-on-dark-muted`, `--kmutnb-vermilion`, `--kmutnb-vermilion-hover`, `--kmutnb-vermilion-bright`, `--honor-gold`, `--honor-gold-bright`, `--border-hairline`, `--border-dark-hairline`, `--font-display`, `--font-th-display`, `--font-th-body`, `--font-mono`), plus `.btn-outline-editorial`, `.artifact-mode-tabs`, `.artifact-mode-tab`, `.artifact-upload-error`, `.artifact-dropzone`, `.artifact-uploaded-card`, `.artifact-upload-progress-box`.
- **`App.jsx` Static Test Contract (`Track 2` `submissionDossierUtils.test.mjs` <-> `Track 3` `App.jsx`):**
  - Track 3 MUST preserve these symbols/patterns in `client/src/App.jsx` so existing tests in `submissionDossierUtils.test.mjs` pass:
    `hydrateSubmissionFormFromServer`, `isSubmissionDeadlinePassed`, `MAX_PROJECTS_PER_ACCOUNT`, `/submissions/my`, `ผลงานของฉัน`, `เข้าสู่ระบบด้วยอีเมลเพื่อแก้ไขข้อมูล`, `localStorage.removeItem('kmutnb_draft_submission')`, `<fieldset disabled={deadlinePassed && user?.role !== 'ADMIN'}`, `calculateWeightedRubricScore`, `validateRubricWeights`, `/judging/submissions`, `/judging/judges`, `/judging/publish-results`, `/config/rubric`, `/config/categories`, `/config/years`, `dynamicCategories`, `ส่ง POSTER แล้ว`, `sub.myEvaluations?.[targetRound]`, `stage: publishRoundForm.round`, `categories: nextCodes`, `sub.roundSummaries?.[activeSummaryRound]`, `data?.rubricConfig`, `lvl.label || lvl.labelTh`, `descriptionTh: newCategoryForm.description`, `formatCategoryOptionLabel`, `portalTab === 'submission' ? '860px'`, `import ArtifactUploadField from './components/ArtifactUploadField'`, `resolveServerUploadUrl`, `slot="proposal"`, `slot="video"`, `slot="image"`, `slot="poster"`, `slot="presentation"`, `DEFAULT_COMPETITION_LEVELS_2570`, `dynamicLevels`, `hasPrototypeConfirmed`, `/config/levels`, `isRoyalTrophy`, `ถ้วยรางวัล มจพ.`, `activeCompetitionYear`, `judgeDynamicCategories`, `judgeDynamicLevels`, `judgeTotalPrizePool`, `y.isCurrent || y.isActive`, `Number(w.year) <= 2569`, `w.categoryNameTh`, `w.educationLevelNameTh`, `totalAwardCount`, `requiresPrototype: selectedTierRequiresPrototype`, `ประเภทการแข่งขันและถ้วยรางวัล` (and must NOT contain `normalizedCats.some(c => c.code === 'others')`, `year={selectedJudgeYear`, or `dynamicLevels.length * 6`).

---

## Track 1: Backend & Database Guardrails (`server/**`)

### Task 1: Filter `GET /api/winners` & Purge Leaked 2570 Test Records

**Files:**
- Modify: `server/src/modules/winners/winners.controller.ts:1-61`
- Test: `server/tests/winners-announcements.test.ts:36-73,320-423`

**Interfaces:**
- Produces: `GET /api/winners` filters `status === SubmissionStatus.AWARDED` AND `competitionYear: { OR: [{ status: CompetitionStatus.COMPLETED }, { year: { lte: 2569 } }] }`.

- [ ] **Step 1: Write failing test in `server/tests/winners-announcements.test.ts`**

Add a test inside `describe("Winners Hall of Fame & Announcements Modules", ...)` verifying that an `AWARDED` submission in year `2570` while `2570` is `OPEN_FOR_SUBMISSION` is excluded from `GET /api/winners` and `GET /api/winners?year=2570`, and that `KMUTNB-2570-8977` does not appear in `GET /api/winners`:

```ts
  test("GET /api/winners excludes un-published 2570 AWARDED submissions while 2570 is OPEN_FOR_SUBMISSION and excludes KMUTNB-2570-8977", async () => {
    const resAll = await app.handle(new Request("http://localhost/api/winners"));
    const jsonAll: any = await resAll.json();
    expect(jsonAll.data.some((w: any) => w.trackingCode === "KMUTNB-2570-8977")).toBe(false);

    const contestant = await prisma.user.findFirst({ where: { role: Role.CONTESTANT } });
    const year2570 = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    const cat = await prisma.category.findFirst({ where: { code: "agri_food" } });
    const lvl = await prisma.educationLevel.findFirst({ where: { code: "general_public" } });

    const leakedSub = await prisma.submission.create({
      data: {
        trackingCode: `KMUTNB-2570-TEST-${Date.now()}`,
        userId: contestant!.id,
        competitionYearId: year2570!.id,
        categoryId: cat!.id,
        educationLevelId: lvl!.id,
        titleTh: "Unpublished 2570 Leak Test",
        teamName: "LeakTest",
        abstractTh: "Test",
        status: "AWARDED",
      },
    });

    try {
      const res2570 = await app.handle(new Request("http://localhost/api/winners?year=2570"));
      expect(res2570.status).toBe(200);
      const json2570: any = await res2570.json();
      expect(json2570.data.some((w: any) => w.id === leakedSub.id)).toBe(false);
    } finally {
      await prisma.submission.deleteMany({ where: { id: leakedSub.id } });
    }
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd server && bun test tests/winners-announcements.test.ts`
Expected: FAIL because `winners.controller.ts` currently returns any `AWARDED` submission regardless of `competitionYear.status` / `year`.

- [ ] **Step 3: Update `winners.controller.ts`**

Import `CompetitionStatus` from `@prisma/client` in `server/src/modules/winners/winners.controller.ts:3`. Construct `competitionYearWhere`:
```ts
const competitionYearWhere: any = {
  OR: [
    { status: CompetitionStatus.COMPLETED },
    { year: { lte: 2569 } },
  ],
};
if (year && year !== 'all') {
  const yearInt = parseInt(year, 10);
  if (!isNaN(yearInt)) {
    competitionYearWhere.year = yearInt;
  }
}
whereClause.competitionYear = competitionYearWhere;
```
Note: Keep compatibility with `ROUND_3` publish in `server/tests/winners-announcements.test.ts:324-403`, where `POST /api/judging/publish-results` (`stage: "ROUND_3"`) transitions `2570.status` to `CompetitionStatus.COMPLETED`.

- [ ] **Step 4: Run tests to verify pass**

Run: `cd server && bun test tests/winners-announcements.test.ts`
Expected: PASS (all existing `ROUND_3` + masking assertions and the new filter test pass).

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/winners/winners.controller.ts server/tests/winners-announcements.test.ts
git commit -m "fix(server): filter un-published 2570 winners out of GET /api/winners"
```

---

### Task 2: Safe `videoUrl` Validation & `below_higher` `advisorName` Guard

**Files:**
- Modify: `server/src/modules/submissions/dossier-utils.ts:1-60`
- Modify: `server/src/modules/submissions/submissions.controller.ts:1-30,209-265,438-495`
- Test: `server/tests/submissions.test.ts:362-661`

**Interfaces:**
- Produces: `validateVideoUrl(rawUrl: string | null | undefined): { valid: boolean; normalized: string; error?: string }` in `server/src/modules/submissions/dossier-utils.ts`.
- Enforces on `POST /api/submissions` and `PATCH /api/submissions/tracking/:trackingCode/artifacts`:
  - Accepts `""`, `/api/uploads/...`, `/uploads/...`, `https://...`, `http://...`.
  - Rejects `javascript:`, `data:`, `vbscript:`, `file:`, `//...`, and malformed URLs with HTTP `400` and `{ success: false, message: 'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube, Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ' }`.
  - Enforces non-empty `advisorName` on `POST /api/submissions` when `!isDraft && educationLevel.code === 'below_higher'` with HTTP `400` `{ success: false, message: 'ประเภทต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา) กรุณาระบุชื่ออาจารย์ที่ปรึกษาอย่างน้อย 1 ท่าน' }` (checked *after* `hasPrototypeConfirmed` so Prototype assertions remain unchanged).

- [ ] **Step 1: Write failing tests in `server/tests/submissions.test.ts`**

Add tests covering:
1. `POST /api/submissions` with `videoUrl: "javascript:alert(1)"`, `"data:text/html,<script>"`, `"vbscript:msgbox(1)"`, `"file:///etc/passwd"`, `"not a valid url"` -> all return `400`, `success: false`.
2. `POST /api/submissions` with `videoUrl: ""`, `"/api/uploads/files/2570/video/demo.mp4"`, `"/uploads/demo.mp4"`, `"https://youtu.be/dQw4w9WgXcQ"`, `"http://example.com/demo.mp4"` -> accepted (`200` on valid payload).
3. `PATCH /api/submissions/tracking/:trackingCode/artifacts` with `videoUrl: "javascript:alert(1)"` -> returns `400`, `success: false`; with `videoUrl: "https://drive.google.com/file/d/abc123/view"` -> returns `200` and updates `videoUrl`.
4. `POST /api/submissions` with `educationLevel: "below_higher"`, `hasPrototypeConfirmed: true`, `isDraft: false`, `advisorName: ""` -> returns `400` with message containing `"อาจารย์ที่ปรึกษา"`; with `isDraft: true` and `advisorName: ""` -> returns `200`; with `isDraft: false` and `advisorName: "ครูตัวอย่าง ที่ปรึกษา"` -> returns `200`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd server && bun test tests/submissions.test.ts`
Expected: FAIL because `submissions.controller.ts` does not yet validate `videoUrl` schemes or `below_higher` `advisorName`.

- [ ] **Step 3: Implement `validateVideoUrl` in `server/src/modules/submissions/dossier-utils.ts` and enforce both guards in `submissions.controller.ts`**

1. In `server/src/modules/submissions/dossier-utils.ts`, export `validateVideoUrl(rawUrl: string | null | undefined): { valid: boolean; normalized: string; error?: string }`:
   - Trim `rawUrl`; if empty `""`, return `{ valid: true, normalized: '' }`.
   - Reject control chars/whitespace inside URL or protocol-relative `//`, or dangerous prefixes (`/^(?:javascript|data|vbscript|file):/i`).
   - Accept `/api/uploads/...` or `/uploads/...` when `!trimmed.includes('..')`.
   - Parse `http://` / `https://` via `new URL(trimmed)` requiring `parsed.protocol === 'https:' || parsed.protocol === 'http:'` and non-empty `parsed.hostname`.
   - Otherwise return `{ valid: false, normalized: trimmed, error: 'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube, Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ' }`.
2. In `server/src/modules/submissions/submissions.controller.ts`:
   - In `POST /` (after `hasPrototypeConfirmed` check at lines 211–221): enforce `!isDraft && educationLevel.code === 'below_higher' && !String(payload.advisorName || '').trim()` -> `400`.
   - In `POST /` (around line 257): validate `videoUrl = payload.files?.videoUrl || payload.videoUrl || ''` with `validateVideoUrl(videoUrl)` -> if `!valid`, return `400` with `error`.
   - In `PATCH /tracking/:trackingCode/artifacts` (around line 470): if `body.videoUrl !== undefined && body.videoUrl.trim() !== ''`, run `validateVideoUrl(body.videoUrl)` -> if `!valid`, return `400` with `error`.

- [ ] **Step 4: Run tests to verify pass**

Run: `cd server && bun test tests/submissions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/submissions/dossier-utils.ts server/src/modules/submissions/submissions.controller.ts server/tests/submissions.test.ts
git commit -m "feat(server): validate videoUrl schemes and require advisorName for below_higher"
```

---

### Task 3: Full PII Scrubbing & `KMUTNB-2570-8977` Cleanup in `seed.ts`, `submissions.test.ts`, and PostgreSQL

**Files:**
- Modify: `server/prisma/seed.ts:487-516,611-627`
- Modify: `server/tests/submissions.test.ts:167-345`

**Interfaces:**
- Preserves: `maskIdCard` (`5-1601-XXXXX-XX-X` format on 13-digit IDs), `maskPhone`, `maskEmail` contracts in `dossier-utils.ts`.
- Preserves historical `KMUTNB-2569-0002` `teamName: "เขาชื่ออะไร"`, `titleTh`, `titleEn`, and `institution: "คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ"`.

- [ ] **Step 1: Scrub PII & delete `KMUTNB-2570-8977` in `server/prisma/seed.ts`**

1. In `server/prisma/seed.ts:500-509` (`KMUTNB-2569-0002`), keep `teamName: 'เขาชื่ออะไร'`, `titleTh`, `titleEn`, `institution` unchanged, and replace real professor PII (`ผศ.ดร.วัฒนา แก้วมณี`, `5-1601-00029-58-2`, `064-274-9888`, `wattana.k@fte.kmutnb.ac.th`, `wattana.kaewmanee@gmail.com`) with fictional/institutional values:
   - `advisorName: 'อาจารย์ที่ปรึกษา คณะครุศาสตร์อุตสาหกรรม มจพ.'`
   - `members: [{ fullName: 'หัวหน้าทีม เขาชื่ออะไร', role: 'หัวหน้าทีม', idCard: '5-1601-00000-00-0' }]`
   - `primaryCoordName: 'ผู้ประสานงานโครงการ คณะครุศาสตร์อุตสาหกรรม มจพ.'`
   - `primaryCoordIdCard: '5-1601-00000-00-0'`
   - `primaryCoordPhone: '02-555-2000'`
   - `primaryCoordEmail: 'fte-contact@kmutnb.ac.th'`
   - `secondaryCoordName: ''`, `secondaryCoordIdCard: ''`, `secondaryCoordPhone: ''`, `secondaryCoordEmail: ''`
2. In `server/prisma/seed.ts:611-627`, add `'KMUTNB-2570-8977'` to `trackingCode: { in: [...] }` AND also delete any un-published 2570 `AWARDED` test records via `{ competitionYear: { year: 2570, status: { not: CompetitionStatus.COMPLETED } }, status: SubmissionStatus.AWARDED }` so re-seeding removes `KMUTNB-2570-8977` and any 2570 test leaks cleanly from PostgreSQL without embedding test-leak strings in `seed.ts`.

- [ ] **Step 2: Scrub real PII in `server/tests/submissions.test.ts`**

In `server/tests/submissions.test.ts:167-345`:
- Replace `ผศ.ดร.วัฒนา แก้วมณี`, `5-1601-00029-58-2`, `064-274-9888`, `wattana.k@fte.kmutnb.ac.th`, and `wattana.kaewmanee@gmail.com` with synthetic test fixtures (`อ.สมมติ ทดสอบระบบ`, `5-1601-00000-00-1`, `089-000-1234`, `mock-lead@example.ac.th`, `mock-backup@example.ac.th`).
- Update the masking assertions at lines 314-342 to assert the corresponding masked synthetic values (`5-1601-XXXXX-XX-X`, `089-XXX-1234`, `m***@example.ac.th`, `1-1001-XXXXX-XX-X`, `AAXXXXX43`), keeping the exact `maskIdCard` / `maskPhone` / `maskEmail` contract tested.

- [ ] **Step 3: Re-seed PostgreSQL and run full server test suite**

Run:
```bash
cd server && bun run seed && bun test
```
Expected: Seed completes cleanly; `bun test` passes all test files (`0` failures); `KMUTNB-2570-8977` and all real professor PII are absent from PostgreSQL and `server/`.

- [ ] **Step 4: Commit**

```bash
git add server/prisma/seed.ts server/tests/submissions.test.ts
git commit -m "chore(server): scrub PII in seed/tests and purge leaked KMUTNB-2570-8977"
```

---

## Track 2: Design System Spec, Metadata & Client Core (`DESIGN.md`, `index.html`, `vite.config.js`, `favicon.svg`, `client/src/components/*`)

### Task 4: Create `DESIGN.md`, Custom KMUTNB `favicon.svg`, `client/index.html`, and `client/vite.config.js`

**Files:**
- Create: `DESIGN.md`
- Modify: `client/public/favicon.svg`
- Modify: `client/index.html:1-14`
- Modify: `client/vite.config.js:1-16`

**Interfaces:**
- Produces: `DESIGN.md` defining all Editorial Prestige CSS custom properties, typography (`Archivo`, `Anuphan`, `Sarabun`), craft-floor bans, and 5-section Home architecture.
- Produces: `client/vite.config.js` `transformIndexHtml` injecting absolute `https://...` `og:url`, `og:image`, and `twitter:image` from `VITE_SITE_URL` (default `https://technopark.kmutnb.ac.th`) + `VITE_BASE_PATH` (default `/innoawards/`).

- [ ] **Step 1: Write `DESIGN.md` at repository root**

Document:
1. Brand World & Direction (`Architectural National Award Editorial` — KMUTNB Techno Park).
2. Complete Color Palette Tokens (`--bg-canvas: #F8F7F4`, `--bg-surface: #FFFFFF`, `--bg-subtle: #EFECE6`, `--bg-stage: #0E1525`, `--bg-stage-elevated: #162036`, `--ink-primary: #111827`, `--ink-secondary: #374151`, `--ink-muted: #6B7280`, `--ink-on-dark: #F8FAFC`, `--ink-on-dark-muted: #CBD5E1`, `--kmutnb-vermilion: #C2410C`, `--kmutnb-vermilion-hover: #9A3412`, `--kmutnb-vermilion-bright: #EA580C`, `--honor-gold: #9A6B16`, `--honor-gold-bright: #E2B44B`, `--border-hairline: #E5E0D8`, `--border-dark-hairline: rgba(255, 255, 255, 0.14)`).
3. Typography Stack & Rules (`Archivo` `600;700;800`, `Anuphan` `500;600;700`, `Sarabun` `400;500;600;700`; `letter-spacing: 0` on Thai; `tabular-nums` on numbers).
4. Enforced Craft Floor Bans (no neon `#00F5A0`/`#00D9F5`, no glow orbs, no kickers above `<h2>`, no nested cards, no `border-left`/`border-right` > `1px`, no decorative `backdrop-filter`, no gradient text, no `0`-offset box-shadow glow, themed browser surfaces).
5. Section & Modal Architecture (Header <= 6 nav links, 5-Section Home, Editorial Guidelines with 100-pt rubric, Dynamic Hall of Fame, Light Editorial Modals).

- [ ] **Step 2: Replace `client/public/favicon.svg` with KMUTNB Vermilion/Gold geometric emblem**

Replace the purple Vite lightning SVG with a crisp geometric SVG (`viewBox="0 0 64 64"`) using `#0E1525` dark architectural field, `#C2410C` KMUTNB Pradu-Daeng vermilion faceted emblem/arch, and `#E2B44B` honor gold apex accent (zero Gaussian blur filters or Vite branding).

- [ ] **Step 3: Update `client/index.html` and `client/vite.config.js`**

1. In `client/index.html`:
   - Point `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` (Vite resolves relative to `base`).
   - Load Google Fonts: `https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=Archivo:wght@600;700;800&family=Sarabun:wght@400;500;600;700&display=swap` (preconnect + stylesheet).
   - Add `<meta property="og:type" content="website" />`, `<meta property="og:locale" content="th_TH" />`, `<meta property="og:site_name" content="KMUTNB Innovation Awards 2027" />`, `<meta property="og:title" content="KMUTNB Innovation Awards 2027 | โครงการประกวดสิ่งประดิษฐ์และนวัตกรรม มจพ." />`, `<meta property="og:description" content="..." />`, `<meta property="og:url" content="https://technopark.kmutnb.ac.th/innoawards/" />`, `<meta property="og:image" content="https://technopark.kmutnb.ac.th/innoawards/technopark-bg.jpg" />`, `<meta name="twitter:card" content="summary_large_image" />`, `<meta name="twitter:title" ... />`, `<meta name="twitter:description" ... />`, `<meta name="twitter:image" content="https://technopark.kmutnb.ac.th/innoawards/technopark-bg.jpg" />`.
2. In `client/vite.config.js`:
   - Compute normalized `siteOrigin = (process.env.VITE_SITE_URL || 'https://technopark.kmutnb.ac.th').replace(/\/+$/, '')` and `basePath = '/' + (process.env.VITE_BASE_PATH || '/innoawards/').replace(/^\/+|\/+$/g, '') + '/'` (handling `'/'` cleanly as `'/'`).
   - Add a Vite plugin `{ name: 'inject-absolute-og-urls', transformIndexHtml(html) { ... } }` replacing the `og:url`, `og:image`, and `twitter:image` `content="..."` values with `${siteOrigin}${basePath}` and `${siteOrigin}${basePath}technopark-bg.jpg` so built `dist/index.html` always carries exact `https://` absolute OG URLs for LINE/Facebook crawlers.

- [ ] **Step 4: Verify `vite.config.js` syntax and commit**

Run: `cd client && node -e "import('./vite.config.js').then(() => console.log('OK'))"`
Expected: `OK`.

```bash
git add DESIGN.md client/public/favicon.svg client/index.html client/vite.config.js
git commit -m "feat(design): add DESIGN.md, KMUTNB favicon.svg, Editorial fonts, and absolute OG metadata"
```

---

### Task 5: Reconcile `FALLBACK_WINNERS_2569`, Scrub PII, and Harden `submissionDossierUtils.js`

**Files:**
- Modify: `client/src/components/submissionDossierUtils.js:1-499,912-927`
- Test: `client/src/components/submissionDossierUtils.test.mjs:1-175,360-431`

**Interfaces:**
- Produces in `submissionDossierUtils.js`:
  - `export const FALLBACK_WINNERS_2569` (6 canonical 2569 winner items matching `FALLBACK_DOSSIERS['KMUTNB-2569-0001'..'0006']` 1:1).
  - `createInitialSubmissionForm()` includes `round1Status: 'PENDING'`; `hydrateSubmissionFormFromServer(record)` preserves `round1Status: String(record.round1Status || record.rounds?.round1?.status || 'PENDING')`.
  - `export { validateVideoUrl } from './artifactUploadUtils.js'` (or shared implementation).
  - `validateSubmissionStep(form, step, isDraft = false, options = {})`: requires `advisorName` in Step 1 (`!step || step === 1`) when `!isDraft && form?.educationLevel === 'below_higher'`, and checks `validateVideoUrl(form?.videoUrl, { required: true })` in Step 3 (`!step || step === 3`) when `!isDraft`.

- [ ] **Step 1: Write failing tests in `client/src/components/submissionDossierUtils.test.mjs`**

1. Scrub all occurrences of real professor PII (`ผศ.ดร.วัฒนา แก้วมณี`, `5160100029582`, `5-1601-00029-58-2`, `064-274-9888`, `wattana.k@fte.kmutnb.ac.th`, `wattana.kaewmanee@gmail.com`) in `submissionDossierUtils.test.mjs` (including line 29 `'5160100029582'` -> `'1100100234567'` / `'1-1001-00234-56-7'`) and replace with synthetic fixtures (`อ.สมมติ นวัตกรรม`, `5-1601-00000-00-1`, `02-555-2000`, `fte-contact@kmutnb.ac.th`).
2. Update `normalizeStatusDossier` test assertions (`lines 63-76`):
   - `KMUTNB-2569-0002`: `teamName === 'เขาชื่ออะไร'`, `primaryCoordinator.name === 'ผู้ประสานงานโครงการ คณะครุศาสตร์อุตสาหกรรม มจพ.'`, `primaryCoordinator.idCard === '5-1601-XXXXX-XX-X'`.
   - `KMUTNB-2569-0003`: `teamName === 'Lucyne Innovia Lab'`, `category === 'food_agriculture'`, `artifacts.imageUrl === '/growell-poster.jpg'`.
   - `KMUTNB-2569-0004`: `teamName === 'ROAD AI'`, `category === 'social_economy'`, `educationLevel === 'below_higher'`.
   - `KMUTNB-2569-0005`: `teamName === 'GeoWeld'`, `category === 'material'`, `educationLevel === 'higher_and_above'`.
   - `KMUTNB-2569-0006`: `teamName === 'CLARA'`, `category === 'medical_device'`, `educationLevel === 'below_higher'`, `rounds.round3.result === 'รางวัลชมเชย'`.
3. Add test verifying `FALLBACK_WINNERS_2569` has 6 items matching `KMUTNB-2569-0001..0006` 1:1 with `normalizeStatusDossier`, and zero occurrences of `โล่` or real PII; verify `createInitialSubmissionForm().round1Status === 'PENDING'` and `hydrateSubmissionFormFromServer({ round1Status: 'PASSED' }).round1Status === 'PASSED'`.
4. Add test verifying `validateSubmissionStep`:
   - `educationLevel: 'below_higher'`, `advisorName: ''`, `isDraft: false`, Step 1 -> fails with `/อาจารย์ที่ปรึกษา/`.
   - `educationLevel: 'below_higher'`, `advisorName: ''`, `isDraft: true` -> returns `''`.
   - `educationLevel: 'below_higher'`, `advisorName: 'ครูสมมติ ที่ปรึกษา'`, `isDraft: false`, Step 1 -> returns `''`.
   - `videoUrl: 'javascript:alert(1)'`, `isDraft: false`, Step 3 -> fails with invalid video URL Thai error.

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `cd client && node --test src/components/submissionDossierUtils.test.mjs`
Expected: FAIL on missing `FALLBACK_WINNERS_2569`, scrambled `0003..0006`, PII match, and missing `advisorName` / `videoUrl` / `round1Status` checks.

- [ ] **Step 3: Implement updates in `client/src/components/submissionDossierUtils.js`**

1. Scrub `FALLBACK_DOSSIERS['KMUTNB-2569-0002']` (`lines 177-190`) to use institutional/fictional contacts (`หัวหน้าทีม เขาชื่ออะไร`, `ผู้ประสานงานโครงการ คณะครุศาสตร์อุตสาหกรรม มจพ.`, `5-1601-XXXXX-XX-X`, `02-XXX-2000`, `f***@kmutnb.ac.th`, and empty `secondaryCoordinator`) and `advisorName: 'อาจารย์ที่ปรึกษา คณะครุศาสตร์อุตสาหกรรม มจพ.'`.
2. Reconcile `FALLBACK_DOSSIERS['KMUTNB-2569-0003'..'0006']` (`titleTh`, `titleEn`, `abstractTh`, `affiliation`, `primaryCoordinator`, `category`, `educationLevel`, `artifacts`) to match `server/prisma/seed.ts:518-608` (`0003`: `Lucyne Innovia Lab` / `food_agriculture` / `/growell-poster.jpg` / `/Growell.mp4`; `0004`: `ROAD AI` / `social_economy` / `below_higher` / `/road-ai-poster.jpg` / `/road-ai.mp4`; `0005`: `GeoWeld` / `material` / `higher_and_above` / `/geoweld-poster.jpg` / `/geoweld.mp4`; `0006`: `CLARA` / `medical_device` / `below_higher` / `/clara-poster.jpg` / `/clara.mp4`), and supply the exact per-winner metadata (`awardTier`, `awardNameTh`, `awardNameEn`, `awardBadgeText`, `prizeDetails`, `advisorName`, `videoDuration`) for all `KMUTNB-2569-0001..0006` matching `seed.ts:470-609` (with `0002` `advisorName` scrubbed).
3. Export `FALLBACK_WINNERS_2569` derived 1:1 from `FALLBACK_DOSSIERS['KMUTNB-2569-0001'..'0006']` with `id` (`sub-2026-01`..`sub-2026-06`), `year: 2569`, `awardTier`, `awardNameTh`, `awardNameEn`, `awardBadgeText`, `prizeDetails`, `coverImage`, `videoUrl`, `videoDuration`, `institution`, `advisorName`, `abstractTh`.
4. Add `round1Status: 'PENDING'` to `createInitialSubmissionForm()` and `round1Status: String(record.round1Status || record.rounds?.round1?.status || 'PENDING')` to `hydrateSubmissionFormFromServer(record)`.
5. Import and re-export `validateVideoUrl` from `./artifactUploadUtils.js`, enforce `advisorName` when `!isDraft && form?.educationLevel === 'below_higher'` in Step 1 of `validateSubmissionStep`, and enforce `validateVideoUrl(form?.videoUrl, { required: true })` in Step 3.

- [ ] **Step 4: Run `submissionDossierUtils.test.mjs` (unit tests excluding `App.jsx` grep tests if Track 3 isn't done yet, or full file after Track 3)**

Run: `cd client && node --test src/components/submissionDossierUtils.test.mjs`
Note: All unit tests in `submissionDossierUtils.test.mjs` pass (the 5 pre-existing `App.jsx` static checks continue passing against current `App.jsx` and will also pass after Track 3).

- [ ] **Step 5: Commit**

```bash
git add client/src/components/submissionDossierUtils.js client/src/components/submissionDossierUtils.test.mjs
git commit -m "feat(client-core): reconcile 2569 fallback dossiers, scrub PII, enforce advisorName and videoUrl"
```

---

### Task 6: 2-Mode Video Upload/Link (`ArtifactUploadField.jsx` + `artifactUploadUtils.js`) & Editorial `domainCatalog.js`

**Files:**
- Modify: `client/src/components/artifactUploadUtils.js:113-165`
- Modify: `client/src/components/ArtifactUploadField.jsx:1-407`
- Modify: `client/src/components/artifactUpload.test.mjs:1-99`
- Modify: `client/src/components/domainCatalog.js:226-229,498-502`
- Modify: `client/src/components/domainCatalog.test.mjs:26-34`

**Interfaces:**
- Produces in `artifactUploadUtils.js`: `validateVideoUrl(rawUrl, { required = false } = {})` -> `{ valid: boolean, normalized: string, error: string }`.
- Produces in `ArtifactUploadField.jsx`: 2-mode video switcher when `slot === 'video'` (`upload` vs `link`), student-friendly Thai error messages (zero `413 Payload Too Large — Nginx` / `รีสตาร์ทเซิร์ฟเวอร์ Backend` jargon), Editorial CSS classes/tokens.
- Produces in `domainCatalog.js`: `DOMAIN_CATALOG[2].color === '#1D4ED8'` and `mergeDynamicDomains` fallback color `'#C2410C'`.

- [ ] **Step 1: Write failing tests in `artifactUpload.test.mjs` and update color assertion in `domainCatalog.test.mjs`**

1. In `artifactUpload.test.mjs`:
   - Test `validateVideoUrl('')` (`{ valid: true, normalized: '', error: '' }`), `validateVideoUrl('', { required: true })` (`valid: false`), `validateVideoUrl('/api/uploads/files/2570/video/demo.mp4')` (`valid: true`), `validateVideoUrl('/uploads/demo.mp4')` (`valid: true`), `validateVideoUrl('https://youtube.com/watch?v=abc')` (`valid: true`), `validateVideoUrl('javascript:alert(1)')` (`valid: false`), `validateVideoUrl('data:text/html,hi')` (`valid: false`), `validateVideoUrl('vbscript:msgbox(1)')` (`valid: false`), `validateVideoUrl('file:///etc/passwd')` (`valid: false`), `validateVideoUrl('not-a-url')` (`valid: false`).
   - Add source check on `ArtifactUploadField.jsx`: asserts 2-mode video labels (`อัปโหลดไฟล์วิดีโอ` and `วางลิงก์`), `validateVideoUrl`, and `doesNotMatch` DevOps jargon (`Nginx`, `413 Payload Too Large`, `รีสตาร์ทเซิร์ฟเวอร์ Backend`).
2. In `domainCatalog.test.mjs:30-33`: update expected `DOMAIN_CATALOG.map((d) => d.color)` from `['#16A34A', '#E11D48', '#06B6D4', '#059669', '#D97706']` to `['#16A34A', '#E11D48', '#1D4ED8', '#059669', '#D97706']`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd client && node --test src/components/artifactUpload.test.mjs src/components/domainCatalog.test.mjs`
Expected: FAIL because `validateVideoUrl` is not exported yet, `ArtifactUploadField.jsx` still contains Nginx/Backend restart jargon, and `domainCatalog.js` still uses `#06B6D4`.

- [ ] **Step 3: Implement `artifactUploadUtils.js`, `ArtifactUploadField.jsx`, and `domainCatalog.js`**

1. `client/src/components/artifactUploadUtils.js`: export `validateVideoUrl(rawUrl, { required = false } = {})` matching the exact rules in Track 1 Task 2 (`""` allowed unless `required: true`, `/api/uploads/...`, `/uploads/...`, `http://...`, `https://...` accepted; `javascript:`, `data:`, `vbscript:`, `file:`, `//`, malformed strings rejected with Thai message).
2. `client/src/components/ArtifactUploadField.jsx`:
   - Add `allowExternalLink` prop (default `slot === 'video'`).
   - Track `inputMode` (`'upload' | 'link'`), initializing to `'link'` when `allowExternalLink && /^https?:\/\//i.test(String(value || '').trim())`, plus `linkDraft` state synced when `value` changes.
   - Render `.artifact-mode-tabs` with two `.artifact-mode-tab` buttons (`อัปโหลดไฟล์วิดีโอ (.mp4/.mov)` and `วางลิงก์ YouTube / Google Drive`) when `allowExternalLink` is true.
   - In `'link'` mode, render `<input id={id} type="url" className="form-input" ... />`, validate via `validateVideoUrl`, call `onChange(normalized)` when valid, show inline `.artifact-upload-error` when invalid, and provide a clear/open-link action when set.
   - Replace DevOps 413/502/504 error strings with student-friendly Thai messages:
     - `413`: `'ไฟล์มีขนาดใหญ่เกินกว่าที่ระบบรับได้ในครั้งเดียว กรุณาลดขนาดไฟล์หรือใช้ตัวเลือกวางลิงก์ YouTube / Google Drive แทน'`
     - `502` / `504`: `'ระบบอัปโหลดขัดข้องชั่วคราวระหว่างส่งไฟล์ขนาดใหญ่ กรุณาลองใหม่อีกครั้ง หรือวางลิงก์ YouTube / Google Drive แทน'`
   - Replace neon/dark inline colors (`var(--emerald-300)`, `var(--emerald-400)`, `#FDA4AF`, `btn-outline-cyan`) with Editorial Prestige tokens (`var(--kmutnb-vermilion)`, `var(--ink-primary)`, `.btn-outline-editorial`, `.artifact-upload-error`).
3. `client/src/components/domainCatalog.js`: change line 227 `color: '#06B6D4'` -> `'#1D4ED8'` and line 499 fallback `'#06B6D4'` -> `'#C2410C'`.

- [ ] **Step 4: Run tests to verify pass**

Run: `cd client && node --test src/components/artifactUpload.test.mjs src/components/domainCatalog.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/artifactUploadUtils.js client/src/components/ArtifactUploadField.jsx client/src/components/artifactUpload.test.mjs client/src/components/domainCatalog.js client/src/components/domainCatalog.test.mjs
git commit -m "feat(client-core): add 2-mode video input, student-friendly upload errors, and editorial domain colors"
```

---

## Track 3: Frontend Visual Overhaul & WebGL Removal (`client/package.json`, `index.css`, `App.css`, `App.jsx`)

### Task 7: Delete 4 WebGL Files & Remove Unused `three` Dependency

**Files:**
- Delete: `client/src/components/HeroThreeStage.jsx`
- Delete: `client/src/components/heroThreeStageConfig.js`
- Delete: `client/src/components/heroThreeStageConfig.test.mjs`
- Delete: `client/src/components/DomainLivingCardBg.jsx`
- Modify: `client/package.json:12-20`

- [ ] **Step 1: Delete the 4 WebGL files and remove `"three"` from `client/package.json`**

Remove `client/src/components/HeroThreeStage.jsx`, `client/src/components/heroThreeStageConfig.js`, `client/src/components/heroThreeStageConfig.test.mjs`, and `client/src/components/DomainLivingCardBg.jsx`, and remove `"three": "^0.186.1"` from `client/package.json` `dependencies` (keep `canvas-confetti`, `framer-motion`, `lucide-react`, `react`, `react-dom`, `react-dropzone`).

- [ ] **Step 2: Commit**

```bash
git rm client/src/components/HeroThreeStage.jsx client/src/components/heroThreeStageConfig.js client/src/components/heroThreeStageConfig.test.mjs client/src/components/DomainLivingCardBg.jsx
git add client/package.json
git commit -m "chore(client): remove WebGL components and unused three dependency"
```

---

### Task 8: Clean Rewrite of `client/src/index.css` & `client/src/App.css` (Editorial Prestige)

**Files:**
- Modify: `client/src/index.css` (full rewrite)
- Modify: `client/src/App.css` (full rewrite)

**Interfaces:**
- Produces: `:root` Editorial Prestige CSS custom properties matching `DESIGN.md`, plus styling for Header, 5-Section Home (Dark Ceremonial Hero Stage + Real Cinema Video Preview, Architectural Hairline Ledger 3-Tier Grid, Full-Bleed 5-Domain Spread without nested boxes, Dark Cinema Band + 6 Winners, 4-Step Prep + Downloads), Guidelines (sticky sub-nav, 100-pt Rubric progressbars, Section 4 Downloads), Schedule, Announcements, Hall of Fame, Contact, Footer, and Light Editorial Modals (`.modal-overlay`, `.modal-box`, `.modal-close-btn` >= `44×44px`, `.artifact-dropzone`, `.artifact-mode-tabs`, `.artifact-mode-tab`, `.artifact-upload-error`, `.btn-outline-editorial`, `.btn-solid-primary`, `.prototype-confirm-card`, `.royal-toggle-card`, `.admin-list-editor`).

- [ ] **Step 1: Write `client/src/index.css` and `client/src/App.css` enforcing every craft-floor rule**

Ensure strictly:
1. Typography: `--font-display: 'Archivo', 'Anuphan', sans-serif`, `--font-th-display: 'Anuphan', sans-serif`, `--font-th-body: 'Sarabun', sans-serif`, `--font-mono: ui-monospace, SFMono-Regular, Menlo, monospace` (for tracking codes / citizen IDs only — never as costume). `letter-spacing: 0` on all Thai text, `font-variant-numeric: tabular-nums` on `.hud-num`, `.prize-cash-amount`, `.rubric-weight-val`, `.ledger-prize-amount`.
2. Zero prohibited patterns:
   - Zero `#00F5A0`, `#00D9F5`, `/hero-bg.jpg`, `/hero-poster.jpg`, `DM Sans`, `Noto Sans Thai`, `JetBrains Mono`.
   - Zero radial glow orbs (`body::before` removed), zero two-axis `codex-grid-background` linear-gradient backgrounds, zero gradient text (`background-clip: text`), zero decorative `backdrop-filter`, zero `border-left` / `border-right` > `1px`, zero `0`-offset box-shadow glow.
3. Custom browser surfaces: `::selection`, `caret-color: var(--kmutnb-vermilion)`, `:focus-visible` (`outline: 3px solid var(--kmutnb-vermilion); outline-offset: 2px`), custom scrollbar styled with `--bg-subtle` and `--border-hairline`.
4. Responsive `390×844` rules: `html, body, #root { max-width: 100%; overflow-x: clip; }`, all interactive buttons/links/inputs/close buttons `min-height: 44px` (`modal-close-btn` `44×44px`), single-column grids below `900px`, modal max-height & clean scrollable body so CTA buttons remain visible at `1440×900` and usable at `390×844`.
5. `App.css`: rewrite `.levels-grid`, `.level-card`, `.prize-card`, `.prototype-confirm-card`, `.domain-shared-criteria-box`, `.domain-extra-criteria-box`, `.submission-category-helper`, `.admin-list-editor`, `.royal-toggle-card`, and Editorial modal tokens on light `#FFFFFF` / `#F8F7F4` surfaces (replacing all dark sapphire/cyan/emerald rgba rules).

- [ ] **Step 2: Run Impeccable detector on CSS files**

Run: `/Users/macbook-arnon/.gemini/config/skills/impeccable/scripts/impeccable detect --json client/src/index.css client/src/App.css`
Expected: `[]` (`0` findings).

- [ ] **Step 3: Commit**

```bash
git add client/src/index.css client/src/App.css
git commit -m "style(client): rewrite index.css and App.css with Editorial Prestige design system"
```

---

### Task 9: Overhaul `client/src/App.jsx` (Home, Guidelines, Hall of Fame, Footer, Modals, Share, PDPA & Contract Preservation)

**Files:**
- Modify: `client/src/App.jsx`

**Interfaces:**
- Consumes from Track 2 (`submissionDossierUtils.js`, `artifactUploadUtils.js`, `ArtifactUploadField.jsx`, `domainCatalog.js`): `FALLBACK_WINNERS_2569`, `validateVideoUrl`, `ArtifactUploadField` 2-mode video prop, updated `domainCatalog`.
- Preserves 100% of static symbol/pattern contracts asserted by `client/src/components/submissionDossierUtils.test.mjs` (see Cross-Track Interfaces above).

- [ ] **Step 1: Update imports, constants, and `Escape` / overlay / share helpers in `App.jsx`**

1. Remove `HeroThreeStage` and `DomainLivingCardBg` imports (`lines 14-15`), and remove unused 3D state/memos (`isPausedHeroStage`, `hoveredDomainIndex`, `displayedDomainIndex`, `heroStageDomains`) so `oxlint` reports zero unused-variable warnings.
2. Import `FALLBACK_WINNERS_2569` from `./components/submissionDossierUtils` and replace inline `FALLBACK_WINNERS` array (`lines 373-501`) with `const FALLBACK_WINNERS = FALLBACK_WINNERS_2569;` (using `/winner-robot.jpg` or real poster via `getWinnerPosterUrl`, zero `/hero-bg.jpg` or `/hero-poster.jpg`).
3. Update `createEmptyCategoryForm().color` default from `'#06B6D4'` to `'#C2410C'`.
4. Extend the global `Escape` listener (`lines 1640-1680`) to also close `mobileNavOpen` when open (`useEffect` listens when `mobileNavOpen` or any modal is open).
5. Add safe modal overlay click handler `closePortalWithGuard()` that prompts `window.confirm('คุณมีข้อมูลที่กรอกค้างไว้ ต้องการปิดหน้าต่างนี้หรือไม่? (แนะนำให้กดบันทึกแบบร่างก่อน)')` when `portalTab === 'submission' && !subSuccess && Boolean(subForm.titleTh || subForm.abstractTh)`, and attach `onClick` close handlers on `.modal-overlay` of Portal, Status, Winner, Domain Detail, and Judging modals.
6. Add `shareToast` state + `handleShareAwards({ title, text, url })` helper supporting `navigator.share`, LINE Share (`https://social-plugins.line.me/lineit/share?url=...`), and clipboard copy with toast confirmation (`คัดลอกลิงก์แล้ว`).

- [ ] **Step 2: Overhaul Header, Home (5 Sections), Guidelines, Hall of Fame, Schedule, Announcements, Contact, and Footer in `App.jsx`**

1. **Header:** White editorial bar (`#FFFFFF`, 1px hairline border), `/logo-68.png` without jarring white box, 5 concise desktop nav links (`หน้าแรก`, `กติกาและรางวัล`, `กำหนดการ`, `ประกาศผล`, `คลังผลงาน` — `ติดต่อ & ดาวน์โหลด` in Mobile Drawer, Hero, Guidelines, and Footer), right actions (`ตรวจสถานะ`, `เข้าสู่ระบบ`, `สมัครประกวด` in `#C2410C` vermilion). Mobile `390px`: logo + `สมัครประกวด` + `44×44px` hamburger.
2. **Home (5 High-Impact Sections, ZERO kickers/eyebrows above `<h1>`/`<h2>`/`<h3>`):**
   - **Section 1 — Dark Ceremonial Hero Stage (`#0E1525`):** Asymmetric 7:5 split (`hero-grid`). Left: trophy pill bound to `royalTrophyPublished`, single `<h1>` (`KMUTNB INNOVATION AWARDS 2027`) + Thai subtitle, 3 real stats (`255,000 บาท (18 รางวัล)` / `3 ประเภท` / `5 หมวดนวัตกรรม`), Thai countdown (`วัน / ชม. / นาที / วิ`), primary CTA (`สมัครส่งผลงานฟรี`), secondary (`ดาวน์โหลดคู่มือและแบบฟอร์ม` + `แชร์ให้ทีม / อาจารย์`), plus 1-row latest announcement bar linking to `#/announcements`. Right: **Real Stage Cinema Preview** showing `/highlight-2569.mp4` with poster `/technopark-bg.jpg` (clickable 1-click full modal playback, zero duplicate text or fake buttons).
   - **Section 2 — 3 ประเภทการแข่งขัน & สิทธิ์ชิงรางวัล (Light Editorial Hairline Ledger `#FFFFFF`/`#F8F7F4`):** 3-column architectural ledger rendered from `dynamicLevels` (`บุคคลทั่วไป 105,000 ฿`, `อุดมศึกษา 75,000 ฿`, `ต่ำกว่าอุดมศึกษา มัธยม/ปวช./ปวส. 75,000 ฿`), clearly highlighting **นักเรียนมัธยม/อาชีวะสมัครได้** and **ทุกประเภทต้องมีชิ้นงานต้นแบบ (Prototype)**.
   - **Section 3 — 5 หมวดนวัตกรรมเป้าหมาย (Full-Bleed Editorial Photo Spread):** Rendered from `activeDomains` with full-bleed background photo + single bottom gradient scrim + `<h3>` heading + summary + action button (zero nested cards, zero WebGL, zero kickers above `<h2>`), clicking opens Light Editorial **Domain Detail Modal** (preserving Shared Criteria + Example Works + Overlap Hint + Conditional Extra Criteria + Past Winners).
   - **Section 4 — Dark Ceremonial Cinema Band (`#0E1525`):** `renderEventHighlightShowcase` + all **6 real 2569 winners** rendered from `(winners.length > 0 ? winners : FALLBACK_WINNERS).slice(0, 6)` (decoupled from Hall of Fame `filteredWinners`, zero `KMUTNB-2570-8977` / broken `/winner-solar.jpg`), clean poster overlays (title + play button only).
   - **Section 5 — เตรียมความพร้อม 4 ขั้นตอน (`01–04`):** Sequential `01–04` steps (no `.badge-checklist` kicker above heading) with direct download links for `Proposal_Template_2570.docx` and `KMUTNB_Innovation_Awards_2027_Guidelines.pdf` (using `getAssetUrl(...)`) in step 02 and closing `"สมัครส่งผลงาน"` CTA.
3. **All Views (`Guidelines`, `Schedule`, `Announcements`, `Hall of Fame`, `Contact`) & Craft-Floor Token Migration:**
   - Remove `.badge-tag` / `.badge-checklist` kickers above ALL headings (`<h1>`/`<h2>`/`<h3>`) across every view and modal.
   - Migrate ALL views and modals off legacy CSS vars/classes (`--emerald-*`, `--cyan-*`, `--gold-300/400`, `--text-primary/secondary/muted`, `--bg-base/card`, `--border-subtle/medium/cyan/gold`, `btn-outline-cyan`, `#0F172A` `<option>` backgrounds, and low-contrast `#FDE68A`/`#6EE7B7`/`#FDA4AF` alert colors) onto Editorial Prestige light/dark tokens and `.btn-outline-editorial`.
   - **Guidelines (`#/guidelines`):** Light Editorial canvas, sticky sub-nav, **Section 4 (`#standards`)** adds direct download buttons (`Proposal_Template_2570.docx`, `KMUTNB_Innovation_Awards_2027_Guidelines.pdf`), and **Section 5 (`#criteria`)** replaces `"Coming Soon"` with real 100-point rubric list driven by `rubricCriteria` (`DEFAULT_RUBRIC_CRITERIA` / API `rubricConfig`), each item with `role="progressbar"` (`aria-valuenow`, `aria-valuemin={0}`, `aria-valuemax={100}`).
   - **Hall of Fame (`#/halloffame`):** Year filter dynamically lists only years present in `(winners.length > 0 ? winners : FALLBACK_WINNERS)` (removes empty `2567`, `2566`); Category filter offers the 5 main Thai domains (`activeDomains`), matching `w.category === selectedDomain` OR `domain.relatedCategoryIds.includes(w.category)`.
   - **Footer:** Dark `#0E1525` close, remove fake `"128,686+ เข้าชม"`, update copyright to `© 2570 (2027) อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ`, keep official contacts & downloads.

- [ ] **Step 3: Fix Auth/Submission Modals, Zero Fake Success/Status, Pre-fill, PDPA, and Contract Preservation in `App.jsx`**

1. **Auth Modal:** Add clear `<h2 id="portal-modal-title">` heading, `44×44px` `.modal-close-btn` that never overlaps content, replace long orange checklist card with 1-line reassurance (*"สมัครฟรี • บันทึกแบบร่างกลับมาแก้ไขได้ถึง 28 ก.พ. 2570"*), ensure `"สร้างบัญชีและดำเนินการต่อ"` fits cleanly at `1440×900`.
2. **Zero Fake Success / Zero Fake Status:**
   - In `handleSubmission`: delete both `mockCode = KMUTNB-2570-...` fallback branches (`lines 1990-1998`) and show an honest Thai error via `setSubError(...)`.
   - In `executeStatusSearch`: delete the entire `else if (qUpper.startsWith('KMUTNB-2570-') || qUpper.startsWith('KMUTNB-2569-'))` fabricated `SUBMITTED` fallback branch (`lines 2037-2043`) so any unknown tracking code returns the real 404 Thai error.
3. **Step 1–3 Friction & PDPA Hygiene:**
   - Add a `prefillSubmissionFromUser(prev, userObj)` helper that fills only empty fields (`affiliation`, `members[0].fullName`, `primaryCoordinator.name/phone/email`) when starting a new submission (`+ สร้างโครงการใหม่`), registering, logging in, or when `fetchMySubmissions` returns `[]` — never overwriting a restored `localStorage` draft or an existing `subForm.id`.
   - Update `advisorName` label in Step 1 to mark `*` required when `subForm.educationLevel === 'below_higher'`.
   - Scrub ALL real PII placeholders in `App.jsx` (`lines 5011..5305`) to synthetic/institutional placeholders (`เช่น นายสมชาย นวัตกรรม`, `1-1000-00000-00-0`, `02-555-2000`, `team@example.ac.th`) and add PDPA purpose notice under citizen ID inputs in Step 2.
   - Collapse secondary coordinator behind `"+ เพิ่มผู้ประสานงานสำรอง (ถ้ามี)"` toggle (auto-expanded when `subForm.secondaryCoordinator?.name` is non-empty).
   - Step 3: add direct `Proposal_Template_2570.docx` download link beside `slot="proposal"`, use 2-mode `ArtifactUploadField slot="video"`, remove the 3 stock photo buttons (`ภาพหุ่นยนต์/AI`, `ภาพห้องปฏิบัติการ`, `ภาพทีมวิจัย`) from `slot="image"`, and hide Round 2 uploads (`slot="poster"`, `slot="presentation"`) initially unless `(subForm.round1Status === 'PASSED' || ['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(subForm.status) || Boolean(subForm.posterUrl) || Boolean(subForm.presentationUrl))` (while Status Dossier retains both slots for late uploads).
4. **Winner Modal:** Add Share buttons (Web Share / LINE / Copy Link toast) alongside video playback.
5. **Judging/Admin, Status, Domain Modals:** Complete Light Editorial Prestige styling (`#FFFFFF` / `#F8F7F4` surfaces, `#111827` / `#374151` ink, `#C2410C` / `#9A6B16` accents, zero `#0F172A` `<option>` backgrounds or `btn-outline-cyan`) while preserving every symbol asserted in `submissionDossierUtils.test.mjs`.

- [ ] **Step 4: Run client tests, lint, build, and Impeccable detector**

Run:
```bash
cd client && node --test src/components/*.test.mjs && npm run lint && npm run build
/Users/macbook-arnon/.gemini/config/skills/impeccable/scripts/impeccable detect --json client/src
```
Expected: All `node --test` suites pass (`0` failures), `oxlint` passes (`0` errors), `vite build` succeeds, `impeccable detect --json client/src` outputs `[]` (`0` findings).

- [ ] **Step 5: Commit**

```bash
git add client/src/App.jsx
git commit -m "feat(client): overhaul App.jsx to National Editorial Prestige and fix conversion/PDPA/data integrity"
```

---

## Track 4: Final Verification Gate (After Tracks 1–3 Complete)

### Task 10: End-to-End Test, Security/PII Audit, Live API & Responsive Browser QA

**Files:** Read-only verification across `server/`, `client/`, PostgreSQL, and built `client/dist/`.

- [ ] **Step 1: Run all server and client automated test suites, lint, and production build**

```bash
cd /Users/macbook-arnon/Projects/innoaward/server && bun test
cd /Users/macbook-arnon/Projects/innoaward/client && node --test src/components/*.test.mjs && npm run lint && npm run build
```
Expected: All Bun and Node tests pass (`0` failures), `npm run lint` passes, `npm run build` succeeds.

- [ ] **Step 2: Run Impeccable detector & verify `0` findings**

```bash
/Users/macbook-arnon/.gemini/config/skills/impeccable/scripts/impeccable detect --json /Users/macbook-arnon/Projects/innoaward/client/src
```
Expected: `[]` (`0` findings).

- [ ] **Step 3: Run PII, forbidden-token, and built OG metadata audit**

```bash
rg -n "วัฒนา|5160100029582|5-1601-00029|064-274|wattana|SolarSmart|winner-solar|hero-bg|hero-poster|00F5A0|00D9F5|128,686|Coming Soon" server/ client/src/ client/index.html
rg -n "btn-outline-cyan|--emerald-|--cyan-|#0F172A" client/src/
rg -n "โล่" server/src/ server/prisma/ client/src/App.jsx client/src/index.css client/src/App.css client/src/components/domainCatalog.js client/src/components/submissionDossierUtils.js client/src/components/ArtifactUploadField.jsx
rg -n 'og:url|og:image|twitter:image' client/dist/index.html
```
Expected:
- First, second, and third `rg` commands return zero matches (exit code 1). (Note: `KMUTNB-2570-8977` only appears in `seed.ts`'s cleanup `deleteMany` and negative assertions in `winners-announcements.test.ts` — verify `rg -n "KMUTNB-2570-8977" client/ server/src/` returns zero matches.)
- Fourth `rg` shows absolute `https://technopark.kmutnb.ac.th/innoawards/` and `https://technopark.kmutnb.ac.th/innoawards/technopark-bg.jpg` in `client/dist/index.html`.

- [ ] **Step 4: Verify PostgreSQL & Live API endpoints**

Start server (or verify running server) and check:
- `GET /api/winners` returns `6` items (`2569` only), zero `KMUTNB-2570-8977`.
- `GET /api/config` returns `year: 2570`, `royalTrophyPublished: false`, `3` levels (`255,000` total), `5` categories, `sharedCriteria`, and `rubricConfig`.
- `GET /api/submissions/status/KMUTNB-2569-0002` returns masked `5-1601-XXXXX-XX-X` and scrubbed institutional coordinator.
- `POST /api/submissions` rejects `javascript:alert(1)` (`400`) and rejects `below_higher` final submit without `advisorName` (`400`).

- [ ] **Step 5: Desktop (`1440×900`) & Mobile (`390×844`) Playwright/Browser QA**

Verify rendered application across Home, Guidelines (`#criteria` 100-pt rubric), Hall of Fame (year/category filters), Auth/Submission Modal (Step 1–3, 2-mode video toggle, `Proposal_Template_2570.docx`, PDPA notice, zero fake success), Status Modal, Domain Detail Modal, and Winner Modal:
- `document.documentElement.scrollWidth <= window.innerWidth` at both `1440×900` and `390×844` (`0px` horizontal overflow).
- All interactive controls & modal close buttons `>= 44×44px` on mobile.
- Zero console errors, zero 404 image/video requests, and visually confirmed Editorial Prestige contrast & typography.

---

## Self-Review Checklist (Completed)

1. **Spec Coverage:** Every requirement from Spec Sections 1–6 (Direction Contract, Editorial Prestige tokens, Archivo/Anuphan/Sarabun typography, craft-floor bans, WebGL removal, Header/Home 5 sections/Guidelines Section 5 rubric + Section 4 downloads/Hall of Fame/Footer, Server winners filter + DB purge + `videoUrl` safety + `below_higher` `advisorName` + `maskIdCard` preservation + Full PII scrubbing, Auth/Submission/Status modal fixes + zero fake success/status + pre-fill + PDPA + 2-mode video + collapsible secondary coord + hidden Round 2 uploads, custom `favicon.svg` + absolute OG URLs via `vite.config.js` + share helper + Mobile 390px QA) maps 1:1 to Tasks 1–10.
2. **Disjoint Ownership:** Track 1 (`server/**` + DB), Track 2 (`DESIGN.md`, `favicon.svg`, `index.html`, `vite.config.js`, `client/src/components/*`), Track 3 (`client/package.json`, `index.css`, `App.css`, `App.jsx`, delete 4 WebGL files) have zero file overlaps.
3. **Interface Consistency:** Exact route (`PATCH /api/submissions/tracking/:trackingCode/artifacts`), exact export names (`FALLBACK_WINNERS_2569`, `validateVideoUrl`), exact `ArtifactUploadField` props & CSS classes, and all 5 `App.jsx` static test assertions in `submissionDossierUtils.test.mjs` verified against real code.
4. **Review Focus:** All 5 uncovered failure modes documented in `## Review Focus` and pinned to specific task tests.
5. **Proportions:** Concise, actionable, no full-file code dumps.
