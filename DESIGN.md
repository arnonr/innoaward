# DESIGN.md — KMUTNB Innovation Awards 2027 (Editorial Prestige)

**Visual World:** Architectural National Award Editorial  
**Host Institution:** Techno Park, King Mongkut's University of Technology North Bangkok (มจพ.)

---

## 1. Brand Direction & Surface Modes

- **Persuade & Ceremonial Authority:** Authoritative architectural light canvas (`#F8F7F4`) paired with high-contrast dark ceremonial stage bands (`#0E1525` / `#162036`) for live pitching cinema and national showcase photography.
- **Operate (Submission, Status, Judging/Admin Modals):** Pure light editorial sheets (`#FFFFFF` / `#F8F7F4`) with clear 1px hairline borders, unambiguous focus rings, and calm Thai copy optimized for student creators, teachers, and judges.
- **Read (Guidelines & Rules):** High-legibility `Sarabun` body typography with `65–75ch` measure, sticky section navigation, and live 100-point rubric progress bars.

---

## 2. Editorial Prestige Color Tokens (`:root`)

| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#F8F7F4` | Architectural Alabaster primary page background |
| `--bg-surface` | `#FFFFFF` | Pure Editorial Sheet (header, cards, modals, inputs) |
| `--bg-subtle` | `#EFECE6` | Stone Ledger Band (secondary surfaces, table headers) |
| `--bg-stage` | `#0E1525` | Dark Ceremonial Stage & Cinema Band (Hero, 2569 Showcase, Footer) |
| `--bg-stage-elevated` | `#162036` | Elevated dark card/surface inside `--bg-stage` |
| `--ink-primary` | `#111827` | Primary dark ink on light surfaces |
| `--ink-secondary` | `#374151` | Secondary body ink on light surfaces |
| `--ink-muted` | `#6B7280` | Supporting metadata ink (WCAG AA compliant on `#FFFFFF` / `#F8F7F4`) |
| `--ink-on-dark` | `#F8FAFC` | Primary light ink on `--bg-stage` |
| `--ink-on-dark-muted` | `#CBD5E1` | Secondary light ink on `--bg-stage` |
| `--kmutnb-vermilion` | `#C2410C` | Primary KMUTNB Pradu-Daeng vermilion CTA & active accent (light surfaces, >= 5.2:1 with white text) |
| `--kmutnb-vermilion-hover` | `#9A3412` | Vermilion hover/pressed state |
| `--kmutnb-vermilion-bright` | `#EA580C` | Vermilion accent on `--bg-stage` dark surfaces |
| `--honor-gold` | `#9A6B16` | Honor Gold accent on light surfaces (WCAG AA) |
| `--honor-gold-bright` | `#E2B44B` | Honor Gold accent on `--bg-stage` dark surfaces |
| `--border-hairline` | `#E5E0D8` | Standard 1px architectural divider on light surfaces |
| `--border-dark-hairline` | `rgba(255, 255, 255, 0.14)` | Standard 1px divider on dark ceremonial stage |

### Semantic Innovation Domain Accents
- `agri_food`: `#16A34A`
- `health_medtech`: `#E11D48`
- `engineering_ai`: `#1D4ED8` (Editorial Cobalt)
- `energy_env_material_bcg`: `#059669`
- `quality_of_life_soft_power`: `#D97706`

---

## 3. Typography Stack & Rules

- `--font-display`: `'Archivo', 'Anuphan', sans-serif` — Latin display headings and tabular numerals (`600;700;800;900`).
- `--font-th-display`: `'Anuphan', sans-serif` — Thai display headings and navigation/UI labels (`500;600;700`).
- `--font-th-body`: `'Sarabun', sans-serif` — Thai body copy, rules, guidelines, and forms (`400;500;600;700`).
- `--font-mono`: `ui-monospace, SFMono-Regular, Menlo, monospace` — Strictly reserved for tracking codes (`KMUTNB-2570-XXXX`) and citizen ID formats (`X-XXXX-XXXXX-XX-X`), never as decorative UI costume.

### Strict Rules
1. `letter-spacing: 0` on all Thai text so tone marks and vowels render cleanly without floating or collision.
2. `font-variant-numeric: tabular-nums` on countdown timers, prize amounts, award counts, and rubric weights.
3. Heading hierarchy never skips levels (`h1` -> `h2` -> `h3`).

### 3.1 Architectural Iconography System (`EditorialMarks.jsx` & `svg.lucide`)
- **Unified Stroke Weight & Geometry (`client/src/index.css`):** Global `svg.lucide` enforces `stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter;` (with `.lucide-search`, `.lucide-circle-check`, and `.lucide-check-circle-2` rounded cleanly to prevent curved-circle artifacts).
- **Custom Geometric Marks (`client/src/components/EditorialMarks.jsx`):** 7 bespoke architectural vector components on a `24×24` `1.5px` square/miter grid replacing generic SaaS/AI cliché icons (`Rocket`, `Crown`, `Sparkles`, `Megaphone`, `Zap`, `ClipboardList`, `Trophy`, `Medal`, `Award`, `GraduationCap`, `Box`):
  - `HonorCrestMark` — layered 8-point diamond crest (award/royal tier badges & Hero Honor Seal)
  - `TrophyChaliceMark` — architectural chalice & stepped pedestal
  - `LaurelMedalMark` — octagonal medallion & twin ribbons
  - `PrototypeCubeMark` — isometric prism with engineering datum ticks
  - `AcademyMark` — pediment & fluted column mark (university/school tiers)
  - `EditorialArrowUpRight` — 45° vector arrow trailing CTA button labels
  - `CompassMark` — 4-direction architectural compass crosshair

---

## 4. Enforced Craft Floor & Anti-Slop Bans

