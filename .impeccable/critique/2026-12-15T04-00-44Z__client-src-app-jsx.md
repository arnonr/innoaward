---
target: ทั้งเว็บไซต์ (whole-site UX/UI critique & audit)
total_score: 17
max_score: 40
na_heuristics: 
p0_count: 3
p1_count: 4
target_identity: "file:/Users/macbook-arnon/Projects/innoaward/client/src/App.jsx"
target_fingerprint: "sha256:c17efc056e6b20f4e515b873328a7ab4b5bff55d345cdb8047c042af3224ee41"
target_path: /Users/macbook-arnon/Projects/innoaward/client/src/App.jsx
timestamp: 2026-12-15T04-00-44Z
slug: client-src-app-jsx
closed: true
---
Method: dual-agent (A: `0b39c9f1-7710-4196-acca-ef5a6bcc15cc` [ux-public], `9a703527-88e9-43b9-9b1e-2bc84f141732` [ux-portal], `faf2caf3-301b-44dd-a64d-233134c713bc` [ux-admin] · B: `5aacac90-1e58-457d-9ad7-c09d01d78ffb` [browser-detector + live browser], `472b75c9-f25d-415a-8edb-edae6bc0893e` [code-audit])

# รายงานตรวจสอบ UX/UI ทั้งเว็บไซต์ — KMUTNB Innovation Awards 2027

## ภาพรวมทุกหน้าและโมดอล (Whole-Site Coverage Matrix)

| พื้นที่ (Surface) | สถานะ | ปัญหาหลักที่พบ |
|---|---|---|
| **Home (`#/`) & Header/Footer** | ⚠️ ปรับปรุงด่วน | Hero โหลดวิดีโอ `13.18 MB` (`promo-2570.mp4`) ล่วงหน้า, `setInterval` 1 วินาที re-render ทั้งแอป, Desktop Nav ขาดลิงก์ `#/contact`, Hero มีตัวเลือกแข่งสายตา 9–10 จุด |
| **Guidelines (`#/guidelines`)** | ⚠️ ปรับปรุงด่วน | คัดลอกการ์ด 3 ระดับและ 5 หมวดจาก Home มาซ้ำ, Detector พบ 36 จุด (`nested-cards`, `icon-tile-stack`, contrast 4.4:1, `numbered-section-labels`) |
| **Schedule (`#/schedule`)** | ⚠️ ปรับปรุงด่วน | แบนเนอร์ Active Phase 01 ถูก hardcode ตลอดกาลและปุ่มสมัครขาด `disabled={timeLeft.expired}`; Detector พบ `nested-cards` 1 จุด (+1 FP `.mrt-purple`) |
| **Announcements (`#/announcements`)** | ⚠️ ปานกลาง | Empty state ค้นหาไม่พบไม่มีปุ่มล้างคำค้น, `pdfUrl` ว่าง fallback ไป `2026_Winners.pdf`; Detector พบ `line-length` (~141ch) และ `nested-cards` 3 จุด |
| **Hall of Fame (`#/halloffame`)** | ⚠️ ปานกลาง | ข้ามระดับหัวข้อ `h1 -> h3` (ไม่มี `h2`), ป้ายสถิติ `11.84px` (`tiny-text`), แผงกรอง 4 ตัวพร้อม Showcase คั่นกลาง |
| **Contact (`#/contact`)** | ⚠️ ปานกลาง | การ์ดอีเมลและเว็บไซต์หน้าตาเหมือนกดได้แต่เป็น `<div>` กดไม่ได้; ขาดเอกสาร `Guidelines.pdf` ตามที่ระบุใน `DESIGN.md` |
| **Public Modals (Domain / Winner)** | ⚠️ ปานกลาง | ขาด backdrop click-to-close, `detailDomainModal` โหลดกฎ 5 ข้อซ้ำทั้งหมด + `aria-label` ปุ่มปิดผิดเป็น "ประเภทการแข่งขัน", Play circle หลอกเมื่อไม่มีวิดีโอ |
| **Applicant Portal (Auth & Wizard)** | 🔴 วิกฤต | ปิด `Esc`/`X` บนร่างเดิม (`subForm.id`) หรือก่อนพิมพ์ชื่อทำข้อมูลหายเงียบ, `Esc` ขาด confirm, ไม่มีลบฉบับร่าง, Video Link ลบ URL ตั้งแต่วินาทีแรกที่พิมพ์, Step 1 หนักเกินไป |
| **Status Tracking Modal** | 🔴 วิกฤต | `handleSaveLateArtifacts` แสดงแบนเนอร์สำเร็จสีเขียวปลอมแม้ API/เน็ตล้มเหลว, `query` ไม่ `encodeURIComponent`, สถานะ `SUBMITTED`/`AWARDED` ยังเป็นอังกฤษ |
| **Judge Workspace (Queue & Scoring)** | 🔴 วิกฤต | ฟิลเตอร์ `ROUND_1` ตกหล่นทำให้ปน `REJECTED` เข้ามา, ลิ้นชักให้คะแนนอยู่ด้านบนแยกขาดจากลิงก์ PDF/Video, ปุ่ม 0–5 ไม่มีคีย์ลัด, ไม่มีตัวกรอง "ยังไม่ประเมิน" |
| **Admin Workspace (Leaderboard & Setup)** | 🔴 วิกฤต | มือถือ `390×844` หัวโมดอลซ้อนทับและปุ่ม `×` ล้นขอบขวา, ปุ่มมอบรางวัล (`GRAND_WINNER` hardcoded)/ประกาศผล/เปิดปีใหม่กด 1 คลิกไร้ Confirm, `AdminCriteriaTreeEditor` key พังเมื่อแก้รหัส |

