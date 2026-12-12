# Year-Scoped Royal Trophy Visibility Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide all references to the Royal Trophy and HRH Princess Maha Chakri Sirindhorn (`ถ้วยพระราชทานฯ`, `สมเด็จพระกนิษฐาธิราชเจ้า...`, `Royal Trophy`) from year 2570 public UI, 3D WebGL stage, static metadata/PDF, and public API responses by replacing them with `"ถ้วยรางวัลเกียรติยศ"` (`Honorary Trophy`) while preserving canonical DB records and 2569 historical archives, and exposing a 1-click Admin toggle (`royalTrophyPublished`) per competition year.

**Architecture:** Add `royalTrophyPublished Boolean @default(false)` on `CompetitionYear` (`2570 = false`, `2569..2566 = true`, new rollover years default `false`). Canonical `isRoyalTrophy` flags and original text stay intact in PostgreSQL so read-time masking helpers strip/replace Royal Trophy mentions across `/api/config`, `/api/masters/*`, `/api/announcements`, `/api/news`, `/api/winners`, and `formatDossierResponse`. On the frontend, fail-closed `false` defaults prevent any flash before hydration, `HeroThreeStage` accepts `royalTrophyPublished` to swap all 3 glass textures live, and Admin Setup Tab Section 0 toggles `PATCH /api/config/royal-trophy`.

**Tech Stack:** Bun, ElysiaJS, Prisma 6 + PostgreSQL, React 19 + Vite 8 + Three.js, TPPdfCraft MCP, `bun test`, `node --test`, `oxlint`.

