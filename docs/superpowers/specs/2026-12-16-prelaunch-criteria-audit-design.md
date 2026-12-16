# Pre-Launch Criteria Fix, Disclaimer & Full Verification Design

**Date:** 2026-12-16
**Scope:** KMUTNB Innovation Awards 2027 (`innoaward`) — Pre-launch audit remediation for public criteria matrix alignment, web & PDF changeability disclaimer, production CSP hardening, upload year fallback, and end-to-end verification.

## 1. Intent & Why
Before opening public registration for KMUTNB Innovation Awards 2027 (2570), resolve the issues found during pre-launch audit:
1. In `client/src/components/PublicCriteriaExplorer.jsx`, `NEUTRAL_TITLES` for sections 2, 3, and 4 were mismatched against the actual 2570 EAS section weights (e.g., row 4 showed "คุณภาพชิ้นงานต้นแบบ ความปลอดภัย มาตรฐาน และผลทดสอบ" while rendering commercial/sustainability weights).
2. Neither the public `#criteria` section nor the 4-page downloadable `KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf` explicitly stated that judging criteria and score weights may be subject to change.
3. `client/index.html` included `http://localhost:3001` in its `<meta http-equiv="Content-Security-Policy">` for local development, and `server/src/modules/uploads/uploads.controller.ts` still defaulted missing `year` fields to `'2569'`.

## 2. Goals, Non-Goals & Anti-Goals
- **Goals:**
  1. Align `PublicCriteriaExplorer.jsx` comparison matrix rows 1–5 with the official 5 sections.
  2. Display the official disclaimer:
     `หมายเหตุ: เกณฑ์การพิจารณาตัดสินและสัดส่วนคะแนนดังกล่าวอาจมีการเปลี่ยนแปลงได้ตามความเหมาะสมของคณะกรรมการจัดการประกวด โดยจะประกาศแจ้งให้ทราบผ่านเว็บไซต์โครงการ`
     across both `#criteria` view modes on the web and on pages 1 and 4 of `KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf` (synced with the root copy).
  3. Automatically strip `http://localhost:3001` from the CSP `<meta>` tag during production Vite builds (`npm run build`) while keeping local `npm run dev` working.
  4. Update the upload fallback year in `uploads.controller.ts` to `'2570'`.
  5. Verify automated test suites, lint, production build, rendered PDF pages, and live Desktop/Mobile browser flows.
- **Non-Goals:** No direct mutations to the production PostgreSQL database, no changes to scoring weights or the 22-page Guidelines PDF (which already carries a changeability note on page 22), and no UI redesign of unrelated sections.
- **Anti-Goals:** Never corrupt Thai `THSarabun*` shaping or overlap tables/footers in the PDF, never break local dev API connectivity, and never expose internal rubric/round details in `PublicCriteriaExplorer.jsx`.

## 3. Approaches Considered
- **Approach A (Rejected):** Fix code + PDF + run unit tests only, leaving `localhost:3001` in production CSP and skipping live browser E2E verification.
- **Approach B (Chosen):** Perform everything in A plus build-time production CSP hardening in `client/vite.config.js` and full live Desktop/Mobile browser verification across `#criteria`, document downloads, and registration/draft flow.

## 4. Key Decisions & Left to Builder
- **Matrix Row Titles (`PublicCriteriaExplorer.jsx`):** Sections 1–5 map to:
  1. `ความคิดสร้างสรรค์ ความใหม่ และโจทย์ปัญหา`
  2. `ความสมบูรณ์ของต้นแบบ หลักวิชาการ ความปลอดภัย และผลทดสอบ`
  3. `การนำไปใช้จริงและผลกระทบที่วัดผลได้`
  4. `ศักยภาพการต่อยอดเชิงพาณิชย์ สังคม และความยั่งยืน`
  5. `เอกสาร สื่อประกอบ และการนำเสนอ`
- **Disclaimer Box:** Styled with `.eas-criteria-disclaimer` using existing editorial `--status-warn-*` tokens and `Info` icon, rendered in both 2570+ views and the legacy fallback.
- **Left to Builder:** Minor spacing/margins of `.eas-criteria-disclaimer` and line-wrapping adjustments in PDF pages 1 and 4 to avoid clipping or overlapping.