---

## ส่วนที่ 1: UX Design Critique (`/impeccable critique`)

### Design Health Score (Nielsen's 10 Heuristics)

| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 2/4 | อัปโหลดแบบ chunk และแถบเช็คคะแนนรวม 100% ทำได้ดี แต่ `#/schedule` hardcode Phase 01, นาฬิกานับถอยหลัง Hero ยิง `aria-live="polite"` ทุก 1 วิ, `handleSaveLateArtifacts` ขึ้นสีเขียวปลอมตอนพัง, คิวกรรมการขาดสถานะ "ประเมินแล้ว" รายบุคคล |
| 2 | Match System / Real World | 2/4 | ภาษาไทยเฉพาะทางด้านรางวัลชัดเจน (`overlapHintTh`, `ซอยวงศ์สว่าง 11`) แต่หลุดคำระบบดิบ (`SUBMITTED`/`AWARDED`, `UNDER_REVIEW`, `ROUND_1..3`, `Section`/`Leaf`/`parentCode`, ISO-8601, `watch`), ปุ่มปิดโมดอลหมวดผิดคำ |
| 3 | User Control and Freedom | 1/4 | กด `Esc`/`X`/สลับโครงการ/ออกจากระบบทำข้อมูลร่างที่แก้ค้างหายเงียบ; ปิดโมดอลไม่คืนโฟกัสและไม่ล็อกการเลื่อนฉากหลัง; คลิกฉากหลังโมดอลไม่ได้; ลบฉบับร่างเพื่อปลดโควตา 2 โครงการไม่ได้; หยุดอัปโหลด 300MB กลางคันไม่ได้ |
| 4 | Consistency and Standards | 2/4 | ฟอนต์จริง (`IBM Plex Sans Thai`) ไม่ตรง `DESIGN.md` (`Anuphan`/`Sarabun`), สี hardcode 120+ จุด, schema id หมวดไม่ตรงกัน (`agri_food` vs `agriculture_food`), เมนู Desktop (5) ขาด `#/contact` ที่มีใน Mobile (6), กติกาเก่า (`1.`) โผล่ซ้อนกติกาใหม่ (`1A.`) |
| 5 | Error Prevention | 1/4 | ปุ่มแอดมิน 1 คลิกไร้ confirm (`มอบรางวัลชนะเลิศ`, `เผยแพร่ประกาศผล`, `สร้างปีใหม่`, ลบเกณฑ์), ฟิลเตอร์ `ROUND_1` ปล่อย `REJECTED` ปนเข้ามา, พิมพ์แก้ `code` ใน Criteria Tree ทำ input เสียโฟกัส, Step 2 ไม่ตรวจรูปแบบอีเมล/เบอร์ และเตือนทีม 2 คนแต่ยังยอมให้ส่ง |
| 6 | Recognition Rather Than Recall | 2/4 | Step 1 อ้างถึงไฟล์ `.docx` ส่วนที่ 2 แต่ปุ่มดาวน์โหลดซ่อนอยู่ Step 3; หน้าให้คะแนนกรรมการอยู่บนสุดแยกจากบทคัดย่อและลิงก์ PDF/Video ในการ์ดด้านล่าง; แท็บเกณฑ์ 5 หมวดขึ้นคำบรรยายซ้ำว่า `เต็ม 100%` |
| 7 | Flexibility and Efficiency | 1/4 | ไม่มีคีย์ลัด `0–5` หรือ `Save & Next` สำหรับกรรมการที่ตรวจ 30+ ผลงาน, ขาดช่องค้นหา/กรองเฉพาะยังไม่ตรวจในคิว, Auth ขาด `autoComplete`, การ์ดหมวดและ Hero `<video>` กดได้ด้วยเมาส์เท่านั้น, `role="tablist"` กดลูกศรซ้าย/ขวาไม่ได้ |
| 8 | Aesthetic and Minimalist Design | 2/4 | โครง Editorial แสง-มืดและไอคอน `EditorialMarks` มีเอกลักษณ์ แต่ `#/guidelines` ก๊อป Home มาซ้ำ, Hero แออัด 9–10 จุด, Step 1 อัด 16+ ช่องพร้อมกล่องผลงานของฉัน, Setup อัด 9 ฟอร์มรวด, โหลดวิดีโอ `13.18 MB` บนหน้าแรก |
| 9 | Error Recovery | 2/4 | มีคำแนะนำกู้คืนอัปโหลด 413/502/504 และรายการเช็คผลรวมเกณฑ์ 100% ชัด แต่ `handleSaveLateArtifacts` หลอกว่าสำเร็จตอนออฟไลน์, พิมพ์ `"h"` ในช่อง Video Link ลบ URL ทิ้งทันที, `subError` อยู่บนสุดโดยไม่เลื่อนโฟกัสไปช่องที่ผิด |
| 10 | Help and Documentation | 2/4 | มีหน้า `#/guidelines` และตารางเกณฑ์ละเอียดดี แต่ขาดไฟล์ `Guidelines.pdf` ที่ระบุใน `DESIGN.md`, โมดอลหมวดไม่บอกน้ำหนักคะแนน, ไม่มีลิงก์กู้รหัสผ่าน/รหัสติดตาม, Admin ขาดคำอธิบายกติกา Tie-break |
| **Total** | | **17/40** | **Poor (ต้องปรับปรุงเชิงโครงสร้างหลายจุด; ดีขึ้นจากฐาน 15/40 เดิม)** |

