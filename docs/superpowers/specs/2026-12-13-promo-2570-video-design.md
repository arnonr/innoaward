# Design Specification: KMUTNB Innovation Awards 2027 (2570) Promotional Video & Hero Stage Upgrade

**Date:** 2026-12-13  
**Project:** KMUTNB Innovation Awards 2027 (`innoaward`)  
**Status:** Approved

---

## 1. Intent & Why

Transform the 2569 event highlight footage (`hilight69.mp4`) and selective clean prototype close-ups (`video/*.mp4`) into a high-energy, **42.0-second 16:9 promotional teaser** for **KMUTNB Innovation Awards 2027 (ประจำปี 2570)** carrying the emotional arc: *"เตรียมตัวให้พร้อม... เวทีนวัตกรรมกำลังจะกลับมาอีกครั้ง — เชิญชวนส่งผลงานเข้าประกวด"*.

The finished video serves two primary surfaces simultaneously:
1. **YouTube & Facebook PR Distribution** — crisp 1920×1080 30fps master with upbeat instrumental music normalized for social platforms (`-14 LUFS`).
2. **Website Hero Stage Right Card (`client/src/App.jsx` `.hero-cinema-stage`)** — replaces the current 2569 Hero preview (`hero-stage-preview.mp4`) and click-to-play modal target (`highlight-2569-hype.mp4`) because visitors already have the dedicated 2569 Highlight Showcase further down the homepage. Replacing the Hero video focuses above-the-fold attention squarely on **2570 Call-for-Entries conversion**.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Build a reproducible, editable video production pipeline under `scripts/promo2570/` using **Python 3 (stdlib only) + Google Chrome Headless (CDP) + HTML/CSS + FFmpeg**.
- Produce a **42.0-second 16:9 Master Promo** with **Editorial Prestige** kinetic motion graphics (`DESIGN.md` tokens + `hero-wordmark-2027.png`) composited cleanly over color-graded real stage footage and prototype B-roll.
- Produce all required deliverables in one command (`python3 scripts/promo2570/build_promo.py`):
  1. `output/KMUTNB-Innovation-Awards-2570-Promo.mp4` — High-bitrate YouTube/Facebook upload master (1920×1080, 30fps, H.264 High CRF 17, `yuv420p`, AAC 192kbps 48kHz, `-14 LUFS`, `+faststart`).
  2. `client/public/promo-2570.mp4` — Web-optimized full promo for the Hero modal player (1920×1080, 30fps, H.264 CRF 22, ~8–12 MB, AAC 128kbps, `+faststart`).
  3. `client/public/hero-stage-preview.mp4` — Lightweight muted Hero autoplay loop (960×540, 24fps, ~14s continuous montage cut from clean base footage + HUD-safe center lockup, **`<= 1.8 MB`**, `-an`, `+faststart`).
  4. `client/public/promo-2570-poster.jpg` — Crisp 1920×1080 center-safe poster frame for Hero LCP paint and modal poster.
- Wire `.hero-cinema-stage` and a Promo-aware modal branch in `client/src/App.jsx` to showcase and play `EVENT_PROMO_2570` (with chapter seek chips and primary `สมัครส่งผลงานฟรี` CTA), while leaving the lower 2569 Highlight Showcase untouched.

### Non-Goals
- No 9:16 vertical (Reels/Shorts/TikTok) cut in this phase (16:9 only).
- No Thai voiceover / TTS narration (clean instrumental soundtrack only).
- No modification to `EVENT_HIGHLIGHT_2569`, `EVENT_HIGHLIGHT_HYPE_2569`, or the lower Dark Ceremonial Cinema Band on the homepage.

### Anti-Goals (Failure Conditions)
- **Outdated 2569 specs or legacy neon styling:** Zero `#00F5A0`/`#00D9F5` neon accents, zero `180,000 บาท` / `12 รางวัล` / `2 ระดับ`, zero prominent `26 มิถุนายน 2569` backdrops.
- **Premature Royal Trophy claims (`royalTrophyPublished = false`):** Never write `"ถ้วยพระราชทานฯ"` anywhere in the video or default Hero promo UI; strictly **exclude** `hilight69.mp4` timestamps `1:32–1:48` (royal portrait / royal trophy ceremony). Use **"ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ."** throughout.
- **2569 MC voiceover leak:** Mute all raw footage audio; zero spoken MC audio (`hilight69.mp4` `1:25+`) in the soundtrack.
- **Broken Thai typography or raw watermark clutter:** Enforce `letter-spacing: 0` on all Thai text; crop out the `68 ปี` top-right 2569 watermark in `hilight69.mp4` and the baked-in orange lower bars/top badges in `video/*.mp4`.
- **Hero weight budget breach & HUD collision:** `client/public/hero-stage-preview.mp4` must never exceed `1.8 MB` and must keep end-card text strictly inside the middle 50% vertical × 80% horizontal center-safe window.

