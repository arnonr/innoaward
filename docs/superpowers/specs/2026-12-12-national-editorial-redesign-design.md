# Design Spec: ยกระดับ KMUTNB Innovation Awards 2027 สู่เวทีระดับชาติ (Editorial Prestige & Full Conversion Overhaul)

**วันที่:** 2026-12-12  
**สถานะ:** Draft รอการอนุมัติ  
**ขอบเขตระบบ:** KMUTNB Innovation Awards 2027 (ประจำปี พ.ศ. 2570 — Frontend Visual Architecture, Conversion & Data Integrity, Social Shareability, และ Server Guardrails)

---

## 1. Intent, Visual World & Direction Contract

### เป้าหมายหลัก
ยกเครื่อง UX/UI ของ **KMUTNB Innovation Awards 2027** จากภาพลักษณ์ AI-slop ไซไฟนีออน ให้เป็น **เวทีประกวดสิ่งประดิษฐ์และนวัตกรรมระดับชาติของ มจพ.** ที่สง่างาม น่าเชื่อถือ ปลอด AI Slop และออกแบบเส้นทาง Conversion เพื่อเพิ่มยอดเข้าชม, การแชร์ต่อทาง LINE/Facebook, และการสมัครส่งผลงานจริงทั้งบน Desktop (`1440px`) และ Mobile (`390px`)

### Direction Contract
- **THESIS:** เปลี่ยนหน้าแรกจากจอโฮโลแกรมจำลองที่ซ้ำข้อความตัวเอง เป็น **เวทีแถลงข่าวระดับชาติ + โรงฉายฟุตเทจงานจริง** ที่พิสูจน์ขนาดและมาตรฐานงานตั้งแต่ 3 วินาทีแรกบนพื้น Editorial Light อ่านสบายตาคู่กับเวทีวิดีโอสีเข้มสง่า
- **OWN-WORLD:** ระบบสีสถาปัตยกรรม มจพ. — พื้นขาวงาช้างสถาปัตยกรรม (`#F8F7F4`), กระดาษเนื้อหาขาวบริสุทธิ์ (`#FFFFFF`), แถบข้อมูลศิลาอ่อน (`#EFECE6`), เวทีพิธีการสีเข้มด้าน (`#0E1525` / `#162036`), หมึกหลัก (`#111827`), สีอัตลักษณ์ **แสดประดู่แดง มจพ. (`#C2410C` บนพื้นสว่าง / `#EA580C` บนพื้นเข้ม)** และ **ทองเกียรติยศ (`#9A6B16` บนพื้นสว่าง / `#E2B44B` บนพื้นเข้ม)** — ตัดนีออน `#00F5A0` / `#00D9F5`, แสงฟุ้ง 3 ลูก, `backdrop-filter` ตกแต่ง, และภาษา HUD/Sci-Fi ออก 100%
- **STORY:** ผู้เข้าชมเข้าใจภายใน 5 วินาทีว่า มจพ. เปิดเวทีระดับชาติครบ 3 ประเภท (บุคคลทั่วไป / อุดมศึกษา / ต่ำกว่าอุดมศึกษา มัธยม-อาชีวะ) เงินรางวัลรวม 255,000 บาท (18 รางวัล) บังคับมี Prototype → เห็นผลงานต้นแบบจริงของปี 2569 → ดาวน์โหลดแบบฟอร์มและดูเกณฑ์ 100 คะแนนได้ทันที → สมัครฟรีและบันทึกแบบร่างโดยไม่กลัวข้อมูลรั่วหรือสูญหาย
- **FIRST VIEWPORT:**
  - **Header ขาวบริสุทธิ์ (`#FFFFFF`)** เส้นคั่น 1px วางโลโก้ `/logo-68.png` แนบเนียนไร้กรอบขาวตัดฉับ เมนู Desktop กระชับ (≤ 6 รายการหลัก) โฟกัสที่ปุ่มหลักสีแสด มจพ. (**"สมัครประกวด"**)
  - **Hero Split Asymmetric (7:5 บน Desktop, เรียงตรงเน้น CTA บน Mobile 390px):**
    - *ฝั่งซ้าย:* พาดหัวไทย-อังกฤษชุดเดียวไม่ซ้ำซ้อน + ป้ายถ้วยรางวัลที่เชื่อมกับสวิตช์ `royalTrophyPublished` + แถบสรุป 3 ตัวเลขจริง (`255,000 บาท` / `3 ประเภท` / `5 หมวด`) + นับถอยหลังภาษาไทย (`วัน / ชม. / นาที / วิ`) + ปุ่มหลัก **"สมัครส่งผลงาน"** + ปุ่มรอง **"ดาวน์โหลดคู่มือและแบบฟอร์ม"** + ปุ่ม **"แชร์ให้ทีม / อาจารย์"**
    - *ฝั่งขวา:* **Real Stage Cinema Preview** แสดงฟุตเทจจริงงาน Pitching ปี 2569 (`/highlight-2569.mp4` คู่ poster `/technopark-bg.jpg`) กดเปิดรับชมเต็มจอได้ใน 1 คลิก (ไม่มีข้อความซ้ำ ไม่มีปุ่มหลอกใน Canvas)
