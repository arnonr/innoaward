# Editorial Select (`@base-ui/react`) — Design Spec

**Date:** 2026-12-13  
**Project:** KMUTNB Innovation Awards 2027 (`client/`)  
**Visual Reference:** `DESIGN.md` (Editorial Prestige)

---

## 1. Intent & Why

Native `<select>` controls across the site suffer from two UX issues:
1. **OS Popup Placement & Look:** On macOS/desktop browsers, native `<select>` opens an unstyled OS menu that covers the trigger control (as seen on the Admin & Judge year selector) and clashes with the Editorial Prestige aesthetic (`#FFFFFF` surfaces, `#E5E0D8` hairlines, `#C2410C` vermilion accents, `Sarabun` / `Anuphan` typography).
2. **Missing Usability Features:** Users cannot search Thai/English options, clear filters inline, see rich secondary context (e.g., `ปีปัจจุบัน` badge or trophy/domain descriptions), or select multiple categories/competition tiers simultaneously in Hall of Fame and Judge Queue filters.

---

## 2. Approaches Considered

1. **`@base-ui/react` (`Select` + `Combobox`) — Selected**
   - Official v1.9.0 headless primitives with native React 19 support, built-in Floating UI positioning (`alignItemWithTrigger={false}`), Portal rendering, and `Combobox` multi-select chips (`Chips`, `Chip`, `ChipRemove`) + `Clear`.
   - Zero CSS-in-JS runtime overhead; styles cleanly using existing `DESIGN.md` CSS variables in `client/src/index.css`.
2. **`@headlessui/react` (`Listbox` + `Combobox`) — Not selected**
   - Supports React 19 and floating anchoring, but lacks built-in `Chips` / `ChipRemove` / `Clear` primitives, requiring extra custom keyboard/chip state management.
3. **`react-select` — Not selected**
   - Includes Emotion CSS-in-JS runtime (`@emotion/react`, `@emotion/cache`) and generic SaaS defaults that require heavy `styles`/`components` overrides to match `DESIGN.md` and `44px` Thai typography.
4. **`@radix-ui/react-select` — Not selected**
   - Lacks searchable combobox and multi-select primitives out of the box.

---

## 3. All 11 Select Replacements

| # | Location | Field / ID | Mode | Behavior & Extra Metadata |
|---|---|---|---|---|
| 1 | Hall of Fame | ปีการประกวด | Single + Search + Clear | Clear resets to `'all'` ("ทุกปีการประกวด") |
| 2 | Hall of Fame | หมวดหมู่นวัตกรรม | **Multi-select** + Search + Clear | Chips UI; empty array = all; preserves `relatedCategoryIds` matching for legacy 2569 winners |
| 3 | Hall of Fame | ประเภทการแข่งขัน | **Multi-select** + Search + Clear | Chips UI; empty array = all; includes legacy `higher_and_above` when present |
| 4 | Submission Modal | หมวดหมู่ (`#submission-category`) | Single + Search (`clearable={false}`) | Displays `formatCategoryOptionLabel(cat)` + `summaryTh` description; search matches Thai & English names |
| 5 | Submission Modal | ประเภทการแข่งขัน (`#submission-level`) | Single + Search (`clearable={false}`) | Displays tier `nameTh` + `ชิง<trophyShort>` description; supports legacy `higher_and_above` |
| 6 | Submission Modal | บทบาทในทีม | Single (Compact, non-searchable) | 3 options: `หัวหน้าทีม`, `สมาชิก`, `ที่ปรึกษา` |
| 7 | Admin & Judge Modal | ปีการแข่งขัน พ.ศ. (`#judge-year-select`) | Single (non-searchable) + Badge | Displays `ปีปัจจุบัน` vermilion pill badge for current/active year; preserves numeric year type |
| 8 | Admin & Judge Modal | กรองกลุ่มนวัตกรรม (`#judge-cat-filter`) | **Multi-select** + Search + Clear | Chips UI; empty array = all responsible categories |
| 9 | Admin & Judge Modal | กรองประเภทการแข่งขัน (`#judge-level-filter`) | **Multi-select** + Search + Clear | Chips UI; empty array = all tiers + trophy short description |
| 10 | Admin & Judge Modal | เลือกรอบการประเมิน | Single (Compact, non-searchable) | 3 options: `ROUND_1`, `ROUND_2`, `ROUND_3` |
| 11 | Admin & Judge Modal | เลือกรอบการประกาศผล (`#publish-round-select`) | Single (Compact, non-searchable) | 3 options: `ROUND_1`, `ROUND_2`, `ROUND_3` |

**Non-Goals:**
- Keep checkbox pills for assigning judge categories in the Judges management tab unchanged.
- Do not change backend API payloads or endpoints.

---

## 4. Technical & Design Constraints

- **Editorial Prestige Tokens (`DESIGN.md`):**
  - Minimum `44px` trigger height (`compact` uses `44px` floor as well for touch targets).
  - Surfaces `#FFFFFF` (`--bg-surface`), subtle `#F8F7F4` (`--bg-canvas`) chips, `1px solid var(--border-strong)`, focus/active `#C2410C` (`--kmutnb-vermilion`).
  - `Sarabun` / `Anuphan` font stack with `letter-spacing: 0` for clean Thai tone marks.
  - Zero neon/glow shadows and zero decorative `backdrop-filter`.
- **Portal & Modal Safety:**
  - Dropdown popups render via Portal inside `.editorial-select-positioner` at `z-index: 1600` (above `.modal-overlay` at `100`, `.modal-overlay-stacked` at `1200`, and `1500`) so `.modal-box { overflow-y: auto }` never clips menus.
  - Popups always open below the trigger (`side="bottom"`, `alignItemWithTrigger={false}`, `sideOffset={6}`, `collisionPadding={12}`) and flip only on viewport collision.
  - Popups carry `data-editorial-select-popup=""` and `onClick={e => e.stopPropagation()}` so clicking inside does not bubble to `.modal-overlay`.
  - `handleModalKeyDown` in `client/src/App.jsx` checks `event.defaultPrevented || document.querySelector('[data-editorial-select-popup]')` before closing modals on `Escape` or trapping `Tab`.
- **CSS Compatibility:** Preserve fallback rule `select.form-input, select.filter-select` in `client/src/index.css`.

---

## 5. Verification Plan

1. Pure helper unit tests in `client/src/components/editorialSelectUtils.test.mjs` (`node --test client/src/components/*.test.mjs`).
2. `rg -n "<select" client/src/` returns zero matches.
3. `cd client && npm run lint && npm run build` passes cleanly.
4. Interactive browser verification across desktop & `390×844` mobile viewports (Hall of Fame multi-select filters, Submission modal searchable selects + `Escape` guard, and Admin/Judge modal popup placement).