---

## 3. Verified Environment & Constraints

- **Host Tools:**
  - `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (v158, `--headless=new` transparent `rgba` PNG + CDP).
  - `/opt/homebrew/bin/ffmpeg` & `ffprobe` (v8.1.2 — compiled **without** `drawtext`).
  - `/opt/homebrew/bin/python3` (v3.15 — **stdlib only**; zero third-party `pip` packages).
- **Design Tokens (`DESIGN.md` Editorial Prestige):**
  - Dark Stage `#0E1525` / `#0B1120`, Elevated `#162036`
  - KMUTNB Vermilion `#EA580C` (accent on dark) / `#C2410C` (primary CTA)
  - Honor Gold `#E2B44B`
  - Primary Ink `#F8FAFC`, Secondary Ink `#CBD5E1`, Hairline `rgba(255, 255, 255, 0.14)`
  - Fonts: `Archivo` (`600;700;800;900`, `tabular-nums`), `Anuphan` (`500;600;700`), `Sarabun` (`400;500;600;700`), cached locally as `.woff2` under `scripts/promo2570/fonts/`.
  - Anti-slop rules: zero neon glow orbs, zero gradient text (`background-clip: text`), zero eyebrow kickers above headings, `letter-spacing: 0` on all Thai text.
- **Brand Assets:**
  - `client/public/hero-wordmark-2027.png`
  - `client/public/hero-stage-keyvisual.jpg`
  - `client/public/logo-68.png` (on dark backgrounds, place inside `#F8F7F4` architectural pill with `1px` border).
- **Official 2570 Facts (`CONTEXT.md`):**
  - Title: `KMUTNB Innovation Awards 2027` / `โครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570`
  - Trophy: `ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.`
  - Prize Pool: `255,000 บาท` (`18 รางวัล`)
  - 3 Tiers: `บุคคลทั่วไป` (`105,000 บาท`) • `อุดมศึกษา` (`75,000 บาท`) • `มัธยมศึกษา / อาชีวศึกษา` (`75,000 บาท`)
  - 5 Domains: `เกษตรและอาหาร` • `สาธารณสุขและการแพทย์` • `วิศวกรรม AI และอุปกรณ์อัจฉริยะ` • `พลังงาน สิ่งแวดล้อม วัสดุ และ BCG` • `คุณภาพชีวิตและ Soft Power`
  - Mandatory Gate: `ต้องมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำ`
  - Deadline & Fee: `เปิดรับสมัครแล้ว วันนี้ – 28 กุมภาพันธ์ 2570 • สมัครฟรี ไม่มีค่าใช้จ่าย`
  - Portal URL: `technopark.kmutnb.ac.th/innoawards`
  - Host: `อุทยานเทคโนโลยี มจพ. (KMUTNB Techno Park)`

---

## 4. Approaches Considered & Selected

1. **Approach 1 — Static HTML/CSS Layers + FFmpeg Motion Compositing:** Fast render (~25s), simple whole-card slides/fades, but lacks staggered kinetic typography and rolling counters.
2. **Approach 2 — Chrome CDP Kinetic Motion Graphics + FFmpeg Video Compositing *(Selected)*:** Python launches one persistent Chrome Headless process (`--headless=new --remote-debugging-port=0`), serves scenes over local HTTP, drives deterministic `window.seekTo(timeMs)` 30fps `rgba` PNG frames over pure-stdlib RFC-6455 WebSocket CDP piped into lossless RGBA `.mov` tracks, while FFmpeg handles footage cropping, grading, beat cuts, clean music mixing, compositing, and multi-target encoding.
3. **Dropped — Recording `<video>` directly inside Headless Chrome:** Frame-by-frame `<video>` seek stutter and audio desync risk.

---

## 5. Storyboard & Audio Architecture (42.0s @ 30fps, 1920×1080)

### 5.1 Clean Instrumental Music Bed (Extracted from `hilight69.mp4`)
- **Segment A (`0:00.0–0:19.5`):** `hilight69.mp4` `65.0s–84.5s` (soft synth intro `0–7s`, riser `7–9s`, **major beat drop at `9.0s`**, peak chorus `9–19.5s`).
- **Crossfade (`1.5s` `acrossfade` at `0:18.0–0:19.5`):** Blends seamlessly into Segment B.
- **Segment B (`0:18.0–0:42.0`):** `hilight69.mp4` `25.0s–49.0s` with `2.0s` fade-out (`40.0–42.0s`) and `loudnorm=I=-14:TP=-1.5:LRA=11`. Zero MC audio (`>= 84.8s` excluded).

