# KMUTNB Innovation Awards 2570 Official Guidelines (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task natively (do NOT split across subagents because TPWordCraft and TPPdfCraft are stateful single-session MCP servers). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce the official Phase 1 competition guidelines package for KMUTNB Innovation Awards 2027 — `เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx`, `client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf`, and `docs/criteria-2570-eas-seed.json` — synthesizing our portal rules, 2569 practices, NRCT standards, and EAS per-category leaf criteria weighting.

**Architecture:** First author and validate the canonical 5-category, 49-leaf EAS seed JSON (`docs/criteria-2570-eas-seed.json`) so all criteria titles, evidence guides, round weights, and 0–5 rubrics are locked and verified to sum to 100%. Next, clone the visual identity and header logos from `แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx` via TPWordCraft `new_from_agency_sample`, author all 9 sections + TRL/SRL appendix, update TOC, audit typography/pagination, and save the `.docx` master. Finally, back up the placeholder PDF, export the new PDF from TPWordCraft, apply metadata and hierarchical bookmarks in TPPdfCraft, verify zero forbidden copy, and visually inspect every rendered page.

**Tech Stack:** TPWordCraft MCP (`TH Sarabun New`, TOC, document audit, PDF export), TPPdfCraft MCP (metadata, bookmarks, text audit, PNG preview), Bun (JSON schema & weight-sum validation).

**Spec:** `/Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-13-competition-guidelines-2570-design.md`

## Global Constraints

- **Spec Reference:** `/Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-13-competition-guidelines-2570-design.md`
- **Forbidden Copy (Zero Leakage):** NEVER include `ถ้วยพระราชทาน`, `พระเทพ`, `สมเด็จพระกนิษฐา`, `กรมสมเด็จ`, `สยามบรมราชกุมารี`, `Royal Trophy`, or `โล่` / `โล่รางวัล` anywhere in the JSON seed, `.docx`, `.pdf`, or PDF metadata. Always use **`ถ้วยรางวัลเกียรติยศ`** (General Public Grand Winner) and **`ถ้วยรางวัล มจพ.`** (Higher Education & Below Higher Education Grand Winners).
- **Protect Source Samples:** NEVER open-and-save over `แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx`, `แบบฟอร์มส่งผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี69.docx`, or `เอกสารแนบ 1 แบบฟอร์มการจัดทำสนอผลงานนวัตกรรม วช.docx`. Always clone via TPWordCraft `new_from_agency_sample`.
- **Tooling Invariant:** Use **TPWordCraft MCP** for `.docx` creation/export and **TPPdfCraft MCP** for PDF inspection, metadata, bookmarks, and visual verification. NEVER use Python PDF/DOCX scripts (`python-docx`, `reportlab`, `weasyprint`, `pypdf`).
- **Pre-Overwrite Backup:** Copy existing `/Users/macbook-arnon/Projects/innoaward/client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf` to `/Users/macbook-arnon/.gemini/antigravity/brain/1c22142b-f7ee-4e01-aa0f-75633641e0ed/scratch/KMUTNB_Innovation_Awards_2027_Guidelines.backup.pdf` BEFORE exporting the new PDF.
- **Numeric & Portal Consistency:** Prize pool **255,000 บาท** (18 awards: 105k + 75k + 75k); Proposal `.pdf` ≤ 20 pages A4 & ≤ 30 MB; Cover image ≤ 15 MB; Video 2–3 min `.mp4/.webm/.mov` ≤ 300 MB or public link; Round 2 Poster ≤ 30 MB; Presentation ≤ 50 MB; Max **2 projects/account/year**; Round 1 → max **60 teams** proportional by tier; Round 2 (reset) → **6 teams/tier (18 total)**; Round 3 (reset) → **100% Round 3 score**; Prototype floor **TRL ≥ 4 / SRL ≥ 4** (or **SRL ≥ 3** for Below Higher Ed social/Soft Power); `TH Sarabun New`, Arabic numerals (`0–9`), A4 (`595.3 × 841.9 pt`, margins `42/42/50/50 pt`).
- **Scope Guard:** Do NOT modify any backend/frontend source code (`server/src/**`, `client/src/**`) and do NOT run `git commit` unless asked.

## Review Focus

1. **Forbidden Copy Leakage (`ถ้วยพระราชทาน`, `Royal Trophy`, `โล่`):** Checked across `docs/criteria-2570-eas-seed.json` via `bun -e` and across the exported `.pdf` via `tppdfcraft:text_find` (0 matches required).
2. **Weight Sum Drift & Leaf Count Mismatch (49 total, 44 active in R1–2, 49 active in R3):** Verified programmatically via `bun -e` that every category sums to exactly `100%` in `ROUND_1`, `ROUND_2`, and `ROUND_3`, with non-empty `0–5` `rubricGuide` on all 49 leaves.
3. **Source Sample Protection & Header Logo Retention:** Verified via `new_from_agency_sample` and `inspect_document` that Blocks 0–1 (`image1.png`, `image2.png`) remain intact and `git status` shows zero changes to source `.docx` templates.
4. **Thai Typography, Table Wrapping & Stale TOC:** Verified via `tpwordcraft:audit_document` (`TH Sarabun New`, zero orphan headings, zero nearly-empty trailing pages), `build_or_update_toc`, and `tppdfcraft:render_preview` inspection of every single page.
5. **Pre-Overwrite Backup & Hierarchical PDF Bookmarks:** Verified backup exists in `scratch/` before export, and `tppdfcraft:bookmark_list` confirms all top-level sections + `6.0`–`6.6` nested bookmarks point to exact 1-based pages.