- **FORM:** Architectural National Award Editorial (สว่างภูมิฐานสลับเวทีโรงฉายสีเข้ม, ไม่มี kicker/eyebrow เหนือหัวข้อ `<h2>`, ไม่มี nested card ในการ์ด 5 หมวด, ใช้เส้นตาราง hairline ledger สำหรับประเภทการแข่งขันและรางวัล)
- **FINISH:** ตรวจทานผ่าน Live Browser (Desktop `1440×900` + Mobile `390×844`), รัน `impeccable detect --json client/src` (0 findings), รัน `bun test` + `npm run lint` + `node --test` + `npm run build`, และสร้าง [DESIGN.md](file:///Users/macbook-arnon/Projects/innoaward/DESIGN.md) อธิบายระบบออกแบบใหม่

---

## 2. Work Size

**ขนาดงาน:** Full-Stack UX/UI Redesign + Conversion & Data Integrity Overhaul — ครอบคลุมระบบ Design Tokens & Clean CSS Rewrite, ลบ WebGL `HeroThreeStage`/`DomainLivingCardBg`, ยกเครื่อง Home/Guidelines/Hall of Fame/Modals, แก้ Data Integrity & Video URL & PDPA Masking (Frontend + Backend), Open Graph Social Share, และการสร้าง `DESIGN.md`

---

## 3. Design System Tokens & Anti-Slop Craft Rules

### 3.1 Named Color Palette (Hex Tokens)
- `--bg-canvas`: `#F8F7F4` (Architectural Alabaster)
- `--bg-surface`: `#FFFFFF` (Pure Editorial Sheet)
- `--bg-subtle`: `#EFECE6` (Stone Ledger Band)
- `--bg-stage`: `#0E1525` / `--bg-stage-elevated`: `#162036` (Ceremonial Stage & Cinema Band — ไม่มี radial glow orbs)
- `--ink-primary`: `#111827`, `--ink-secondary`: `#374151`, `--ink-muted`: `#6B7280` (WCAG AA >= 4.5:1)
- `--ink-on-dark`: `#F8FAFC`, `--ink-on-dark-muted`: `#CBD5E1`
- `--kmutnb-vermilion`: `#C2410C` (Light CTA — contrast 5.2:1 กับตัวอักษรขาว), `--kmutnb-vermilion-hover`: `#9A3412`, `--kmutnb-vermilion-bright`: `#EA580C` (Dark Stage Accent)
- `--honor-gold`: `#9A6B16` (Light Accent — ผ่าน WCAG AA), `--honor-gold-bright`: `#E2B44B` (Dark Stage Accent)
- `--border-hairline`: `#E5E0D8`, `--border-dark-hairline`: `rgba(255, 255, 255, 0.14)`

### 3.2 Typography (Zero AI-Cliché Defaults)
- **Display Latin & Tabular Numerals:** `Archivo` (`600;700;800`) — โครงสร้างวิศวกรรมไทย-เยอรมันเฉพาะตัวของ มจพ.
- **Display & UI Thai:** `Anuphan` (`500;600;700`) — ฟอนต์ไทยร่วมสมัยโดย Cadson Demak คมสง่าแบบงานนิทรรศการระดับชาติ
- **Body & Guidelines Thai:** `Sarabun` (`400;500;600;700`) — อ่านกติกาสบายตาที่สุดสำหรับเยาวชนและนักวิชาการไทย
- **กฎเข้มงวด:** `letter-spacing: 0` บนข้อความไทยทุกจุด, `font-variant-numeric: tabular-nums` บนตัวเลขนับถอยหลัง/เงินรางวัล/คะแนน, ห้าม gradient text, ห้าม monospace เป็นของตกแต่ง

### 3.3 Craft Floor Bans Enforced
- ลบ **kicker / eyebrow badge** เหนือทุกหัวข้อ `<h2>` ทั้งเว็บ (ให้หัวข้อพูดด้วยตัวเอง)
- ลบ **nested card** ในการ์ด 5 หมวดนวัตกรรม (ใช้ภาพเต็มกรอบ + gradient scrim ด้านล่าง + ข้อความอ่านชัดบนพื้นเดียว)
- ลบ `border-left`/`border-right` หนาเกิน 1px, ลบ `backdrop-filter` ตกแต่ง, ลบแสงเรือง `box-shadow` 0-offset, และปรับแต่ง `::selection`, `caret-color`, `:focus-visible`, custom scrollbar ให้เข้าชุดสี
- ลบ `client/src/components/HeroThreeStage.jsx`, `client/src/components/heroThreeStageConfig.js`, `client/src/components/heroThreeStageConfig.test.mjs`, และ `client/src/components/DomainLivingCardBg.jsx` (ถอด WebGL ทั้ง 6 ตัวออก ลดภาระมือถือใน LINE WebView 100%)

---

## 4. Information Architecture & Section-by-Section Redesign

### 4.1 Header (Desktop ≤ 6 Primary Nav Items, Mobile 390px Clean)
- ซ้าย: `/logo-68.png` บนพื้นขาวสะอาด (ไร้กรอบขาวตัดฉับ) + ชื่อโครงการย่อ
- กลาง (5 ลิงก์): `หน้าแรก`, `กติกาและรางวัล`, `กำหนดการ`, `ประกาศผล`, `คลังผลงาน` *(ส่วน `ติดต่อ & ดาวน์โหลด` เข้าถึงได้ทั้งจาก Footer, แถบ Hero, และจุดดาวน์โหลดบนหน้าแรก/กติกา หรือมีลิงก์ใน Mobile Drawer)* — หรือคงเมนูครบโดยจัดวาง 5 ลิงก์หลัก + ขวา: `ตรวจสถานะ` (link/button), `เข้าสู่ระบบ`, และ **`สมัครประกวด`** (ปุ่มแสด มจพ. `#C2410C` เด่นปุ่มเดียว)
- Mobile `390px`: แสดงโลโก้ + ปุ่ม **`สมัครประกวด`** + ปุ่ม Hamburger (`>= 44×44px`), ไม่มี horizontal overflow, และ `Escape` ปิด `mobileNavOpen` ได้

### 4.2 Home Page (5 High-Impact Sections)
1. **Dark Ceremonial Hero Stage (`#0E1525`):**
   ```text
   ┌──────────────────────────────────────────────────────────────────────┐
   │ [🏆 ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.] (ผูก royalTrophyPublished) │
   │ KMUTNB INNOVATION AWARDS 2027                    ┌─────────────────┐ │
   │ เวทีประกวดสิ่งประดิษฐ์และนวัตกรรมระดับชาติ มจพ.    │ [Real 2569      │ │
   │ เปิดรับ บุคคลทั่วไป • อุดมศึกษา • มัธยมศึกษา/ปวช./ปวส. │  Stage Video   │ │
   │                                                  │  ▶ รับชมไฮไลท์] │ │
   │ 255,000 บาท (18 รางวัล) • 3 ประเภท • 5 หมวดนวัตกรรม └─────────────────┘ │
   │ [ 78 วัน : 00 ชม. : 45 นาที : 56 วิ ] ปิดรับ 28 ก.พ. 2570            │
   │ [ 🚀 สมัครส่งผลงานฟรี ]  [ 📄 ดาวน์โหลดคู่มือและแบบฟอร์ม ]  [ 🔗 แชร์ ]  │
   └──────────────────────────────────────────────────────────────────────┘
   ```
   - ข่าวล่าสุด 1 แถวปิดท้าย Hero (คลิกไปหน้า `#/announcements`)
2. **3 ประเภทการแข่งขัน & สิทธิ์ชิงรางวัล (Light Editorial Hairline Ledger `#FFFFFF` / `#F8F7F4`):**
   - ตาราง/แถบสถาปัตยกรรม 3 คอลัมน์แสดงจาก `dynamicLevels`: `บุคคลทั่วไป (105,000 ฿)`, `อุดมศึกษา (75,000 ฿)`, `ต่ำกว่าอุดมศึกษา มัธยม/ปวช./ปวส. (75,000 ฿)` พร้อมป้ายชัดว่า **นักเรียนมัธยม/อาชีวะสมัครได้** และ **ทุกประเภทต้องมีชิ้นงานต้นแบบ (Prototype)**
3. **5 หมวดนวัตกรรมเป้าหมาย (Full-Bleed Editorial Photo Spread):**
   - แสดงจาก `activeDomains` (API `/api/config`), ไม่มี nested inner box, ไม่มี WebGL shader, หัวข้อ `<h3>` เรียงลำดับถูกต้อง (h1 -> h2 -> h3), คลิกเปิด **Domain Detail Modal** โทนสว่าง Editorial (แสดง Shared Criteria + Example Works + Overlap Hint + Conditional Extra Criteria)
4. **Dark Ceremonial Cinema Band — บรรยากาศเวทีจริง & ผลงานต้นแบบผู้ชนะปี 2569 (`#0E1525`):**
   - ยกขึ้นมาจากท้ายหน้ามาเป็นจุดพิสูจน์กลางหน้า ลดป้ายรกบนโปสเตอร์เหลือเพียงชื่อคลิปและปุ่มเล่นสะอาดตา + แสดง 6 ผู้ชนะจริงปี 2569 (ไม่มีข้อมูลทดสอบ `KMUTNB-2570-8977` รูปแตก!)
5. **เตรียมความพร้อม 4 ขั้นตอน (ลำดับ `01–04`):**
   - แสดงขั้นตอน 01–04 พร้อม **ปุ่มดาวน์โหลด `Proposal_Template_2570.docx` และ `KMUTNB_Innovation_Awards_2027_Guidelines.pdf` โดยตรงในขั้นที่ 2** และปุ่ม **"สมัครส่งผลงาน"** ปิดท้าย

### 4.3 Guidelines (`#/guidelines`), Hall of Fame (`#/halloffame`) & Footer
- **Guidelines:** พื้นสว่าง Editorial (`#F8F7F4`), Sticky sub-nav สะอาดตา, **Section 5 แสดงเกณฑ์การตัดสิน 100 คะแนนจริงจาก `rubricCriteria`** (แทนที่ `"Coming Soon"`!) พร้อมแถบ Progress Bar `role="progressbar"` และวางปุ่มดาวน์โหลด Proposal `.docx` + Guidelines `.pdf` ใน Section 4
- **Hall of Fame:** แสดงเฉพาะปีที่มีผลงานจริงจาก API (ลบปีว่าง `2567`, `2566` ออกจากตัวกรอง), รวมตัวกรองหมวดหมู่เป็น 5 หมวดไทยหลัก (จับคู่ legacy 2569 อัตโนมัติผ่าน `relatedCategoryIds`) แทน dropdown 11 รายการ
- **Footer:** พื้นเข้มสง่า (`#0E1525`), ลบตัวเลขเข้าชมปลอม `"128,686+ เข้าชม"`, อัปเดตลิขสิทธิ์เป็น `© 2570 (2027) อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ`, คงช่องทางติดต่อทางการและศูนย์ดาวน์โหลด

---

## 5. Conversion, Data Integrity, Privacy (PDPA) & Social Shareability Fixes

### 5.1 Server & DB Fixes (`server/`)
1. **ทำความสะอาดข้อมูลทดสอบ (`KMUTNB-2570-8977`):**
   - ลบ record ทดสอบ `KMUTNB-2570-8977` (`SolarSmart` / `/winner-solar.jpg`) ที่หลุดค้างอยู่ใน DB ออก, และใน `winners.controller.ts` ให้แสดงเฉพาะ `AWARDED` ที่อยู่ในปีที่ `status === 'COMPLETED'` หรือ `year <= 2569` (หรือเมื่อปี 2570 ประกาศผลจริงแล้ว) เพื่อไม่ให้ข้อมูลทดสอบระหว่างเปิดรับสมัครหลุดขึ้นหน้าแรก
   - ใน `server/prisma/seed.ts`: ปรับชื่อทีมตัวอย่างปี 2569 รหัส `KMUTNB-2569-0002` เป็น `"ทีมพัฒนาเครื่องเชื่อมท่อ HDPE (มจพ.)"` หากสมควร หรือคงตามชื่อทีมจริงในวิดีโอ (หมายเหตุ: จาก `hdpe-poster.jpg` ชื่อทีมจริงในภาพคือ `"เขาชื่ออะไร"` — คงชื่อทีมจริงตามประวัติศาสตร์ปี 2569 ไว้และเก็บเฉพาะข้อมูลจริง 6 ทีม 2569!)
2. **คงระบบ Mask เลขบัตร ปชช. เดิม (`maskIdCard`) และเพิ่ม PDPA Notice:**
   - ระบบหลังบ้านใน [dossier-utils.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/submissions/dossier-utils.ts) มี `maskIdCard` (`5-1601-XXXXX-XX-X`), `maskPhone` และ `maskEmail` ทำงานอยู่แล้วบน Public routes (`GET /api/submissions/status/:code` และ `GET /api/submissions/:id`) จึง **คงรูปแบบเดิมไว้ไม่แก้ contract ของเทสต์** และเพิ่มการแจ้งวัตถุประสงค์ PDPA ชัดเจนที่ฟอร์ม Step 2 ฝั่งหน้าเว็บ
3. **รองรับ Video URL ควบคู่การอัปโหลดไฟล์ MP4 (`submissions.schema.ts` & `submissions.controller.ts`):**
   - Path อัปโหลดไฟล์ในระบบใช้ `/api/uploads/files/...` (ตาม `uploads.controller.ts`) และให้ระบบหลังบ้านรับ `videoUrl` ได้ทั้ง path `/api/uploads/...` (`/uploads/...`) และลิงก์วิดีโอ `https://...` / `http://...` ทั่วไป (เช่น YouTube, Google Drive, OneDrive, Vimeo) โดยปฏิเสธ scheme ที่ไม่ปลอดภัย (เช่น `javascript:`, `data:`)
4. **บังคับ `advisorName` เมื่อ `educationLevel === 'below_higher'`:**
   - ตรวจใน `validateSubmissionStep` (`submissionDossierUtils.js`) และ `submissions.controller.ts` (`isDraft === false`) ให้ต้องระบุชื่ออาจารย์ที่ปรึกษาอย่างน้อย 1 ท่านสำหรับประเภทต่ำกว่าอุดมศึกษา (มัธยม/อาชีวะ)
5. **ล้างข้อมูลส่วนบุคคลจริง (Full PII Scrubbing):**
   - แทนที่ข้อมูลส่วนบุคคลจริง (ชื่ออาจารย์, เลขบัตร ปชช., เบอร์โทรศัพท์, อีเมลส่วนตัว/ภาควิชา) ใน record ตัวอย่าง `KMUTNB-2569-0002` ของ [seed.ts](file:///Users/macbook-arnon/Projects/innoaward/server/prisma/seed.ts) และใน [submissions.test.ts](file:///Users/macbook-arnon/Projects/innoaward/server/tests/submissions.test.ts) ด้วยข้อมูลสมมติ / ข้อมูลติดต่อกลางของสถาบัน โดยยังคงชื่อผลงานจริงและคณะตามประวัติศาสตร์ปี 2569 ไว้ครบถ้วน พร้อม re-seed PostgreSQL (`bun run seed`) เพื่อล้างค่าออกจากฐานข้อมูล

### 5.2 Client Conversion, Modal, Form & PDPA Fixes (`client/`)
1. **Auth & Submission Portal Modal (`App.jsx`):**
   - Auth Modal: ใส่หัวข้อ Modal ชัดเจน, แยกปุ่มปิด `X` (`44×44px`) ไม่ให้ทับเนื้อหา, ถอดกล่อง Checklist สีส้มยาวๆ ออกเหลือข้อความสร้างความมั่นใจ 1 บรรทัด (*"สมัครฟรี • บันทึกแบบร่างกลับมาแก้ไขได้ถึง 28 ก.พ. 2570"*), ปรับความสูง Modal ให้ปุ่ม **"สร้างบัญชีและดำเนินการต่อ"** มองเห็นเต็มปุ่มที่ `1440×900`
   - คลิกพื้นหลัง `.modal-overlay` ปิด Modal ได้ทุกตัว (พร้อม confirm guard เมื่ออยู่ในฟอร์มที่แก้ไขค้างไว้) และเพิ่ม `mobileNavOpen` ใน `Escape` handler
   - **Zero Fake Success / Zero Fake Status:** ลบ `.catch()` ที่สร้างรหัสปลอม + จุดพลุหลอกใน `handleSubmission` และลบการสร้างสถานะ `"SUBMITTED"` ปลอมใน `executeStatusSearch`
   - **Step 1–3 Friction Reduction:**
     - Pre-fill ข้อมูลจากตอนสมัครสมาชิก (`user.fullName`, `user.email`, `user.phone`, `user.institution`) เข้า Step 1–2 อัตโนมัติ
     - ใส่ปุ่มดาวน์โหลด `Proposal_Template_2570.docx` ในช่องข้อเสนอโครงการ Step 3
     - Step 3 Video field (`ArtifactUploadField.jsx` หรือตัวสลับใน Step 3) รองรับ 2 โหมด: **[อัปโหลดไฟล์วิดีโอ (.mp4/.mov)]** และ **[วางลิงก์ YouTube / Google Drive]** + แปลง Error DevOps (`413 Payload Too Large — Nginx`, `รีสตาร์ทเซิร์ฟเวอร์ Backend`) เป็นภาษาไทยเข้าใจง่ายสำหรับนักเรียน
     - ลบปุ่ม **"+ ภาพหุ่นยนต์/AI" / "+ ภาพห้องปฏิบัติการ" / "+ ภาพทีมวิจัย"** ออกจากช่องรูปต้นแบบ Step 3
     - พับช่องผู้ประสานงานรองหลังปุ่ม `"+ เพิ่มผู้ประสานงานสำรอง (ถ้ามี)"` และซ่อนช่องอัปโหลดไฟล์รอบ 2 (Poster / Presentation) ใน Step 3 เริ่มต้น (แสดงเมื่อผ่านรอบ 1 แล้วหรือใน Status Dossier)
   - **PII & PDPA Hygiene (Full Scrubbing):** แทนที่ชื่อ/เบอร์/อีเมล/เลขบัตร ปชช. ของอาจารย์จริงด้วยข้อมูลสมมติและอีเมลกลางทั้งใน placeholders ของ [App.jsx](file:///Users/macbook-arnon/Projects/innoaward/client/src/App.jsx), ข้อมูล `FALLBACK_DOSSIERS['KMUTNB-2569-0002']` ใน [submissionDossierUtils.js](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.js) และ [submissionDossierUtils.test.mjs](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.test.mjs) พร้อมใส่ข้อความแจ้งวัตถุประสงค์ PDPA ชัดเจนใต้ช่องเลขบัตร ปชช.
   - **Reconcile `FALLBACK_WINNERS` กับ `FALLBACK_DOSSIERS`** ให้ `KMUTNB-2569-0003..0006` ตรงกัน, แก้ Heading hierarchy (`h1 -> h2 -> h3`), ลบไอคอนซ้ำ, และใช้ `วัน / ชม. / นาที / วิ`

### 5.3 Social Shareability & Mobile Polish (`client/index.html`, `client/public/favicon.svg`, `client/vite.config.js`, `client/src/App.jsx`, `client/src/index.css`)
- **Custom Favicon:** ออกแบบ/แทนที่ [favicon.svg](file:///Users/macbook-arnon/Projects/innoaward/client/public/favicon.svg) (ปัจจุบันเป็นไอคอนสายฟ้าสีม่วงของ Vite) ด้วยตราสัญลักษณ์เรขาคณิตสีแสดประดู่แดง มจพ. + ทองเกียรติยศ (`#C2410C` / `#E2B44B` / `#0E1525`) และชี้ `<link rel="icon">` ไปที่ `/favicon.svg`
- **Open Graph & LINE/FB Share Cards:** เพิ่ม meta tags ใน [index.html](file:///Users/macbook-arnon/Projects/innoaward/client/index.html) (`og:type`, `og:title`, `og:description`, `og:url`, `og:image`, `twitter:card: summary_large_image`) โดยใช้ `VITE_SITE_URL` (ค่าเริ่มต้น `https://technopark.kmutnb.ac.th`) + `VITE_BASE_PATH` สร้างเป็น Absolute URL (เช่น `https://technopark.kmutnb.ac.th/innoawards/technopark-bg.jpg`) ผ่านปลั๊กอิน `transformIndexHtml` ใน `client/vite.config.js` เพื่อให้ LINE และ Facebook อ่านรูป Preview ได้จริง
- เพิ่มฟังก์ชันแชร์ (`navigator.share` + ลิงก์ LINE Share + คัดลอกลิงก์พร้อม toast) บน Hero และ Modal ผลงานผู้ชนะ
- Mobile `390×844`: `0px` horizontal overflow, Touch targets `>= 44×44px`, Modal ทุกตัว (รวม Judge/Admin, Domain Detail, Winner, Status) ปรับโทนเข้ากับ Editorial Theme ใหม่คมชัดอ่านง่ายทุก state

---

## 6. Design Calls Made by Agent (for User Review)

1. **ระบบฟอนต์ `Archivo` + `Anuphan` + `Sarabun`:** แทนที่ฟอนต์ AI-cliché เดิมและฟอนต์ที่ไม่ได้โหลดจริงใน 3D canvas พร้อมถอด `letter-spacing` ที่เป็นบวกออกจากข้อความไทยทุกจุด
2. **สีอัตลักษณ์ มจพ. แสดประดู่แดง (`#C2410C` / `#EA580C`) + ทองเกียรติยศ (`#9A6B16` / `#E2B44B`):** บนพื้นขาวงาช้าง (`#F8F7F4`) สลับเวทีสีเข้มด้าน (`#0E1525`), ถอดนีออนเขียวมิ้นต์-ฟ้า, radial glow orbs, kicker เหนือ `<h2>` และ nested cards ออกทั้งหมด
3. **ใช้ `/technopark-bg.jpg` + วิดีโองานจริง `/highlight-2569.mp4` ใน Hero:** แทน `/hero-bg.jpg` (แสงไซไฟ) และ `/hero-poster.jpg` (มีตัวเลข 2025 สีเขียวติดอยู่)
4. **คง `royalTrophyPublished` toggle และระบบ Shared/Per-Category Criteria ที่เพิ่งสร้างไว้ 100%:** แสดงผลภายในดีไซน์ Editorial Prestige ใหม่ทั้งหมด
5. **คง `maskIdCard` เดิม + รับ Video URL แบบปลอดภัย + แทนที่ `favicon.svg` + ใช้ `VITE_SITE_URL` สำหรับ OG Tags:**
   - คงรูปแบบ mask เดิมของ `maskIdCard` (`5-1601-XXXXX-XX-X`) เพื่อไม่ให้กระทบ test contract เดิม, รับลิงก์วิดีโอ `https://`/`http://` ทั่วไป (เช่น YouTube, Drive, OneDrive, Vimeo) และ `/api/uploads/...` โดยบล็อก scheme อันตราย (`javascript:`/`data:`), สร้าง custom `favicon.svg` สีแสด-ทอง มจพ. แทนไอคอนม่วงของ Vite, และสร้าง absolute `https://` OG image URL ด้วย `VITE_SITE_URL` (default `https://technopark.kmutnb.ac.th`) ผ่าน `vite.config.js`
   - กรอง record ทดสอบ `KMUTNB-2570-8977` ออกจากแท่นผู้ชนะและ DB พร้อมทำ **Full PII Scrubbing** แทนที่ชื่อ/เลขบัตร ปชช./เบอร์โทร/อีเมลจริงใน `seed.ts`, PostgreSQL DB, `FALLBACK_DOSSIERS`, test suites และ form placeholders ด้วยข้อมูลสมมติและติดต่อกลาง