- **Zero Neon & Glow Artifacts:** No `#00F5A0` or `#00D9F5` accents, no radial glow orbs (`body::before`), no `0`-offset colored glow `box-shadow`, no `codex-grid-background` patterns.
- **Zero Kickers Above Headings:** No eyebrow/kicker badges above `<h1>` or `<h2>` headings; headings carry their own weight.
- **Zero Nested Cards:** The 5 innovation domain spreads use full-bleed photography with a single bottom gradient scrim and direct typography (no nested card inside a card).
- **Zero Heavy Side Borders or Decorative Blur:** No `border-left` / `border-right` thicker than `1px`; no decorative `backdrop-filter`; no gradient text (`background-clip: text`).
- **Zero Legacy Cliché Fonts:** No `DM Sans`, `Noto Sans Thai`, or `JetBrains Mono`.
- **Themed Browser Surfaces:** Custom `::selection`, `caret-color: var(--kmutnb-vermilion)`, `:focus-visible` (`3px solid var(--kmutnb-vermilion)`), and custom scrollbars styled from `--bg-subtle` and `--border-hairline`.
- **Accessibility & Mobile Floor:** Minimum `44×44px` touch targets for all buttons, navigation triggers, and `.modal-close-btn`; `0px` horizontal overflow at `390×844`; WCAG AA contrast (`>= 4.5:1` body, `>= 3:1` large text).

---

## 5. Architecture & Shared Component Classes

### Header & 6-Band Home
1. **Header (`#FFFFFF`, 1px hairline border + subtle edge shadow):** `/logo-68.png` separated by a `1px` vertical hairline divider (`.pro-brand-divider`) from a unified two-tone wordmark (`KMUTNB` `#0E1525` 800 + `INNOVATION AWARDS` deep bronze-gold `#85580F` 700), concise desktop navigation (`<= 6` primary items), `ตรวจสถานะ`, `เข้าสู่ระบบ`, and single `#C2410C` primary CTA (`สมัครประกวด`).
2. **Hero Stage (`#0B1120`, full-fold `100svh` backdrop):** Clean vertical-fluted dark auditorium spotlight photography (`/hero-stage-keyvisual.jpg`, `object-position: center center`) with directional readability scrim (`96deg` horizontal + `180deg` vertical). Asymmetric `1.18fr : 0.92fr` split. Left: sharp architectural `4px`-radius Honor Seal (`.hero-trophy-pill` with `HonorCrestMark` + `1px` `.hero-seal-divider` bound to `royalTrophyPublished`), transparent-cutout sculpted 3D brushed-titanium & gold `<h1>` wordmark (`/hero-wordmark-2027.png` paired with `.sr-only` accessible heading + vermilion-to-gold hairline rule), open architectural hairline metrics ledger (`255,000 บาท` / `3 ประเภท` / `5 หมวด`), Thai countdown, single-row primary/secondary CTAs, and 1-row latest announcement anchored by a rotated gold `.announcement-diamond`. Right: commanding `16:10` `.hero-cinema-stage` looping a lightweight silent real-stage & prototype highlight reel (`/hero-stage-preview.mp4`, `<= 1.8 MB`, paused automatically offscreen/hidden-tab/reduced-motion with a `>= 44×44px` Pause/Play button and `#C2410C` `ชมคลิปเต็ม 01:29` trigger) plus two smooth-scroll footlinks to `#home-domains` and `#home-tiers`.
3. **3 Competition Tiers (`#home-tiers` on `#F8F7F4`):** Elevated `#FFFFFF` 3-column hairline ledger (`dynamicLevels`: `105,000` / `75,000` / `75,000`), with `border-top: 3px solid var(--honor-gold)` on the honor tier, highlighting mandatory Prototype requirement and high-school/vocational eligibility.
4. **5 Innovation Domains (`#home-domains` on `#FFFFFF`):** Full-bleed editorial spreads from `activeDomains` with numbered `01`–`05` index badges, opening a light Editorial Domain Detail modal (`sharedCriteria` + `extraCriteria` + examples).
5. **Dark Ceremonial Cinema Band (`#0E1525`):** Subtle masked top backdrop fade (`height: 360px; opacity: 0.14;`) framing the highlight showcase above a calm `#0E1525` background for the 6 canonical 2569 winners (`FALLBACK_WINNERS_2569` / `GET /api/winners` with lazy `<img>` posters).
6. **4-Step Readiness Checklist (`01–04` on `#F8F7F4`) & Closing Ceremonial CTA Band (`#0B1120`):** Direct downloads for `Proposal_Template_2570.docx` and `KMUTNB_Innovation_Awards_2027_Guidelines.pdf` in Step 02, anchored by a dark gold-ruled closing registration band showing `/technopark-bg.jpg` with directional scrim (`>= 10:1` left contrast) above the clean photo-free `#0B1120` footer carrying the scaled `/hero-wordmark-2027.png` brand lockup.

### Guidelines, Hall of Fame, Footer & Modals
- **Guidelines (`#/guidelines`):** Sticky sub-nav, Section 4 direct document downloads, Section 5 100-point rubric with `role="progressbar"`.
- **Hall of Fame (`#/halloffame`):** Dynamic year filter (years with winners only) and 5-domain Thai category filter via `relatedCategoryIds`.
- **Footer (`#0B1120`):** Scaled `/hero-wordmark-2027.png` lockup (`max-width: 240px`), official KMUTNB Techno Park contacts, document downloads, and `© 2570 (2027)` copyright.
- **Shared Editorial Component Classes:** `.btn-outline-editorial`, `.btn-solid-primary`, `.artifact-mode-tabs`, `.artifact-mode-tab`, `.artifact-dropzone`, `.artifact-uploaded-card`, `.artifact-upload-progress-box`, `.artifact-upload-error`.