**Spec:** [2026-12-12-royal-trophy-visibility-toggle-design.md](file:///Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-12-royal-trophy-visibility-toggle-design.md)

## Global Constraints

- Mask ONLY years where `royalTrophyPublished === false` (default for 2570 and future rollover years); preserve 2566–2569 historical winners, Hall of Fame (`#/halloffame`), 2569 highlight reel records, and 2569 announcements untouched (`royalTrophyPublished = true`).
- Use `"ถ้วยรางวัลเกียรติยศ"` (`Honorary Trophy`) as the temporary label for the top tier (`general_public`) when `royalTrophyPublished === false`, while keeping `ถ้วยรางวัล มจพ.` on `higher_education` and `below_higher` and total prize pool `255,000 THB` (18 awards).
- Zero-leak requirement: when `royalTrophyPublished === false`, NO public API JSON response (`config`, `masters`, `announcements`, `news`, `winners`, `submissions`), NO 3D glass texture, NO Home UI, NO `index.html`, and NO 2027 PDF guideline may contain `ถ้วยพระราชทาน`, `พระเทพ`, `สมเด็จพระกนิษฐา`, `กรมสมเด็จ`, `สยามบรมราชกุมารี`, or `Royal Trophy` for year 2570.
- Preserve canonical DB data (`isRoyalTrophy: true` and canonical strings) during awarding/publishing so flipping `royalTrophyPublished = true` immediately restores full Royal Trophy copy everywhere without rewriting DB rows.
- Maintain Year-State Isolation in `App.jsx`: inspecting or toggling year `2569` or `2571` in Judge/Admin must never flip public `royalTrophyPublished` for year `2570`.
- Never mention plaques (`โล่`) anywhere in added/edited strings.

## Review Focus

1. **Public `/api/masters/*` leak:** `GET /api/masters/years`, `/api/masters/years/:year/levels`, and `/api/masters/years/:year/categories` must mask `grandPrize`, `trophyTitleTh`, `trophyShortTh`, `prizeBreakdown[].honorTextTh`, and `prizeSummary` when `royalTrophyPublished === false` (tested in Task 2).
2. **Read-time masking vs. canonical DB preservation:** Awarding Round 3 or publishing Round 3 announcements stores canonical strings while `formatDossierResponse` and `/api/announcements` mask at read time so toggling `royalTrophyPublished` `false -> true` restores full Royal Trophy text immediately (tested in Task 2).
3. **All 3 WebGL textures in `HeroThreeStage.jsx`:** `createOverviewGlassTexture`, `createSpotlightSubCardTexture` (`KMUTNB INNOVATION AWARD` vs `THE ROYAL INNOVATION AWARD`), and `createBreakthroughGlassTexture` must all honor `royalTrophyPublished` and refresh cleanly on prop change without remounting WebGL (tested in Task 3).
4. **Home 2569 highlight chapter chip & metric card on 2570 Home Page:** `EVENT_HIGHLIGHT_HYPE_CHAPTERS` `'👑 ถ้วยพระราชทานฯ & 2570'` and Home Page un-scoped highlight headline/metric card must mask when `!royalTrophyPublished` while `#/halloffame` 2569 archives stay untouched (verified in Task 4).
5. **Static 2027 PDF Guidelines (`KMUTNB_Innovation_Awards_2027_Guidelines.pdf`):** Must remove `Royal Trophy of HRH Princess Maha Chakri Sirindhorn` and sync 2570 facts (`Honorary Trophy & KMUTNB Trophy`, `255,000 THB`, 3 tiers, 5 domains without Others, Mandatory Prototype) using TPPdfCraft MCP with visual verification (verified in Task 5).

---

## File Structure Map

| File | Responsibility |
|------|----------------|
| `server/prisma/schema.prisma` | Add `royalTrophyPublished Boolean @default(false)` on `CompetitionYear`. |
| `server/prisma/seed.ts` | Seed `2570` with `royalTrophyPublished: false`, `2569..2566` with `royalTrophyPublished: true`. |
| `server/src/modules/config/competition-defaults.ts` | Add `HONORARY_TROPHY_TITLE_TH`, `HONORARY_TROPHY_SHORT_TH`, `maskRoyalTrophyText`, `resolvePublicTrophyFields`, `maskPrizeBreakdown`. |
| `server/tests/royal-trophy-masking.test.ts` | Unit tests for `maskRoyalTrophyText`, `resolvePublicTrophyFields`, `maskPrizeBreakdown`. |
| `server/src/modules/config/config.controller.ts` | Expose `event.royalTrophyPublished`, mask config fields, add `PATCH /api/config/royal-trophy`, default rollover years to `false`. |
| `server/src/modules/masters/masters.controller.ts` | Mask `years`, `levels`, `categories` outputs when `royalTrophyPublished === false`. |
| `server/src/modules/announcements/announcements.controller.ts` | Mask `title`, `abstract`/`summary`, `content`, `roster[].awardTierText` when `!a.competitionYear.royalTrophyPublished`. |
| `server/src/modules/winners/winners.controller.ts` | Mask winner award fields when `!w.competitionYear.royalTrophyPublished`. |
| `server/src/modules/submissions/dossier-utils.ts` | Mask `trophyTitleTh`, `trophyShortTh`, `round3Result`, `awardNameTh`, `feedback` in `normalizeSubmissionDossier` / `formatDossierResponse` when `!royalTrophyPublished`. |
| `server/tests/masters.test.ts` & `server/tests/winners-announcements.test.ts` | Integration tests for hidden 2570 defaults, zero leaks on `/api/config`, `/api/masters/*`, `/api/announcements`, `/api/winners`, `/api/submissions`, and `PATCH /api/config/royal-trophy` toggle restoration. |
| `client/index.html` | Replace Royal Trophy text in `<meta name="description">` with `ถ้วยรางวัลเกียรติยศ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท`. |
| `client/src/components/submissionDossierUtils.js` & `.test.mjs` | Fail-closed `DEFAULT_COMPETITION_LEVELS_2570` using `ถ้วยรางวัลเกียรติยศ` until API loads. |
| `client/src/components/HeroThreeStage.jsx` & `heroThreeStageConfig.test.mjs` | Add `royalTrophyPublished = false` prop, update all 3 canvas glass textures (`createOverviewGlassTexture`, `createSpotlightSubCardTexture`, `createBreakthroughGlassTexture`) with live texture refresh. |
| `client/src/App.jsx` & `client/src/App.css` | Add `royalTrophyPublished` & `judgeRoyalTrophyPublished` states, mask all 2570 UI/highlight copy when false, add Admin Setup Tab Section 0 1-click toggle calling `PATCH /api/config/royal-trophy`. |
| `client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf` | Update PDF via TPPdfCraft MCP tools to remove Princess/Royal Trophy mention and sync 2570 rules. |

---

### Task 1: Schema, Seed & Server Masking Helpers (Backend)

**Files:**
- Modify: `server/prisma/schema.prisma:59-85`
- Modify: `server/prisma/seed.ts:154-215`
- Modify: `server/src/modules/config/competition-defaults.ts:38-180`
- Test: `server/tests/royal-trophy-masking.test.ts` (create)

**Interfaces:**
- Produces (exported from `server/src/modules/config/competition-defaults.ts`):
  - `HONORARY_TROPHY_TITLE_TH = 'ถ้วยรางวัลเกียรติยศ'`
  - `HONORARY_TROPHY_SHORT_TH = 'ถ้วยรางวัลเกียรติยศ'`
  - `maskRoyalTrophyText(text: string | null | undefined, royalTrophyPublished: boolean): string`
  - `resolvePublicTrophyFields(params: { isRoyalTrophy: boolean; royalTrophyPublished: boolean; trophyTitleTh?: string | null; trophyShortTh?: string | null }): { trophyTitleTh: string; trophyShortTh: string }`
  - `maskPrizeBreakdown(rawBreakdown: unknown, royalTrophyPublished: boolean): Record<string, unknown>[]`

- [ ] **Step 1: Write failing unit tests in `server/tests/royal-trophy-masking.test.ts`**
  - Verify `maskRoyalTrophyText` returns exact input when `published = true`, and strips/replaces all variants (`ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี`, `ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดา ฯ สยามบรมราชกุมารี`, `ถ้วยพระราชทานฯ`, `ถ้วยพระราชทาน`, `Royal Trophy`) when `published = false` with zero occurrences of forbidden substrings (`ถ้วยพระราชทาน`, `พระเทพ`, `สมเด็จพระกนิษฐา`, `กรมสมเด็จ`, `สยามบรมราชกุมารี`, `Royal Trophy`, `โล่`).
  - Verify `resolvePublicTrophyFields` returns `ถ้วยรางวัลเกียรติยศ` when `isRoyalTrophy && !royalTrophyPublished`, canonical `ROYAL_TROPHY_*` when `isRoyalTrophy && royalTrophyPublished`, and `KMUTNB_TROPHY_*` when `!isRoyalTrophy`.
  - Verify `maskPrizeBreakdown` masks `honorTextTh` only when `!royalTrophyPublished`.
- [ ] **Step 2: Run `cd server && bun test tests/royal-trophy-masking.test.ts` and verify FAIL**
- [ ] **Step 3: Add `royalTrophyPublished Boolean @default(false)` to `CompetitionYear` in `server/prisma/schema.prisma` and apply non-destructively via `cd server && bunx prisma db push && bunx prisma generate`**
- [ ] **Step 4: Implement constants and helpers in `server/src/modules/config/competition-defaults.ts` and update `server/prisma/seed.ts` (`2570: false`, `2569..2566: true`), then run `cd server && bun run seed`**
- [ ] **Step 5: Run `cd server && bun test tests/royal-trophy-masking.test.ts` and verify PASS**

---

### Task 2: Read-Time Masking Across All Public Endpoints & Admin Toggle API (Backend)

**Files:**
- Modify: `server/src/modules/config/config.controller.ts`
- Modify: `server/src/modules/masters/masters.controller.ts`
- Modify: `server/src/modules/announcements/announcements.controller.ts`
- Modify: `server/src/modules/winners/winners.controller.ts`
- Modify: `server/src/modules/submissions/dossier-utils.ts`
- Test: `server/tests/masters.test.ts`, `server/tests/winners-announcements.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/config?year=<int>`: includes `event.royalTrophyPublished: boolean`; masks `event.grandPrize`, `educationLevels[].trophyTitleTh`, `trophyShortTh`, `prizeBreakdown[].honorTextTh`, and `prizes[].title` when `!royalTrophyPublished`.
  - `PATCH /api/config/royal-trophy`: Admin-only (`401`/`403`/`404`), body `{ year?: number, royalTrophyPublished: boolean }`, returns `{ success: true, message, year, royalTrophyPublished }`.
  - `POST /api/config/years`: sets `royalTrophyPublished: false` on newly created/cloned years.
  - All `/api/masters/*`, `/api/announcements`, `/api/news`, `/api/announcements/:id`, `/api/winners`, and `formatDossierResponse` mask Royal Trophy text when `competitionYear.royalTrophyPublished === false`.

- [ ] **Step 1: Add/update tests in `server/tests/masters.test.ts` and `server/tests/winners-announcements.test.ts`**
  - Assert default 2570 `GET /api/config`, `GET /api/masters/years`, `GET /api/masters/years/2570/levels`, `GET /api/masters/years/2570/categories`, `GET /api/announcements`, and `GET /api/news` contain `royalTrophyPublished: false`, `"ถ้วยรางวัลเกียรติยศ"`, and ZERO occurrences of `ถ้วยพระราชทาน`/`พระเทพ`/`สมเด็จพระกนิษฐา`/`Royal Trophy` in 2570 entries, while 2569 winners & 2569 announcement retain `ถ้วยพระราชทานฯ`.
  - Assert `PATCH /api/config/royal-trophy` rejects `401`/`403`, toggles a test/2570 year `false -> true -> false` cleanly, restores `ถ้วยพระราชทานฯ` across `/api/config`, `/api/masters/*`, `/api/announcements`, and `formatDossierResponse` when `true`, and re-masks when `false`.
  - Assert `POST /api/config/years` creates future year with `royalTrophyPublished: false` even when cloning from 2569 (`true`).
- [ ] **Step 2: Run `cd server && bun test` to confirm new tests fail**
- [ ] **Step 3: Implement masking & `PATCH /api/config/royal-trophy` in `config.controller.ts`, `masters.controller.ts`, `announcements.controller.ts`, `winners.controller.ts`, and `dossier-utils.ts`**
  - Verify `submissions.controller.ts` and `judging.controller.ts` still write canonical DB fields when awarding/publishing Round 3 so toggling `royalTrophyPublished = true` later restores full copy automatically.
- [ ] **Step 4: Run `cd server && bun test` and verify 100% PASS**

---

### Task 3: Frontend Fail-Closed Defaults, `index.html`, & 3D WebGL Glass Textures (Frontend)

**Files:**
- Modify: `client/index.html:7`
- Modify: `client/src/components/submissionDossierUtils.js:26-166`
- Modify: `client/src/components/submissionDossierUtils.test.mjs`
- Modify: `client/src/components/HeroThreeStage.jsx:175-576,720-1280`
- Modify: `client/src/components/heroThreeStageConfig.test.mjs:288-315`

- [ ] **Step 1: Update tests in `submissionDossierUtils.test.mjs` & `heroThreeStageConfig.test.mjs`**
  - `submissionDossierUtils.test.mjs`: assert `DEFAULT_COMPETITION_LEVELS_2570` general_public defaults to `trophyShortTh === 'ถ้วยรางวัลเกียรติยศ'` and `trophyTitleTh === 'ถ้วยรางวัลเกียรติยศ'` (fail-closed) while preserving `isRoyalTrophy === true` and `totalPrizeAmount === 105000`.
  - `heroThreeStageConfig.test.mjs`: assert `HeroThreeStage.jsx` supports `royalTrophyPublished = false` default, includes both hidden strings (`ถ้วยรางวัลเกียรติยศ & ถ้วย มจพ.`, `KMUTNB INNOVATION AWARD`, `ชิงถ้วยรางวัลเกียรติยศ ถ้วยรางวัล มจพ.`) and published strings (`ถ้วยพระราชทานฯ & ถ้วย มจพ.`, `THE ROYAL INNOVATION AWARD`), and has zero `โล่`.
- [ ] **Step 2: Update `client/index.html` `<meta name="description">` and `DEFAULT_COMPETITION_LEVELS_2570` in `submissionDossierUtils.js`**
- [ ] **Step 3: Add `royalTrophyPublished = false` prop to `HeroThreeStage.jsx`, parameterize `createOverviewGlassTexture`, `createSpotlightSubCardTexture`, and `createBreakthroughGlassTexture`, and add a `useEffect` that disposes and regenerates those 3 textures when `royalTrophyPublished` changes without tearing down the WebGLRenderer**
- [ ] **Step 4: Run `cd client && node --test src/components/*.test.mjs` and verify PASS**

---

### Task 4: Frontend `App.jsx` Public Masking + Admin 1-Click Toggle Card (Frontend)

**Files:**
- Modify: `client/src/App.jsx`
- Modify: `client/src/App.css`

- [ ] **Step 1: Add fail-closed `royalTrophyPublished` (`false`) & `judgeRoyalTrophyPublished` (`false`) state in `App.jsx`**
  - Hydrate in `fetchConfigForYear` (updating `judgeRoyalTrophyPublished` always and `royalTrophyPublished` ONLY when `isPublicActiveYear === true`; reset in `handleLogout`).
- [ ] **Step 2: Update all 2570 public & judge UI strings in `App.jsx` to honor `royalTrophyPublished` / `judgeRoyalTrophyPublished`**
  - Hero badge (`ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.` vs full Royal Trophy title), `<HeroThreeStage royalTrophyPublished={royalTrophyPublished} />`, Home Page 2569 highlight chapter chip (`👑 ไฮไลท์เกียรติยศ & 2570` when hidden), Home Page highlight title/metric card when `!royalTrophyPublished`, Guidelines Section 3 prize intro, Schedule Milestone 6, Submission Step 1 dropdown fallback, fallback `ANNOUNCEMENTS` 2570 item, and Judge/Admin level/award strings (while leaving `#/halloffame` 2569 archives untouched).
- [ ] **Step 3: Add Section 0: สถานะการเผยแพร่ชื่อถ้วยพระราชทานฯ ประจำปี `{selectedJudgeYear}` in Admin Setup Tab (`judgingTab === 'setup'`)**
  - Checkbox + status pill (`🔒 ซ่อนไว้ชั่วคราว — แสดงเป็น "ถ้วยรางวัลเกียรติยศ"` vs `👑 เผยแพร่สู่สาธารณะแล้ว`) + Save button calling `PATCH ${API_BASE}/config/royal-trophy`, refreshing `fetchConfigForYear(selectedJudgeYear)` and `fetchAnnouncements()` (or `/api/announcements`) on success.
- [ ] **Step 4: Run `cd client && npm run lint && node --test src/components/*.test.mjs && npm run build` and verify PASS**

---

### Task 5: Update Static 2027 Guidelines PDF via TPPdfCraft (`pdf-updater`)

**Files:**
- Modify: `client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf`

- [ ] **Step 1: Read `/Users/macbook-arnon/.gemini/config/plugins/tppdfcraft/skills/tppdfcraft/SKILL.md` and back up original PDF to `<appDataDir>/brain/a3de4a01-156f-44a5-adb5-ef55206c4d55/scratch/KMUTNB_Innovation_Awards_2027_Guidelines.pdf.bak`**
- [ ] **Step 2: Use TPPdfCraft MCP tools (`doc_open`, `text_edit` / content update) to remove `Royal Trophy of HRH Princess Maha Chakri Sirindhorn` and update copy to `Honorary Trophy & KMUTNB Trophy`, `Prize Pool: 255,000 THB (18 Awards)`, `1. 3 Tiers: General Public, Higher Education, Below Higher Education`, `2. 5 Official Innovation Domains (Mandatory Prototype)`, `3. Judging Criteria: Weighted 100% Rubric across 3 Rounds`**
- [ ] **Step 3: Render page (`render_preview` or `page_render`) and inspect visually for clean alignment/no clipping, then `doc_save` in-place and `doc_close`**