---

### Design Specificity Verdict

- **LLM Assessment (Assessment A)**: โครงสร้างโดเมนและการออกแบบข้อมูลสะท้อนบริบท **KMUTNB Innovation Awards 2027** ได้ลึกและเฉพาะตัว (ไอคอนเรขาคณิต `1.5px` ใน `EditorialMarks.jsx`, เกณฑ์คัดกรอง 5 ข้อตามแบบฟอร์ม `.docx`, คำแนะนำขอบเขตหมวด `overlapHintTh`, เงื่อนไข `royalTrophyPublished`, การคำนวณสถิติ Mean/SD/Trimmed Mean 3 รอบ) อย่างไรก็ตาม **Shell การใช้งานจริง** ยังมีร่องรอยของงานทั่วไปปะปน เช่น ฟอร์มแอดมิน 9 บล็อกในโมดอลเดียว, คลาสเดิม `hud-*`/`cyan-champion`, สี Tailwind ดิบ (`#FEF3C7`, `#FFF7ED`), และข้อความระบบภาษาอังกฤษปนไทย
- **Deterministic Scan (`impeccable detect --json`, Assessment B)**:
  - **Source scan (`client/src`)**: 0 findings (regex-only; element checks ทำงานบน Live URL)
  - **Live URL scan (6 เส้นทางสาธารณะ)**: พบ **46 findings** (39 warnings + 7 advisories — **ยืนยันจริง 45 จุด, False Positive 1 จุด**):
    - `#/`: 0 findings | `#/contact`: 0 findings
    - `#/guidelines` (36 จุด): `nested-cards` 17 จุด (`.prize-card` ใน `.prizes-tier-card`, `.eas-section-bar-card`), `icon-tile-stack` 12 จุด (`.prize-medal-icon` เหนือ `h4`), `low-contrast` 4 จุด (`4.4:1` `#c2410c` บน `#efece6` ที่ `span.shared-rule-badge` และ `span.standard-num-badge`), `numbered-section-labels` 3 จุด
    - `#/schedule` (2 จุด): `nested-cards` 1 จุด (`.venue-entrance-warning`) + **False Positive 1 จุด** (`ai-color-palette` จากสี `.mrt-purple` ที่สื่อถึงรถไฟฟ้าสายสีม่วง)
    - `#/announcements` (4 จุด): `line-length` 1 จุด (~141 ตัวอักษร/บรรทัด ใน `.announcement-card > p`), `nested-cards` 3 จุด (`div.roster-row`)
    - `#/halloffame` (4 จุด): `tiny-text` 3 จุด (`11.84px` ใน `.event-highlight-metric-lbl`), `skipped-heading` 1 จุด (`h1 -> h3` ข้าม `h2`)
- **Visual Overlays & Live Browser (Assessment B)**:
  - การฉีด `http://localhost:8400/detect.js` ลงหน้าเว็บสำเร็จทั้ง 5 เส้นทางและปิด `impeccable live-server` เรียบร้อยโดยไม่แก้ไฟล์โปรเจกต์
  - ทดสอบหน้าเว็บจริงครบทั้ง Desktop (`1440×900`) และ Mobile (`390×844`): **0 failed network requests (0 4xx/5xx)**, **0 broken images/videos**, **0px horizontal overflow** แต่พบ **P1 Overlap จริงบนมือถือในหน้า Admin Workspace (`390×844`)**, error `Uncaught (in promise)` 10 ครั้งตอนสลับ route เร็วๆ, และจุดสัมผัส `<44px` บนมือถือหลายตำแหน่ง

---

### Overall Impression & What's Working