### 5.2 Act-by-Act Visual & Kinetic Timeline
- **Act 1 (`0:00–0:09`, 9.0s) Anticipation Hook:** `hero-stage-keyvisual.jpg` push-in + dimmed opening cuts from `hilight69.mp4`. Kinetic text: *"เตรียมตัวให้พร้อม..."* → hairline draw → *"เวทีนวัตกรรมระดับประเทศ กำลังจะกลับมาอีกครั้ง"* → 2s riser pulse into **`2570`** / **`KMUTNB INNOVATION AWARDS | 2027`** slamming on the `0:09.0` drop.
- **Act 2 (`0:09–0:21`, 12.0s) Real Stage & Prototype Energy:** 8 fast beat-synced 1.5s cuts intercutting stage pitching from `hilight69.mp4` and judges with 3 clean center-cropped prototype close-ups from `video/` (HDPE hardware, geopolymer lab blocks, CLARA diagnostic prototype). Transparent `rgba` kinetic overlays: *"จากห้องแล็บ... สู่เวทีจริง"* → *"พิสูจน์ศักยภาพด้วยชิ้นงานต้นแบบ"* → *"สู่มาตรฐานเวทีนวัตกรรมระดับประเทศ"*.
- **Act 3 (`0:21–0:27`, 6.0s) Moment of Glory:** `hilight69.mp4` celebration cuts (strictly omitting `92–108s`). Transparent `rgba` overlay: *"พื้นที่ของนวัตกรทุกรุ่น"* + sliding tier tags (`มัธยมศึกษา / อาชีวศึกษา` • `อุดมศึกษา` • `บุคคลทั่วไป`).
- **Act 4 (`0:27–0:35`, 8.0s) 2570 Stakes & Numbers:** Dimmed blurred stage behind 85% `#0E1525` scrim. Full-screen 30fps Editorial Data Ledger: animated counter rolling to `255,000 บาท` (`18 รางวัล`) + `ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.` + 3-column hairline ledger (`3 ประเภท` | `5 หมวดนวัตกรรม` | `Prototype`) + 5 concise domain chips.
- **Act 5 (`0:35–0:42`, 7.0s) Call to Action Lockup:** `hero-stage-keyvisual.jpg` push-in + `hero-wordmark-2027.png` reveal + vermilion-to-gold hairline → `เปิดรับสมัครแล้ว วันนี้ – 28 กุมภาพันธ์ 2570` → `#C2410C` pill `สมัครฟรี ไม่มีค่าใช้จ่าย` → `technopark.kmutnb.ac.th/innoawards` + `#F8F7F4` pill holding `logo-68.png`. Holds steady `0:38.5–0:42.0`.

### 5.3 Watermark-Safe Cropping & Clean HUD-Safe Hero Loop
- `hilight69.mp4`: `crop=1728:972:96:100,scale=1920:1080:flags=lanczos` (removes `68 ปี` top-right watermark).
- `video/*.mp4`: `crop=1600:900:160:90,scale=1920:1080:flags=lanczos` (removes top badge and bottom orange bar).
- `hero-stage-preview.mp4` (14.0s, 960×540, 24fps, `-an`, `<= 1.8 MB`): Assembled from **un-overlaid** graded base footage (Acts 1–3) + dedicated center-safe `hero_preview_end.html` lockup (`[24%..70%]` V × `[12%..88%]` H) so `.hero-cinema-stage` top/bottom HTML HUD never collides with video text.

---

## 6. Website Hero & Modal Integration (`client/src/App.jsx` & `promo2570Meta.js`)

- Add `client/src/components/promo2570Meta.js` exporting `EVENT_PROMO_2570`, `getPublicPromo2570Item(royalTrophyPublished)`, `getPromo2570Chapters()`, `getPromo2570ChapterByTime(seconds)`, and `isPromo2570Item(item)`.
- Update `.hero-cinema-stage` (`App.jsx` ~lines 2991–3040) to use `/promo-2570-poster.jpg`, badge `วิดีโอประชาสัมพันธ์ ปี 2570`, copy `เตรียมตัวให้พร้อม • เวทีปี 2570 กำลังกลับมา` / `เงินรางวัลรวม 255,000 บาท • เปิดรับถึง 28 ก.พ. 2570`, and CTA `ชมคลิปโปรโม 00:42`.
- Extend Modal 3 (`App.jsx` ~lines 5793–5992) with a Promo-specific branch (using isolated `activePromoChapter` state so lower 2569 highlights stay untouched) featuring `ภาพรวมโครงการและเงื่อนไขการสมัคร ปี 2570`, organizer/deadline cards, and a primary `สมัครส่งผลงานฟรี` button that opens the submission portal directly.
