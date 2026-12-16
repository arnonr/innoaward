# Pre-Launch Criteria Fix, Disclaimer & Full Verification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the criteria matrix labels, add the official criteria-changeability disclaimer to both the website and the 4-page Criteria Overview PDF, harden production CSP and upload fallback year, and verify the full application end-to-end before launch.

**Architecture:** Align `PublicCriteriaExplorer.jsx` matrix titles with the 5 official 2570 EAS sections, render a shared `.eas-criteria-disclaimer` note box, apply matching THSarabun PDF text updates via TPPdfCraft with 180 DPI visual inspection, strip `http://localhost:3001` from `<meta http-equiv="Content-Security-Policy">` during Vite production builds, update upload fallback year to `2570`, and validate with unit tests, lint, production build, and live Desktop/Mobile browser checks.

**Tech Stack:** React 19, Vite 8, Bun / ElysiaJS, Prisma, `node:test`, `bun test`, `oxlint`, TPPdfCraft MCP.

**Spec:** `docs/superpowers/specs/2026-12-16-prelaunch-criteria-audit-design.md`

## Global Constraints
- `PublicCriteriaExplorer.jsx` must NEVER contain `รูบริก`, `0–5`, `0-5`, `ข้อย่อย`, `Leaf Criteria`, `รอบที่ 1`, `รอบ 1`, `รอบ 3`, `ร1–2`, `ร3`, `มาตรฐาน EAS`, or royal trophy terms, and must NOT import banned Lucide icons (`Info` is allowed).
- Exact disclaimer copy: `หมายเหตุ: เกณฑ์การพิจารณาตัดสินและสัดส่วนคะแนนดังกล่าวอาจมีการเปลี่ยนแปลงได้ตามความเหมาะสมของคณะกรรมการจัดการประกวด โดยจะประกาศแจ้งให้ทราบผ่านเว็บไซต์โครงการ`
- Production paths use `/innoawards/` (`VITE_BASE_PATH=/innoawards/`, `VITE_API_BASE=/innoawards/api`) while `npm run dev` continues to work with `http://localhost:3001`.
- PDF edits via `tppdfcraft` must back up first to `scratch/`, keep `font_resource` unset, visually inspect 180 DPI renders before saving, and sync `เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570_สำหรับผู้สมัคร.pdf`.

---

### Task 1: Fix Criteria Matrix Row Labels, Add Disclaimer & Unit Tests
**Files:**
- Modify: `client/src/components/PublicCriteriaExplorer.jsx`
- Modify: `client/src/App.css`
- Test: `client/src/components/criteriaTreeUtils.test.mjs`

- [ ] Add failing test `PublicCriteriaExplorer matrix row titles match 5 official 2570 sections and displays change disclaimer` in `client/src/components/criteriaTreeUtils.test.mjs`.
- [ ] Run `cd client && node --test src/components/criteriaTreeUtils.test.mjs` and confirm failure.
- [ ] Update `NEUTRAL_TITLES` and render `CRITERIA_CHANGE_DISCLAIMER_TH` with `.eas-criteria-disclaimer` (`role="note"` and `Info` icon) in `client/src/components/PublicCriteriaExplorer.jsx` and style in `client/src/App.css`.
- [ ] Re-run `cd client && node --test src/components/criteriaTreeUtils.test.mjs && npm run lint` and verify pass.

### Task 2: Edit 4-Page Criteria Overview PDF via TPPdfCraft & Sync Root Copy
**Files:**
- Backup: `<appDataDir>/brain/<conversation-id>/scratch/KMUTNB_Innovation_Awards_2027_Criteria_Overview.backup.pdf`
- Modify: `client/public/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf`
- Sync: `เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570_สำหรับผู้สมัคร.pdf`

- [ ] Back up PDF to `scratch/`, inspect document and signatures, measure layout on pages 1 and 4 with `text_edit_layout`, apply `text_edit` (without `font_resource`), render at 180 DPI and visually verify via `read_file`, then save, close, and sync root copy.

### Task 3: Production CSP Hardening, Upload Fallback Year & Checklist Sync
**Files:**
- Modify: `client/vite.config.js`
- Modify: `server/src/modules/uploads/uploads.controller.ts`
- Modify: `docs/GO_LIVE_CHECKLIST.md`

- [ ] Strip `http://localhost:3001` from `<meta http-equiv="Content-Security-Policy">` when `command === 'build'` in `client/vite.config.js`.
- [ ] Update fallback year `'2569'` -> `'2570'` in `server/src/modules/uploads/uploads.controller.ts`.
- [ ] Update `docs/GO_LIVE_CHECKLIST.md` section 2 to note automatic CSP stripping on build.
- [ ] Build client (`npm run build`), verify `dist/index.html` has no `localhost:3001` while `index.html` retains it, and run all server/client tests + lint.

### Task 4: Live End-to-End Browser Verification (Desktop & Mobile)
- [ ] Start local backend & frontend, verify `#/guidelines#criteria` (detail + matrix views, disclaimer visibility, aligned labels), 4 document downloads, main routes (0 console/network errors, `royalTrophyPublished: false` masking), and contestant registration/draft save/forgot-password modal via `browser` subagent, then clean up test user from local DB and stop temporary servers.

### Task 5: Final Verification & Local Commit
- [ ] Re-run `bun test`, all `client/src/components/*.test.mjs`, `npm run lint`, `npm run build`, verify clean `git status`, and commit locally on `main` (without pushing).