**ภาพรวม**: พื้นผิวสาธารณะ (โดยเฉพาะหน้า `#/` และชุดคอมโพเนนต์ `EditorialMarks` / `PublicCriteriaExplorer`) ยกระดับขึ้นมากจากรายงานก่อนหน้า (คะแนนรวมขยับจาก `15/40` เป็น `17/40`) มีเอกลักษณ์ของเวทีประกวดระดับชาติชัดเจนขึ้นมาก แต่จุดอ่อนหลักย้ายไปกระจุกตัวที่ **"ระบบหลังบ้านและการกรอกฟอร์ม (Operate Surfaces)"** ทั้งความเสี่ยงข้อมูลหาย/การยืนยันผิดพลาดในฝั่งผู้สมัคร-แอดมิน, ประสิทธิภาพการโหลดวิดีโอ 13.18 MB บนหน้าแรก, และการซ้อนทับบนมือถือในโมดอลกรรมการ

**สิ่งที่ทำได้ดี (What's Working)**:
1. **อัตลักษณ์ภาพและขอบเขตโดเมนชัดเจน**: ชุดสัญลักษณ์ `24×24` (`EditorialMarks.jsx`), คำอธิบายแยกความสับสนข้ามหมวด `overlapHintTh` (`domainCatalog.js`), และคำเตือนจุดเข้างาน `ซอยวงศ์สว่าง 11` (`App.jsx:4322`)
2. **ระบบเกณฑ์และตารางคะแนนโปร่งใส**: `PublicCriteriaExplorer` สลับดู Detail/Matrix ได้ชัดเจน, `AdminCriteriaTreeEditor` เช็คผลรวมน้ำหนัก `R1/R2/R3 = 100%` แบบเรียลไทม์, และ `JudgingLeaderboardPanel` คำนวณ Tie rank (`1, 1, 3`), Mean, Sample SD, Trimmed Mean ครบถ้วน
3. **โครงสร้างอัปโหลดไฟล์ใหญ่ที่ทนทาน**: `ArtifactUploadField` อัปโหลดแบบ 2MB chunks พร้อม retry 3 รอบ, คำอธิบายแก้ปัญหา 413/502/504, และมีทางเลือกแนบลิงก์ YouTube/Drive

---

### Priority Issues (เรียงตามระดับความรุนแรง P0 → P1)

1. **[P0] ปุ่มแอดมิน 1 คลิกไร้การยืนยัน, ฮาร์ดโค้ด `GRAND_WINNER` และฟิลเตอร์ `ROUND_1` พัง**
   - **Location**: `client/src/App.jsx:7576-7583, 7776-7822, 8821-8907`
   - **Why it matters**: กดพลาดครั้งเดียวอาจประกาศผลสู่สาธารณะหรือเปิดปีใหม่ทันที; ปุ่มมอบรางวัลฮาร์ดโค้ด `GRAND_WINNER` ทำให้ไม่สามารถมอบรางวัลรอง/ชมเชยอีก 15 รางวัลได้; และฟิลเตอร์ `ROUND_1` ไม่มี branch ทำให้ดึงผลงาน `REJECTED` และทุกรอบมาปน
   - **Fix**: เพิ่มเงื่อนไขกรอง `ROUND_1`, เพิ่ม Modal ยืนยันพร้อมสรุปผลกระทบก่อนเปลี่ยนสถานะ/ประกาศผล/เปิดปี/ลบข้อมูล, และเพิ่มตัวเลือก `awardTier` ตอนมอบรางวัล
   - **Suggested command**: `/impeccable harden`

2. **[P0] ข้อมูลร่างผู้สมัครหายเงียบเมื่อปิดหน้าต่าง และแบนเนอร์สำเร็จสีเขียวปลอมเมื่อบันทึกไฟล์ย้อนหลังล้มเหลว**
   - **Location**: `client/src/App.jsx:1738-1748, 1948, 2176, 2214, 2287-2295, 5041-5128`
   - **Why it matters**: `closePortalWithGuard` บันทึก `localStorage` เฉพาะเมื่อมี `titleTh` และ `!subForm.id` ทำให้การแก้ร่างเดิมแล้วกด `Esc`/`X` หรือสลับโครงการสูญหายทันทีโดยไม่ถาม; ไม่มีปุ่มลบฉบับร่างเมื่อเต็มโควตา 2 โครงการ; `handleSaveLateArtifacts` แสดงสำเร็จสีเขียวแม้ `.catch()` ทำงาน; และ `executeStatusSearch` ไม่เข้ารหัส `encodeURIComponent(query)`
   - **Fix**: ติดตามสถานะ dirty เพื่อขึ้น Confirm ก่อนทิ้งการแก้ไขทุกช่องทาง (รวมถึง `Esc`, Logout, สลับงาน), เพิ่มปุ่มลบฉบับร่างสถานะ `DRAFT`, แก้ `.catch()` ให้แจ้ง Error ให้ชัดเจน, และใช้ `encodeURIComponent(query.trim())`
   - **Suggested command**: `/impeccable harden`

3. **[P0] หน้าแรกโหลดวิดีโอ `13.18 MB` ล่วงหน้า และนาฬิกานับถอยหลัง re-render `App.jsx` ทั้งไฟล์ทุก 1 วินาที**
   - **Location**: `client/src/App.jsx:1777-1783, 3260-3267`
   - **Why it matters**: Hero ใช้ `/promo-2570.mp4` (`13.8 MB` พร้อม `preload="auto"`) แทน `/hero-stage-preview.mp4` (`1.06 MB` ที่ระบุใน `DESIGN.md:88`) ทำให้มือถือโหลดหนักมากและหน่วง LCP ขณะที่ `timeLeft` อัปเดต state ที่ root `App` (8,917 บรรทัด) ทุก 1 วินาที
   - **Fix**: เปลี่ยน Hero `<video>` เป็น `/hero-stage-preview.mp4` (`preload="metadata"`), ย้าย `/promo-2570.mp4` ไปโหลดเฉพาะใน Modal, และแยก `<HeroCountdown />` เป็น component ย่อยพร้อมตัด `aria-live="polite"` ออกจากการนับทุกวินาที
   - **Suggested command**: `/impeccable optimize`

4. **[P1] หัวโมดอลแอดมินบนมือถือ (`390×844`) ซ้อนทับล้นขอบ และปุ่มสัมผัสมือถือ `<44px` หลายจุด**
   - **Location**: `client/src/App.jsx:7323-7363`, `client/src/index.css:421-428, 3228-3248, 4263, 4454-4584`, `client/src/App.css:2084-2093`, `client/src/components/ArtifactUploadField.jsx`
   - **Why it matters**: บนหน้าจอ `390px` `.modal-header-bar` ไม่ห่อบรรทัด (`flex-wrap`) ทำให้ `EditorialSelect` (`minWidth: 220px`) เบียดหัวข้อจนตัดคำภาษาไทยบรรทัดละคำและดันปุ่ม `×` ตกขอบขวา; ขณะเดียวกันปุ่มลบ chip (`20×20px`), ปุ่มล้าง (`28×28px`), ออกจากระบบ (`32px`), และ checkbox/radio บนมือถือเล็กกว่าเกณฑ์ `44×44px`
   - **Fix**: เพิ่ม `flex-wrap: wrap` และ responsive width ให้ `.modal-header-bar` / `EditorialSelect` ต่ำกว่า `640px`, ใช้ `max-height: 90dvh` สำหรับ `.modal-box`, และขยายพื้นที่สัมผัสทุกปุ่ม/checkbox/chip ให้ถึง `44×44px`
   - **Suggested command**: `/impeccable adapt`

5. **[P1] หน้าให้คะแนนกรรมการแยกขาดจากบทคัดย่อ/ไฟล์แนบ, ตัวแก้ไขเกณฑ์เสียโฟกัสเมื่อแก้รหัส, และแสดง 2 ระบบเกณฑ์ซ้อนกัน**
   - **Location**: `client/src/App.jsx:7490-7571, 7629-7709, 8072, 8134-8212`, `client/src/components/JudgeScoringPanel.jsx:142-251`, `client/src/components/AdminCriteriaTreeEditor.jsx:104-110, 601, 677, 691`
   - **Why it matters**: กรรมการต้องเลื่อนขึ้นลงสลับระหว่างลิ้นชักให้คะแนนด้านบนกับลิงก์ PDF/Video ด้านล่าง, ไม่มีช่องค้นหา/ตัวกรอง "ยังไม่ประเมิน", ไม่รู้ว่าเรื่องไหนตรวจแล้ว, และไม่มีคีย์ลัด `0–5`; ในฝั่งแอดมิน การแก้ `code` ที่ผูกกับ React `key` ทำให้ input หลุดโฟกัสทุกตัวอักษร, สลับแท็บแล้วร่างหายเงียบ, และมีฟอร์มเกณฑ์เก่า (`1.`) ปนกับ (`1A.`)
   - **Fix**: ปรับหน้าให้คะแนนเป็น Split Review & Score (บทคัดย่อ+ลิงก์แนบด้านซ้าย, สรุปคะแนนแบบ sticky+รูบริก 0–5 ด้านขวา) พร้อม `Save & Next Unscored` และคีย์ลัด `0–5`; เปลี่ยน `key` ใน `AdminCriteriaTreeEditor` เป็น immutable id, เพิ่ม guard ก่อนสลับแท็บ, และซ่อน Legacy Rubric ในปี 2570+
   - **Suggested command**: `/impeccable layout`

6. **[P1] ปัญหา Accessibility (Focus Restore, Labels, ARIA, Contrast) และผลตรวจจาก Impeccable Detector**
   - **Location**: `client/src/App.jsx:1791-1852, 2626, 3189, 3478, 4548, 7077, 7546, 8221`, `client/src/index.css:11,18,25,26, 1523-1524, 1637, 1746-1747, 3167-3169`, `client/src/App.css:70`, `client/src/components/PublicCriteriaExplorer.jsx:262-353`
   - **Why it matters**: สี token หลักต่ำกว่า 4.5:1 AA (`--ink-muted` บน `--bg-subtle` = `4.10:1`, `--honor-gold` = `3.97–4.37:1`, `#c2410c` บน `#efece6` = `4.4:1`, Play icon ขาวบน `--kmutnb-vermilion-bright` = `3.56:1`), โมดอลไม่คืนโฟกัสเมื่อปิดและไม่ล็อก scroll, ฉลากหลายจุดใน Judge/Admin ไม่มี `htmlFor`, การ์ดหมวดเป็น `<div onClick>`, Hall of Fame ข้าม `h1->h3` และใช้ข้อความ `11.84px`, และ `#/guidelines` มี `nested-cards` 17 จุด + `icon-tile-stack` 12 จุด
   - **Fix**: ปรับความเข้ม token ให้ผ่าน 4.5:1, คืนโฟกัสและล็อก scroll โมดอล, เติม `htmlFor`/`role="tablist"`/`role="tabpanel"`/`scope="col"`, แปลง `<div onClick>` เป็นลิงก์/ปุ่มจริง, แก้ `h2` ใน Hall of Fame และขยายข้อความขั้นต่ำ `>=12px`, และลดความซ้อนของการ์ดใน `#/guidelines`
   - **Suggested command**: `/impeccable colorize`

7. **[P1] ภาระการรับรู้สูง (Cognitive Load) จากเนื้อหาซ้ำซ้อน, Step 1 ที่อัดแน่น และบั๊กตรวจข้อมูล/อัปโหลด**
   - **Location**: `client/src/App.jsx:2871-2907, 3131-3379, 3755-3891, 4133-4185, 5245-5645, 5791-5798, 6084-6109`, `client/src/components/ArtifactUploadField.jsx:253-320, 431-468`, `client/src/components/submissionDossierUtils.js:788-816`
   - **Why it matters**: `#/guidelines` ซ้ำการ์ด Home, Step 1 รวมข้อมูลโครงการกับคำถามคัดกรอง 16+ ช่องแต่ซ่อนไฟล์ `.docx` ไว้ Step 3, การพิมพ์ลิงก์วิดีโอใน `ArtifactUploadField` ล้างค่าเดิมทิ้งตั้งแต่ตัวแรกที่พิมพ์และสลับแท็บแล้วค้างชื่อ `"watch • อัปโหลดไฟล์เรียบร้อยแล้ว"`, ไม่ตรวจรูปแบบอีเมล/เบอร์, และ Desktop Nav ขาด `#/contact`
   - **Fix**: ย้ายปุ่มดาวน์โหลด `.docx` มาไว้หัว Step 1, แยก Step 1 เป็นข้อมูลทั่วไป vs คัดกรอง, ตรวจ URL ตอน blur โดยไม่ลบค่าขณะพิมพ์, แยก state แสดงผลไฟล์อัปโหลด vs ลิงก์ภายนอก, เพิ่ม `#/contact` ในเมนูบน Desktop, และผูกสถานะ `#/schedule` กับวันจริง
   - **Suggested command**: `/impeccable distill`

---

### Cognitive Load & Emotional Journey

- **Cognitive Load Checklist (รวมทั้งระบบ — 6/8 ไม่ผ่านเกณฑ์ = High Load)**:
  - **Single focus (FAIL)**: หน้าแรก (9–10 จุดกด), Step 1 ("ผลงานของฉัน" + ฟอร์มซ้อน), Admin Queue/Setup (9 ฟอร์ม) แข่งกันเรียกร้องความสนใจ
  - **Chunking ≤4 (FAIL)**: Header (8–9 รายการ), Guidelines subnav/Criteria tabs (5), ปุ่มการ์ดคิว (6), คำถามคัดกรอง Step 1 (5 กลุ่ม), ปุ่มท้าย Winner Modal (5)
  - **Grouping (PASS/PARTIAL)**: `ledger-grid`, `domains-grid`, `.dossier-section-box` แบ่งขอบเขตชัด แต่ Setup 9 กล่องน้ำหนักเท่ากันหมด
  - **Visual hierarchy (FAIL)**: ปุ่ม `มอบรางวัลชนะเลิศ` วางเสมอกับปุ่ม `ให้คะแนน`; ช่องดาวน์โหลดเอกสารโผล่ซ้ำ 4 แห่ง
  - **One thing at a time (FAIL)**: Hall of Fame ผสาน 4 ตัวกรอง + Showcase คั่นกลาง; กรรมการต้องสลับดูลิ้นชักบนกับลิงก์การ์ดล่าง
  - **Minimal choices ≤4 (FAIL)**: Step 1 คัดกรองแสดง 16–18 ตัวเลือกพร้อมกัน; คิวกรรมการมี 6 ปุ่มต่อการ์ด
  - **Working memory (FAIL)**: Step 1 อ้างถึง `.docx` ที่อยู่ Step 3; ลิ้นชักให้คะแนนซ่อนบทคัดย่อและลิงก์ไฟล์
  - **Progressive disclosure (PARTIAL)**: ฟิลด์เงื่อนไขใน Step 2/3 และ accordion รูบริกดี แต่ `detailDomainModal` เทกฎ 5 ข้อซ้ำทุกหมวดและไม่มี Step ทบทวนก่อนส่ง
- **Emotional Journey**: จุดพีคคือ Hero Stage ถ้วยพระราชทาน, หน้ายืนยันรหัสติดตามพร้อม confetti, และตารางสถิติ Leaderboard แต่ร่วงแรงเมื่อข้อมูลร่างหายเงียบ, ลิงก์วิดีโอพังขณะพิมพ์, ลิ้นชักให้คะแนนตัดขาดจากไฟล์แนบ, และปุ่มแอดมินไร้คำยืนยัน

---

### Persona Red Flags

- **Jordan (นักเรียน/นักศึกษาที่สมัครครั้งแรก)**: ไม่เห็น `#/contact` บนแถบเมนู Desktop; กดการ์ดอีเมลหน้าติดต่อแล้วไม่เกิดอะไร; อ่าน Step 1 ที่อ้างแบบฟอร์ม `.docx` แต่หาปุ่มโหลดไม่เจอจนถึง Step 3; สับสนกับศัพท์ `SUBMITTED` / `สิทธิบัตร` และคำเตือนทีม 2 คนที่ยังกดส่งได้; หลงทางในหน้า `detailDomainModal` ที่ยาว 7 ส่วน
- **Alex (นักวิจัย / กรรมการ / แอดมินที่ต้องการความเร็ว)**: ต้องตรวจ 30+ ผลงานโดยไม่มีคีย์ลัด `0–5`, ไม่มี `Save & Next Unscored` และไม่มีช่องค้นหาในคิว; เจอหน้า `#/guidelines` ที่ซ้ำกับหน้าแรก; ถูกล็อกที่ 2 ฉบับร่างโดยลบไม่ได้; อัปโหลดไฟล์ 300MB แล้วกดยกเลิกกลางคันไม่ได้
- **Sam (ผู้ใช้งานผ่านคีย์บอร์ดและ Screen Reader)**: นาฬิกา Hero อ่านขัดจังหวะทุก 1 วินาที (`aria-live="polite"`); โมดอลปิดแล้วไม่คืนโฟกัส; Dropzone ผูก `<label>` กับ `<input>` ที่ซ่อนใน `<div>` ที่มีปุ่มซ้อน; ฟอร์ม Judge/Admin หลายช่องขาด `htmlFor`; ปุ่มให้คะแนน `0–5` มี 54–60 tab stops; `PublicCriteriaExplorer` ขาด `role="tabpanel"` และ Arrow key
- **Riley (ผู้ทดสอบ Edge Case)**: ปิด `Esc` บนร่างเดิมแล้วข้อมูลหาย; พิมพ์ `"abc"` ในช่องอีเมล/เบอร์แล้วผ่าน Step 2; สลับแท็บ Video Link -> Upload แล้วขึ้น `"watch • อัปโหลดไฟล์เรียบร้อยแล้ว"`; บันทึกไฟล์ตอนออฟไลน์แล้วขึ้นแบนเนอร์เขียวปลอม; พิมพ์แก้รหัสใน `AdminCriteriaTreeEditor` แล้วหลุดโฟกัสทุกตัวอักษร; เปิด Admin บนมือถือ `390px` แล้วปุ่มปิดตกขอบ

---

### Minor Observations & Questions to Consider

- **Minor Observations**:
  - `client/src/components/domainCatalog.js:346` ยังมีค่า `iconKey: 'Sparkles'` (ถูกห้ามใน `DESIGN.md:61`) และ `initialCriteria` ไม่ถูกใช้ใน `detailDomainModal`
  - `client/src/components/submissionDossierUtils.js:186,1159` ยังมีข้อความ fallback `'เขาชื่ออะไร'` และ `'4 พฤศจิกายน 2569'`
  - `client/src/App.jsx:5176-5179` ตั้ง `copiedTrackingCode = true` แม้ `navigator.clipboard` ล้มเหลว
  - `client/src/App.jsx:4829,4839` สะกด `Innovation Award` (เอกพจน์) ไม่ตรงกับ `Innovation Awards` จุดอื่น
  - `client/src/App.jsx:6799` แสดงวงกลม Play ที่กดไม่ได้เมื่อรายการไม่มีวิดีโอ; `4458` fallback ไป `2026_Winners.pdf` เมื่อประกาศไม่มี `pdfUrl`
- **Provocative Questions**:
  1. ทำไมระบบหลังบ้าน (Queue, Leaderboard, 9-panel Setup) ยังต้องอยู่ใน Modal ใบเดียวแทนที่จะเป็น Sub-route เต็มจอสำหรับโหมด Operate?
  2. แอดมินปัจจุบันมอบรางวัลรองชนะเลิศอันดับ 1, อันดับ 2 และชมเชยอีก 15 รางวัลอย่างไร หากปุ่มบนการ์ดคิวฮาร์ดโค้ด `awardTier: 'GRAND_WINNER'`?
  3. `#/guidelines` จำเป็นต้องแสดงการ์ดระดับรางวัลและ 5 หมวดซ้ำจากหน้าแรกหรือไม่ หรือควรเปิดเข้าเงื่อนไขสิทธิ์ ตารางรางวัล และรูบริก 100 คะแนนทันที?

---

## ส่วนที่ 2: Technical UI Audit (`/impeccable audit`)

### Audit Health Score

| # | Dimension | Score | Key Finding |
|---|---|---|---|
| 1 | Accessibility | 2/4 | ขาด focus restoration/scroll lock บนโมดอล, token contrast <4.5:1 (`4.10:1` / `3.97:1` / `4.4:1` / `3.56:1`), `aria-live="polite"` ทุก 1 วิ, ฉลาก Admin/Judge ขาด `htmlFor`, ข้าม `h1->h3` |
| 2 | Performance | 1/4 | โหลดวิดีโอ `13.18 MB` หน้าแรก (`preload="auto"`), `App.jsx` 8,917 บรรทัด (98 `useState`) re-render ทุก 1 วิ, รูปหมวด `1.05–1.53 MB` + ไฟล์ไม่ใช้ >160 MB, แพ็กเกจ `framer-motion`/`tailwindcss` ไม่ได้ใช้งาน |
| 3 | Theming | 2/4 | มี `:root` tokens แต่ฟอนต์จริง (`IBM Plex Sans Thai`) ไม่ตรง `DESIGN.md` (`Anuphan`/`Sarabun`), สี hardcode 124 จุดข้าม tokens (`index.css` 75, `App.css` 34, `App.jsx` 13, `ArtifactUploadField` 2) |
| 4 | Responsive Design | 2/4 | Desktop/Mobile หลักไม่มี overflow (`scrollWidth <= innerWidth`), แต่ `390×844` Admin Modal Header ซ้อนทับ+ตกขอบขวา, จุดสัมผัส `<44px` (logout `32px`, chip `20px`, clear `28px`, radio/checkbox `18–22px`, doc links `42px`), และใช้ `90vh` แทน `90dvh` |
| 5 | Implementation Integrity | 2/4 | **FAIL** — Detector ยืนยัน 45 จุด (ใน `#/guidelines`, `#/schedule`, `#/announcements`, `#/halloffame`), บั๊กมือถือ Admin Header, ฟิลเตอร์ `ROUND_1` ตกหล่น, และบั๊ก `AdminCriteriaTreeEditor` key |
| **Total** | | **9/20** | **Poor (ต้องแก้จุด P0/P1 ด้าน Performance, Accessibility และ Mobile Header)** |

### Technical Findings & Patterns

- **Lint Status (`oxlint`)**: 0 errors, 3 warnings (`App.jsx:641` unused `judgingLoading`, `App.jsx:1657, 1775` `react-hooks/exhaustive-deps`)
- **Systemic Patterns**:
  1. **Monolithic Concentration**: `App.jsx` (8,917 บรรทัด, 98 states, 0 `useCallback`) และ `index.css` + `App.css` (6,793 บรรทัด, มี 34 คลาสที่ไม่ได้ใช้และ 6 duplicate selectors) ทำให้ state เดียวกระตุกทั้งหน้าและเกิด CSS ซ้ำซ้อน
  2. **Token & Asset Hygiene Drift**: มี `:root` tokens แล้วแต่ component ย่อยยัง hardcode hex เดิม, โฟลเดอร์ `client/public/` มีสื่อเก่าไม่ได้ใช้งาน >160 MB (`hero-highlight-2025.mp4` 94.82 MB ฯลฯ), `<img>` 13 จุดไม่มี `width`/`height`, `confetti()` และ `scrollIntoView` ยังไม่เช็ค `prefers-reduced-motion`
- **Positive Technical Findings**:
  - การจัดการ `prefers-reduced-motion` ใน `index.css:646-650, 2892-2900` และหยุดวิดีโอ Hero ใน `App.jsx:2312-2317` ทำได้ดีโดยไม่ใช้ `* { animation-duration: 0.01ms }`
  - `0` การใช้ `will-change` / `backdrop-filter` ฟุ่มเฟือย; `overflow-x: clip` และ `.eas-table-scroll` กันตารางล้นแนวนอนได้เรียบร้อย; `@base-ui/react` Portal ใน `EditorialSelect` แก้ปัญหา select โดนตัดในโมดอลได้ดี
