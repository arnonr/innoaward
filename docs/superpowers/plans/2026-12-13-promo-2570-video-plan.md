# KMUTNB Innovation Awards 2027 (2570) Promotional Video & Hero Stage Upgrade — Implementation Plan

> **For agentic workers:** Implement this plan task-by-task following the approved design specification. Check off steps as you verify them, keep commits focused, and inspect rendered visual outputs before concluding.

**Goal:** Build a reproducible **Python (stdlib) + Google Chrome Headless (CDP) + HTML/CSS + FFmpeg** video production pipeline that cuts `hilight69.mp4` and clean prototype macro clips from `video/` into a **42.0-second 16:9 Editorial Prestige promotional video for KMUTNB Innovation Awards 2570**, outputs YouTube/Facebook and web-optimized deliverables (including a HUD-safe `<= 1.8 MB` silent Hero preview loop and poster), and integrates the 2570 promo into the website Hero card and cinema modal in `client/src/App.jsx`.

**Architecture:** One persistent Google Chrome Headless process driven over Chrome DevTools Protocol (CDP) via a pure-Python-stdlib RFC-6455 WebSocket client renders deterministic 30fps HTML/CSS kinetic motion graphics (`window.seekTo(timeMs)`) as transparent `rgba` PNG streams piped into lossless RGBA `.mov` intermediates. FFmpeg decodes, watermark-crops, grades, beat-cuts, and mixes the clean instrumental music bed from `hilight69.mp4`, composites the Chrome motion layers, and encodes all four final media deliverables. The React frontend exposes `EVENT_PROMO_2570` from a dedicated tested metadata helper (`client/src/components/promo2570Meta.js`) and wires `.hero-cinema-stage` plus a Promo-aware modal branch in `client/src/App.jsx` without disturbing the lower 2569 Highlight Showcase.

**Tech Stack:** Python 3.15 (stdlib ONLY — no third-party `pip` packages), Google Chrome 158 (`--headless=new` + CDP), HTML5/CSS3 (`Archivo`, `Anuphan`, `Sarabun`), FFmpeg 8.1.2 (no `drawtext`), React 19 / Vite 8 / `oxlint` / Node built-in `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-13-promo-2570-video-design.md`

---

## Global Constraints

