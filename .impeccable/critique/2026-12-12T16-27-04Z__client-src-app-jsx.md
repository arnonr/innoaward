---
target: client/src/App.jsx
total_score: 15
max_score: 40
na_heuristics: 
p0_count: 2
p1_count: 2
target_identity: "file:/Users/macbook-arnon/Projects/innoaward/client/src/App.jsx"
target_fingerprint: "sha256:76269e32127c3b742ba7a16df9130041e963f476920924eb655edf8c1bf4d93f"
target_path: /Users/macbook-arnon/Projects/innoaward/client/src/App.jsx
timestamp: 2026-12-12T16-27-04Z
slug: client-src-app-jsx
---
Method: dual-agent (A: `004b467f-512f-4a8b-9cfa-3d0897ba37ab` · B: `676ce9ff-ad7e-4a0f-a4de-bbddfc426b03` + live browser `d34c0679-438d-4042-9398-07ea79b8ea31`)

# UX/UI Design Critique — KMUTNB Innovation Awards 2027

## Design Health Score (Nielsen's 10 Heuristics)

| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 2/4 | Good upload progress & schedule bar, but auto-flying 3D camera disrupts reading and failed API submit fabricates fake tracking code + confetti (`App.jsx:1995`). |
| 2 | Match System / Real World | 1/4 | Sci-fi HUD jargon (`HOLOGRAM STAGE`, `DOMAIN // 01`, English-only hero domain bar) and DevOps/Nginx error strings (`ArtifactUploadField.jsx:108`). |
| 3 | User Control and Freedom | 2/4 | Backdrop click does not close modals; no unsaved-form exit confirmation. |
| 4 | Consistency and Standards | 1/4 | YouTube/Drive instructions vs MP4-only Step 3 upload; 4 competing accents; unloaded canvas fonts; stale `© 2026` footer and `logo-68.png` favicon. |
| 5 | Error Prevention | 1/4 | Test record `KMUTNB-2570-8977` with broken `/winner-solar.jpg` in featured winners; stock photo presets bypass prototype photo check; missing `below_higher` advisor check. |
| 6 | Recognition Rather Than Recall | 2/4 | Proposal `.docx` hidden on Contact page; registration details not pre-filled into Step 1–2. |
| 7 | Flexibility and Efficiency | 2/4 | No YouTube/Drive link fallback for slow Wi-Fi; 6 concurrent WebGL contexts tax mobile devices. |
| 8 | Aesthetic and Minimalist Design | 1/4 | Neon cyan/emerald AI-slop glassmorphism, duplicated DOM+3D hero, white pill around KMUTNB logo, 5,619-line CSS with dead hero variants. |
| 9 | Error Recovery | 1/4 | Nginx jargon on upload errors; `executeStatusSearch` fabricates `"SUBMITTED"` dossier for nonexistent `KMUTNB-2570-*` codes. |
| 10 | Help and Documentation | 2/4 | Guidelines Section 5 shows "Coming Soon" instead of actual 100-pt rubric; no PDPA notice for Citizen ID. |
| **Total** | | **15/40** | **Poor — Major redesign & trust/integrity overhaul required.** |

## Design Specificity Verdict

- **LLM Assessment:** Fails Anti-AI-Slop check — generic midnight-navy + `#00F5A0`/`#00D9F5` cyber-glass HUD violating `PRODUCT.md:80`.
- **Deterministic Scan:** 1 advisory finding (`codex-grid-background` at `client/src/index.css:931–939`).
- **Live Browser Evidence (1440×900 & 390×844):** Duplicated DOM+3D hero with illegible miniature UI, broken `/winner-solar.jpg` test card, Auth modal cutting off `"สร้างบัญชีและดำเนินการต่อ"`, mobile `HOLOGRAM STAGE` expanding to `676px` (286px horizontal overflow).

## Priority Issues

1. **[P0] Strip Sci-Fi Hologram AI-Slop & Rebuild Hero Around National Prestige + Conversion** (`/impeccable shape`, `colorize`, `distill`)
2. **[P0] Fix Submission Data Integrity, Video-Submission Contradiction & Privacy/PII Leaks** (`/impeccable harden`, `clarify`)
3. **[P1] Expose Real 100-pt Judging Rubric & Reduce Conversion Friction** (`/impeccable distill`, `onboard`)
4. **[P1] Fix Mobile 390px Overflow, LINE/FB Shareability (`og:image`), & Thai Typography** (`/impeccable adapt`, `typeset`, `optimize`)
5. **[P2] Clean Up Institutional Credibility Leaks (`128,686+`, `© 2026`, Dead CSS)** (`/impeccable polish`)