---

### Task 1: Create & Validate Canonical EAS Seed Data (`docs/criteria-2570-eas-seed.json`)

**Files:**
- Create: `/Users/macbook-arnon/Projects/innoaward/docs/criteria-2570-eas-seed.json`
- Reference: `/Users/macbook-arnon/Projects/innoaward/docs/superpowers/specs/2026-12-13-competition-guidelines-2570-design.md` (§5.2 & §6)

**Interfaces:**
- Produces: `/Users/macbook-arnon/Projects/innoaward/docs/criteria-2570-eas-seed.json` (consumed by Task 2 for exact Section/Leaf tables and by Phase 2 database seeding).

- [ ] **Step 1: Write `/Users/macbook-arnon/Projects/innoaward/docs/criteria-2570-eas-seed.json`**
  - Include `year: 2570`, `model: "EAS_LEAF_WEIGHTING_V1"`, `scale` (`0..5`), `rounds` (`ROUND_1`, `ROUND_2`, `ROUND_3`), `aggregation`, and all 5 `categories` (`agri_food`, `health_medtech`, `engineering_ai`, `energy_env_material_bcg`, `quality_of_life_soft_power`).
  - Copy every Section (`1`..`5`) and Leaf (`1.1`..`5.2`, 49 leaves total) `title`, `evidenceGuide`, and `roundWeights` verbatim from the spec, with `5.2` having `ROUND_1: 0, ROUND_2: 0, ROUND_3: 15`.
  - Author domain-specific Thai `rubricGuide` (`"0"`..`"5"`) for all 49 leaves.
- [ ] **Step 2: Run Bun validation script**
  - Expected: `ALL PASSED: 5 categories, 49 leaves (44 active R1-2, 49 active R3), 0 forbidden terms`.

---

### Task 2: Author Official Guidelines `.docx` via TPWordCraft MCP (`เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx`)

**Files:**
- Sample (READ-ONLY): `/Users/macbook-arnon/Projects/innoaward/แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx`
- References (READ-ONLY): `/Users/macbook-arnon/Projects/innoaward/docs/criteria-2570-eas-seed.json`, `/Users/macbook-arnon/Projects/innoaward/server/src/modules/config/competition-defaults.ts`, NRCT TRL/SRL reference.
- Create: `/Users/macbook-arnon/Projects/innoaward/เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx`

**Interfaces:**
- Consumes: `docs/criteria-2570-eas-seed.json`
- Produces: Open TPWordCraft session `G_DOC` and saved `.docx` master at `/Users/macbook-arnon/Projects/innoaward/เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx`.

- [ ] **Step 1: Check session & clone sample via `new_from_agency_sample`**
- [ ] **Step 2: Update Cover Title (Block 2), Callout Box (Block 4), and Footer (Part 1, preserving `PAGE`/`NUMPAGES` fields); clear old form body (Blocks `5..end`) while preserving Blocks `0..4`**
- [ ] **Step 3: Configure `Normal`, `Heading1`, `Heading2` styles (`TH Sarabun New`, Arabic numerals) and `KmutnbGuidelinesTable` table style**
- [ ] **Step 4: Build complete content (TOC placeholder + Page Break + Sections 1–9 + Appendix TRL/SRL) with styled tables, column widths, `allowBreak: false`, and Section row shading**
- [ ] **Step 5: Build TOC (`build_or_update_toc`), run `audit_document` and fix all issues, re-update TOC, and visually verify key pages via `render_page`**
- [ ] **Step 6: Save `.docx` master to `/Users/macbook-arnon/Projects/innoaward/เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx`**

---

### Task 3: Export Official PDF + Backup, Metadata, Bookmarks & Full Visual QA via TPPdfCraft MCP

**Files:**
- Backup: `/Users/macbook-arnon/.gemini/antigravity/brain/1c22142b-f7ee-4e01-aa0f-75633641e0ed/scratch/KMUTNB_Innovation_Awards_2027_Guidelines.backup.pdf`
- Output: `/Users/macbook-arnon/Projects/innoaward/client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf`

**Interfaces:**
- Consumes: Open TPWordCraft document `G_DOC`
- Produces: Verified official PDF at `/Users/macbook-arnon/Projects/innoaward/client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf`

- [ ] **Step 1: Copy existing placeholder PDF to `scratch/KMUTNB_Innovation_Awards_2027_Guidelines.backup.pdf`**
- [ ] **Step 2: Export PDF from TPWordCraft (`save_document`)**
- [ ] **Step 3: Open PDF in TPPdfCraft (`doc_open`, `doc_inspect`), run `text_find` for forbidden-copy check (0 matches) and key-fact check (locate exact page numbers)**
- [ ] **Step 4: Set PDF metadata (`doc_set_info`) and hierarchical bookmarks (`bookmark_add` + `bookmark_list`)**
- [ ] **Step 5: Render EVERY page (`render_preview`, `max_side: 1600`) and visually inspect every PNG via `read_file`; fix any defects in `G_DOC` and re-export if needed**
- [ ] **Step 6: Save (`doc_save`), close (`doc_close`), verify `git status` leaves source templates and app code untouched, and report deliverables**