- **Python dependencies:** Standard library ONLY (`PIL`, `playwright`, `numpy`, `websocket` are NOT installed; do NOT install pip packages).
- **FFmpeg constraint:** `/opt/homebrew/bin/ffmpeg` has **NO `drawtext`** filter. All typography and motion graphics MUST come from Chrome Headless HTML/CSS.
- **Chrome binary:** `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (v158). Always launch with `--headless=new --remote-debugging-port=0` and a temp `--user-data-dir`, clean up process & dir in `finally`.
- **Editorial Prestige tokens (`DESIGN.md`):** `#0E1525` / `#0B1120` dark stage, `#162036` elevated dark, `#EA580C` / `#C2410C` KMUTNB vermilion, `#E2B44B` honor gold, `#F8FAFC` primary light ink, `#CBD5E1` secondary ink, `rgba(255,255,255,0.14)` 1px hairlines. Zero `#00F5A0` / `#00D9F5` neon accents, zero radial glow orbs, zero gradient text (`background-clip: text`), zero eyebrow kickers above headings, `letter-spacing: 0` on ALL Thai text, `font-variant-numeric: tabular-nums` on numbers.
- **Royal Trophy compliance (`royalTrophyPublished = false`):** NEVER put `"ถ้วยพระราชทาน"` anywhere in video text, `config.json`, or default Hero promo UI; use `"ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ."`. Strictly EXCLUDE `hilight69.mp4` video timestamps `[92.0, 108.0]` (royal portrait / ceremony).
- **Audio compliance:** Mute ALL raw video footage (`-an`); NEVER include `hilight69.mp4` audio at `>= 84.8s` (2569 MC voiceover starts at ~85s). Normalize final master to `-14 LUFS` (`loudnorm=I=-14:TP=-1.5:LRA=11`).
- **Official 2570 copy:** `255,000 บาท` (`18 รางวัล`), `3 ประเภท` (`บุคคลทั่วไป 105,000` • `อุดมศึกษา 75,000` • `มัธยมศึกษา / อาชีวศึกษา 75,000`), `5 หมวดนวัตกรรม` (`เกษตรและอาหาร`, `สาธารณสุขและการแพทย์`, `วิศวกรรม AI และอุปกรณ์อัจฉริยะ`, `พลังงาน สิ่งแวดล้อม วัสดุ และ BCG`, `คุณภาพชีวิตและ Soft Power`), `ต้องมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำ`, `เปิดรับสมัครแล้ว วันนี้ – 28 กุมภาพันธ์ 2570`, `สมัครฟรี ไม่มีค่าใช้จ่าย`, `technopark.kmutnb.ac.th/innoawards`, `อุทยานเทคโนโลยี มจพ. (KMUTNB Techno Park)`.
- **Deliverable size/format constraints:**
  1. `output/KMUTNB-Innovation-Awards-2570-Promo.mp4`: `1920×1080`, `30fps`, `42.0s` (±0.5s), H.264 High CRF 17, `yuv420p`, AAC 192kbps 48kHz, `+faststart`.
  2. `client/public/promo-2570.mp4`: `1920×1080`, `30fps`, `42.0s` (±0.5s), H.264 High CRF 22 (~8–12 MB), `yuv420p`, AAC 128kbps 48kHz, `+faststart`.
  3. `client/public/hero-stage-preview.mp4`: `960×540`, `24fps`, `~14.0s`, muted (`-an`), **`<= 1,800,000` bytes (`<= 1.8 MB`)**, `+faststart`, clean center-safe composition (no colliding lower-thirds).
  4. `client/public/promo-2570-poster.jpg`: `1920×1080` crisp JPEG (`<= 350 KB`), center-safe focal composition so `.hero-cinema-stage` top/bottom overlays never obscure the title/wordmark.

---

## Review Focus

1. **WebSocket large-frame & fragmentation handling in `cdp_renderer.py`:** 1920×1080 PNG screenshots exceed 65,535 bytes (`len == 127` 64-bit extended payload) and arrive across multiple TCP chunks / fragmented WS frames (`fin == 0`). Pin with unit tests in `scripts/promo2570/test_pipeline.py`.
2. **Chrome Headless ephemeral port & zombie cleanup:** `--remote-debugging-port=0` may bind `127.0.0.1` or `[::1]` on macOS; parser must support both and always terminate Chrome + remove temp profile in `finally`. Pin with URL parser unit tests & live smoke test.
3. **Deterministic font & image readiness before frame 0:** Serve HTML scenes + local cached `.woff2` fonts + `client/public/` brand images over an ephemeral local `http.server` (never `file://` CORS failures) and await `document.fonts.ready` + `img.decode()` before capturing frame 0.
4. **Compliance guardrails (Royal Trophy / MC audio / outdated numbers / Hero preview size):** Pin with automated assertions in `scripts/promo2570/test_pipeline.py` checking `config.json`, all scene HTML files, and (post-build) output media metadata.
5. **Hero Modal state isolation:** Opening `EVENT_PROMO_2570` from the Hero after seeking the lower 2569 Highlight Showcase must start at `00:00` and use separate `activePromoChapter` state so the lower showcase is never mutated. Pin with unit tests in `client/src/components/promo2570Meta.test.mjs`.

---

## Tasks

- [x] **Task 1:** Save Design Spec, Plan Doc, and `.gitignore` Hygiene
- [ ] **Task 2:** Pure-Stdlib Chrome Headless CDP Renderer & Font Cache (`cdp_renderer.py`, `fonts_setup.py`)
- [ ] **Task 3:** Config & Editorial Prestige Kinetic HTML/CSS Scenes (`config.json` + `scenes/`)
- [ ] **Task 4:** Master Build Orchestrator, Full Render, and Visual/Audio QA (`build_promo.py`)
- [ ] **Task 5:** Website Hero Stage & Promo Modal Integration (`promo2570Meta.js`, `App.jsx`)
