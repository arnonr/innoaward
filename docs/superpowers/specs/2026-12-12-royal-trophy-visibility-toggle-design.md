# Design Spec: การซ่อนและเปิดเผยชื่อถ้วยพระราชทานฯ รายปี (Year-Scoped Royal Trophy Visibility Toggle)

**วันที่:** 2026-12-12  
**สถานะ:** Draft รอการอนุมัติ  
**ขอบเขตระบบ:** KMUTNB Innovation Awards 2027 (ประจำปี พ.ศ. 2570 และรองรับ Multi-Year Rollover)

---

## 1. Intent & Why

### เป้าหมายหลัก
ซ่อนข้อความที่ระบุว่าเป็น **"ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี" / "ถ้วยพระราชทานฯ" / "Royal Trophy"** ออกจากการประชาสัมพันธ์และระบบของ **โครงการปี 2570** ทั้งหมดเป็นการชั่วคราว (เพื่อปฏิบัติตามระเบียบระหว่างรอหนังสืออนุญาตอย่างเป็นทางการจากสำนักพระราชวัง) โดยให้แสดงคำกลางว่า **"ถ้วยรางวัลเกียรติยศ"** แทนสำหรับรางวัลชนะเลิศประเภทบุคคลทั่วไป และเมื่อได้รับหนังสืออนุญาตแล้ว แอดมินสามารถกดเปิดสวิตช์เดียวเพื่อเผยแพร่ชื่อเต็มถ้วยพระราชทานฯ กลับมาได้ทันทีโดยไม่ต้องแก้โค้ด

### ขอบเขต
- **ซ่อนเฉพาะปีการแข่งขันที่ยังไม่ได้รับอนุญาตเผยแพร่** (`royalTrophyPublished = false` — ค่าเริ่มต้นสำหรับปี **2570** และปีใหม่ในอนาคต)
- **คงข้อมูลประวัติศาสตร์ปี 2566–2569 ไว้ตามข้อเท็จจริง** (`royalTrophyPublished = true` สำหรับปี 2569 ลงไป — คลังผลงานผู้ชนะปี 2569, วิดีโอไฮไลท์งานปี 2569, และประกาศผลรางวัลปี 2569)

---

## 2. Work Size

**ขนาดงาน:** โปรเจกต์ย่อย Full-stack — ครอบคลุม Prisma Schema + Seed, Backend Masking Helper + Config/Announcements/Winners/Submissions/Judging APIs + Admin Toggle Endpoint, Frontend Fail-Closed Defaults + `index.html` + `HeroThreeStage.jsx` 3D Glass Textures + `App.jsx` Public & Admin Toggle UI, และ Unit/Integration Tests

---

## 3. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Year-Scoped Visibility Flag (`royalTrophyPublished`):** เพิ่มคอลัมน์ `royalTrophyPublished Boolean @default(false)` บน `CompetitionYear` (`2570 = false`, `2569..2566 = true`, และปีใหม่จากการ rollover เริ่มต้นที่ `false` เสมอ)
2. **Zero-Leak Server-Side Masking:** เมื่อ `royalTrophyPublished === false` ทุก Public API ของปีนั้น (`GET /api/config`, `GET /api/announcements`, `GET /api/news`, `GET /api/announcements/:id`, `GET /api/winners`, `GET /api/submissions/status/:code`, `GET /api/submissions/mine`, `POST /api/judging/publish-round`) ต้องแทนที่ข้อความถ้วยพระราชทานฯ และพระนามฯ เป็น **"ถ้วยรางวัลเกียรติยศ"** ตั้งแต่ฝั่ง Server (ตรวจ Network Tab ก็ไม่พบข้อความหลุด)
3. **Fail-Closed Frontend Rendering (Zero Flash):** ค่าเริ่มต้นฝั่ง Client (`App.jsx`, `HeroThreeStage.jsx`, `submissionDossierUtils.js`, `index.html`) เป็น `royalTrophyPublished = false` และใช้คำว่า **"ถ้วยรางวัลเกียรติยศ"** เพื่อไม่ให้เกิดการแวบเห็นชื่อถ้วยพระราชทานฯ ก่อน API ตอบกลับ
4. **3D Glass Stage Sync (`HeroThreeStage.jsx`):** ส่ง prop `royalTrophyPublished` เข้า `HeroThreeStage` เพื่อเปลี่ยนข้อความบนจอกระจก 3D (`createHeroMainGlassTexture` และ `createBreakthroughGlassTexture`) แบบไดนามิกทันทีที่เปิด/ปิดสวิตช์
5. **1-Click Admin Toggle (`PATCH /api/config/royal-trophy`):** เพิ่มการ์ดสวิตช์เปิด-ปิดในแท็บตั้งค่าแอดมิน (`judgingTab === 'setup'`) แสดงสถานะชัดเจน (`🔒 ซ่อนไว้ชั่วคราว (แสดงเป็น "ถ้วยรางวัลเกียรติยศ")` vs `👑 เผยแพร่สู่สาธารณะแล้ว`) พร้อมอัปเดตหน้าเว็บ, จอ 3D, และข่าวประกาศทันทีเมื่อบันทึก (และคง Year-State Isolation)
6. **Preserve Canonical DB Data:** คงค่า `isRoyalTrophy: true` ของประเภทบุคคลทั่วไป และข้อความต้นฉบับใน DB (เช่น ประกาศปี 2570 และ `CompetitionYearLevel`) ไว้ครบถ้วน เพื่อให้ตอนกดเปิด `royalTrophyPublished = true` ชื่อเต็มถ้วยพระราชทานฯ กลับมาครบทุกจุดโดยไม่เสียข้อมูล
7. **อัปเดตไฟล์ PDF ดาวน์โหลดปี 2570 ([KMUTNB_Innovation_Awards_2027_Guidelines.pdf](file:///Users/macbook-arnon/Projects/innoaward/client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf)):** แก้ไขไฟล์ด้วย TPPdfCraft MCP tools (สำรองไฟล์ต้นฉบับก่อนบันทึกและตรวจภาพเรนเดอร์ทุกหน้า) เพื่อนำข้อความ `Royal Trophy of HRH Princess Maha Chakri Sirindhorn` ออกเป็น `Honorary Trophy & KMUTNB Trophy` พร้อมอัปเดตข้อมูลให้ตรงกับกติกาปี 2570 จริง (3 ประเภทการแข่งขัน, เงินรางวัลรวม 255,000 THB / 18 awards, 5 หมวดนวัตกรรมเป้าหมายไม่มี Others, และเงื่อนไขต้องมีชิ้นงานต้นแบบ Prototype)

### Non-Goals
- ไม่แก้ไขหรือซ่อนข้อมูลประวัติศาสตร์ปี 2566–2569 (Hall of Fame 2569, วิดีโอไฮไลท์ 2569, ข่าวประกาศผล 2569)
- ไม่เปลี่ยนโครงสร้าง 3 ประเภทการแข่งขัน, เงินรางวัล 255,000 บาท (18 รางวัล), หรือถ้วยรางวัลของประเภทอุดมศึกษาและต่ำกว่าอุดมศึกษา (`ถ้วยรางวัล มจพ.`)
- ไม่เปลี่ยนระบบสี `gold-tier` ของประเภทบุคคลทั่วไป (ยังเป็นประเภทระดับสูงสุด เงินรางวัลชนะเลิศ 40,000 บาท)
- ไม่ทำ dynamic SSR สำหรับ `<meta name="description">` ใน `index.html` (ไฟล์ `index.html` เป็น static HTML จะแก้เป็นคำกลาง `"ถ้วยรางวัลเกียรติยศ"` ไว้ก่อน และระบุหมายเหตุว่าหากต้องการให้ preview ลิงก์ LINE/FB แสดงชื่อถ้วยพระราชทานฯ หลังได้รับอนุญาต ให้แก้ 1 บรรทัดนี้ตอนนั้น)

### Anti-Goals
- ห้ามมีคำว่า `ถ้วยพระราชทาน`, `พระเทพ`, `สมเด็จพระกนิษฐา`, `กรมสมเด็จ`, `สยามบรมราชกุมารี`, หรือ `Royal Trophy` หลุดออกมาใน Public UI, 3D Canvas Texture, `index.html`, หรือ Public API JSON Response ของปีที่ `royalTrophyPublished === false`
- ห้ามให้การสลับปีไปดู 2569 ในหน้า Judge/Admin ไปเปิด `royalTrophyPublished` ของหน้าสาธารณะปี 2570
- ห้ามมีคำว่า `โล่` ในข้อความที่เพิ่ม/แก้ไข

---

## 4. Approaches Considered & Decision

- **แนวทาง A (ที่ผู้ใช้เลือก): Year-Scoped DB Flag (`royalTrophyPublished`) + Server-Side Masking + 1-Click Admin Toggle**
  - ซ่อนสนิทตั้งแต่ระดับ API, คงประวัติปี 2569 อัตโนมัติ, และเปิดเผยแพร่ปี 2570 ได้ใน 1 คลิกเมื่อหนังสืออนุญาตมาถึงโดยไม่ต้องแก้โค้ด
- **แนวทาง B (ไม่เลือก): Environment Flag (`.env`)**
  - ต้องแก้ `.env` + rebuild/redeploy เมื่อเอกสารมาถึง และแยกสถานะรายปีไม่ยืดหยุ่น
- **แนวทาง C (ไม่เลือก): แทนที่ข้อความ hardcode ถาวรชั่วคราว**
  - ต้องไล่แก้โค้ดและ DB กลับอีก 15 ไฟล์เมื่อได้รับอนุญาต

---

## 5. Data Model & Copy Rules

### 5.1 Prisma Schema (`server/prisma/schema.prisma`)
- บน `model CompetitionYear`: เพิ่ม `royalTrophyPublished Boolean @default(false)`
- หมายเหตุการอัปเดต DB: ใช้ `bunx prisma db push && bunx prisma generate` (non-destructive ตามแพตเทิร์นของโปรเจกต์ เพื่อไม่กระทบข้อมูลผู้ใช้และผลงานเดิม)
- [seed.ts](file:///Users/macbook-arnon/Projects/innoaward/server/prisma/seed.ts): ตั้ง `royalTrophyPublished: false` สำหรับปี `2570` และ `royalTrophyPublished: true` สำหรับปี `2569`, `2568`, `2567`, `2566`

### 5.2 Shared Constants & Server Masking Helpers (`server/src/modules/config/competition-defaults.ts`)
- Constants ใหม่:
  - `HONORARY_TROPHY_TITLE_TH = 'ถ้วยรางวัลเกียรติยศ'`
  - `HONORARY_TROPHY_SHORT_TH = 'ถ้วยรางวัลเกียรติยศ'`
- Helpers:
  - `maskRoyalTrophyText(text: string | null | undefined, royalTrophyPublished: boolean): string`
    - เมื่อ `royalTrophyPublished === true`: คืนค่าเดิม
    - เมื่อ `royalTrophyPublished === false`: แทนที่รูปแบบข้อความทั้งหมดของถ้วยพระราชทานฯ/พระนามฯ (รวม `ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี`, `ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า...`, `ถ้วยพระราชทานฯ`, `ถ้วยพระราชทาน`, `Royal Trophy`) เป็น `ถ้วยรางวัลเกียรติยศ` / `Honorary Trophy` และตัดพระนามฯ ออกให้หมดอย่างสะอาด (ไม่มีช่องว่างซ้ำซ้อน)
  - `resolvePublicTrophyFields(params: { isRoyalTrophy: boolean; royalTrophyPublished: boolean; trophyTitleTh?: string | null; trophyShortTh?: string | null })`
    - เมื่อ `isRoyalTrophy && !royalTrophyPublished`: คืน `{ trophyTitleTh: HONORARY_TROPHY_TITLE_TH, trophyShortTh: HONORARY_TROPHY_SHORT_TH }`
    - เมื่อ `isRoyalTrophy && royalTrophyPublished`: คืนค่าเดิมหรือ `ROYAL_TROPHY_TITLE_TH` / `ROYAL_TROPHY_SHORT_TH`
    - เมื่อ `!isRoyalTrophy`: คืนค่าเดิมหรือ `KMUTNB_TROPHY_TITLE_TH` / `KMUTNB_TROPHY_SHORT_TH`
  - `maskPrizeBreakdown(breakdown: Record<string, unknown>[], royalTrophyPublished: boolean)`: เมื่อ `!royalTrophyPublished` ให้ map `honorTextTh` ผ่าน `maskRoyalTrophyText`

### 5.3 Exact Copy Mapping (Year 2570: Hidden vs. Published)
| จุดแสดงผล | เมื่อ `royalTrophyPublished = false` (ค่าเริ่มต้นปี 2570) | เมื่อ `royalTrophyPublished = true` (หลังได้รับอนุญาต) |
|-----------|------------------------------------------------------|-----------------------------------------------------|
| `event.grandPrize` | `ถ้วยรางวัลเกียรติยศ` | `ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี` |
| ประเภทบุคคลทั่วไป (`trophyTitleTh` / `trophyShortTh`) | `ถ้วยรางวัลเกียรติยศ` / `ถ้วยรางวัลเกียรติยศ` | `ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า...` / `ถ้วยพระราชทานฯ` |
| ป้าย Hero (`App.jsx`) | `ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.` | `ชิงถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี และถ้วยรางวัล มจพ.` |
| จอกระจก 3D — Spotlight Sub-Card (`HeroThreeStage.jsx`) | `KMUTNB INNOVATION AWARD` | `THE ROYAL INNOVATION AWARD` |
| จอกระจก 3D — Eyebrow (`HeroThreeStage.jsx`) | บรรทัด 1: `★ ชิงถ้วยรางวัลเกียรติยศ (บุคคลทั่วไป) และถ้วยรางวัล มจพ. (อุดมศึกษา • ต่ำกว่าอุดมศึกษา)` / บรรทัด 2: `โครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570` | บรรทัด 1: `★ ชิงถ้วยพระราชทานฯ (บุคคลทั่วไป) และถ้วยรางวัล มจพ. (อุดมศึกษา • ต่ำกว่าอุดมศึกษา)` / บรรทัด 2: `สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี` |
| จอกระจก 3D — Telemetry Card 1 (`HeroThreeStage.jsx`) | `ถ้วยรางวัลเกียรติยศ & ถ้วย มจพ.` | `ถ้วยพระราชทานฯ & ถ้วย มจพ.` |
| จอกระจก 3D — Breakthrough (`HeroThreeStage.jsx`) | `5 หมวดนวัตกรรมเป้าหมาย • ชิงถ้วยรางวัลเกียรติยศ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท` | `5 หมวดนวัตกรรมเป้าหมาย • ชิงถ้วยพระราชทานฯ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท` |
| ไฮไลท์บนหน้าแรกปี 2570 (`App.jsx` Home Highlight) | Chapter chip: `👑 ไฮไลท์เกียรติยศ & 2570`, Metric card: `ถ้วยรางวัลเกียรติยศ` / `ไฮไลท์พิธีมอบรางวัลปี 2569`, Title: ใช้ `ถ้วยรางวัลเกียรติยศ` และ `THE SPARK TO INNOVATION GLORY` *(ส่วนคลังผลงาน 2569 ใน `#/halloffame` คงเดิม)* | แสดง `ถ้วยพระราชทานฯ` และ `THE SPARK TO ROYAL GLORY` ตามปกติ |
| หน้ากติกา Section 3 / กำหนดการ Milestone 6 / ฟอร์มสมัคร Step 1 | ใช้ `ถ้วยรางวัลเกียรติยศ` และ `ถ้วยรางวัล มจพ.` | ใช้ `ถ้วยพระราชทานฯ` และ `ถ้วยรางวัล มจพ.` |
| `client/index.html` (`<meta name="description">`) | `KMUTNB Innovation Awards 2027 - โครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570 ชิงถ้วยรางวัลเกียรติยศ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท` | *(แก้ 1 บรรทัดใน `index.html` เมื่อต้องการให้ลิงก์แชร์แสดงชื่อถ้วยพระราชทานฯ)* |
| `client/public/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf` | ใช้ `Honorary Trophy & KMUTNB Trophy`, `Prize Pool: 255,000 THB (18 Awards)`, `3 Tiers (General Public, Higher Education, Below Higher Education)`, `5 Official Innovation Domains`, `Mandatory Prototype` | *(เมื่อได้รับหนังสืออนุญาตและมีไฟล์ประกาศ PDF ฉบับจริงแล้ว นำไฟล์ทางการมาแทนที่)* |

---

## 6. API Contract & Masking Touchpoints

1. **`GET /api/config?year=<int>` ([config.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/config/config.controller.ts)):**
   - เพิ่ม `event.royalTrophyPublished: boolean` (default `false` หาก `!targetYear`)
   - Mask `event.grandPrize`, `educationLevels[].trophyTitleTh`, `educationLevels[].trophyShortTh`, `educationLevels[].prizeBreakdown[].honorTextTh`, และ `prizes[].title` เมื่อ `!royalTrophyPublished`
   - คง `educationLevels[].isRoyalTrophy` ไว้เป็น boolean บ่งชี้ว่า tier นี้คือ tier ระดับสูงสุด (ใช้กำหนดสี `gold-tier` และให้แอดมินรู้ว่า tier ไหนที่จะเปลี่ยนเป็นถ้วยพระราชทานฯ เมื่อเปิดสวิตช์)

2. **`PATCH /api/config/royal-trophy` (Admin Only — Endpoint ใหม่):**
   - Body: `{ year?: number, royalTrophyPublished: boolean }`
   - Auth `401` / Admin `403` / Year not found `404`
   - อัปเดต `CompetitionYear.royalTrophyPublished` และคืน `{ success: true, message, year, royalTrophyPublished }`

3. **`POST /api/config/years` (Multi-Year Rollover):**
   - ปีใหม่ที่สร้างขึ้นตั้งค่า `royalTrophyPublished: false` เสมอ (ปลอดภัยเป็นค่าเริ่มต้นจนกว่าจะได้รับอนุมัติของปีนั้น)

4. **`GET /api/announcements`, `GET /api/news`, `GET /api/announcements/:id` ([announcements.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/announcements/announcements.controller.ts)):**
   - Mask `title`, `abstract`/`summary`, `content`, และ `roster[].awardTierText` ผ่าน `maskRoyalTrophyText(..., a.competitionYear.royalTrophyPublished)`
   - ปี 2569 (`royalTrophyPublished = true`) ไม่เปลี่ยนแปลง; ปี 2570 (`royalTrophyPublished = false`) ซ่อนคำว่าถ้วยพระราชทานฯ อัตโนมัติและกลับมาเองทันทีเมื่อเปิดสวิตช์

5. **`GET /api/winners` ([winners.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/winners/winners.controller.ts)):**
   - Mask `awardNameTh`, `awardNameEn`, `awardBadgeText`, `prizeDetails`, `trophyShortTh` ตาม `w.competitionYear.royalTrophyPublished` (ปี 2569 คงเดิม)

6. **Submissions & Judging ([dossier-utils.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/submissions/dossier-utils.ts), [submissions.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/submissions/submissions.controller.ts), [judging.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/judging/judging.controller.ts)):**
   - **หลักการ Read-Time Masking (คงข้อมูลต้นฉบับใน DB):** เมื่อบันทึกผลรางวัล Round 3 (`PATCH /api/submissions/:id/status`) หรือประกาศผล (`POST /api/judging/publish-results`) ให้บันทึกค่า canonical ใน DB (`ROYAL_TROPHY_SHORT_TH` เมื่อ `isRoyalTrophy === true` เพื่อไม่ให้ข้อมูลสูญหายเมื่อกดเปิดสวิตช์ภายหลัง) แต่ทุกครั้งที่ส่งออกผ่าน `formatDossierResponse` (ทั้ง Public `/status/:code`, `/mine`, `/:id` และ `/judging/submissions`) ให้ mask `trophyTitleTh`, `trophyShortTh`, `round3Result`, `awardNameTh`, `feedback` ตาม `competitionYear.royalTrophyPublished`
   - ฝั่ง Frontend ของ Judge/Admin ใน `App.jsx` ก็แสดงชื่อถ้วยตาม `judgeRoyalTrophyPublished` เช่นเดียวกัน (พร้อมหมายเหตุชัดเจนในกล่อง Toggle ว่าการเปิดสวิตช์จะเปลี่ยนคำว่า `ถ้วยรางวัลเกียรติยศ` เป็น `ถ้วยพระราชทานฯ` ทันที)

7. **Public Masters Endpoints ([masters.controller.ts](file:///Users/macbook-arnon/Projects/innoaward/server/src/modules/masters/masters.controller.ts)):**
   - `GET /api/masters/years`: เพิ่มฟิลด์ `royalTrophyPublished` และ mask `grandPrize`, `categories[].prizeSummary`, `levels[].trophyTitleTh`, `levels[].trophyShortTh`, `levels[].prizeBreakdown[].honorTextTh` เมื่อ `!y.royalTrophyPublished`
   - `GET /api/masters/years/:year/levels` และ `GET /api/masters/years/:year/categories`: mask `trophyTitleTh`, `trophyShortTh`, `prizeBreakdown[].honorTextTh` และ `prizeSummary` ตาม `compYear.royalTrophyPublished` เพื่อไม่ให้มี Public API ใดคืนคำว่าถ้วยพระราชทานฯ ของปี 2570 ออกไป

---

## 7. Frontend Architecture & UI Sketch

- **State & Year-State Isolation ([App.jsx](file:///Users/macbook-arnon/Projects/innoaward/client/src/App.jsx)):**
  - เพิ่ม `const [royalTrophyPublished, setRoyalTrophyPublished] = useState(false);` (fail-closed)
  - เพิ่ม `const [judgeRoyalTrophyPublished, setJudgeRoyalTrophyPublished] = useState(false);`
  - ใน `fetchConfigForYear`: อ่าน `const isRoyalPub = Boolean(data?.event?.royalTrophyPublished);` อัปเดต `setJudgeRoyalTrophyPublished(isRoyalPub)` เสมอ และอัปเดต `setRoyalTrophyPublished(isRoyalPub)` เฉพาะเมื่อ `isPublicActiveYear` เป็น `true` (และ reset `setJudgeRoyalTrophyPublished(royalTrophyPublished)` ตอน `handleLogout`)

- **3D Glass Stage ([HeroThreeStage.jsx](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/HeroThreeStage.jsx)):**
  - รับ prop `royalTrophyPublished = false`
  - ปรับ `createOverviewGlassTexture(royalTrophyPublished)`, `createSpotlightSubCardTexture(royalTrophyPublished)` และ `createBreakthroughGlassTexture(royalTrophyPublished)` ให้เลือกข้อความตามตาราง §5.3
  - อัปเดต texture ทั้ง 3 แผ่นเมื่อ `royalTrophyPublished` เปลี่ยน (ผ่าน ref/effect ที่ dispose texture เก่าแล้วสร้างใหม่โดยไม่ต้อง remount WebGL context ทั้งฉาก)

- **Public Views ([App.jsx](file:///Users/macbook-arnon/Projects/innoaward/client/src/App.jsx) & [submissionDossierUtils.js](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/submissionDossierUtils.js)):**
  - `DEFAULT_COMPETITION_LEVELS_2570` ใช้ `ถ้วยรางวัลเกียรติยศ` เป็นค่าเริ่มต้นก่อนโหลด API
  - Fallback `ANNOUNCEMENTS` item ของปี 2570 ใช้ `ถ้วยรางวัลเกียรติยศ` (ส่วน item ปี 2569 คง `ถ้วยพระราชทานฯ` ไว้ตามเดิม)
  - ทุกจุดข้อความปี 2570 ใน `App.jsx` (Hero badge, Quick Overview, Guidelines Section 1 & 3, Schedule Milestone 6, Submission Step 1 dropdown, Judge/Status fallbacks) ใช้ `royalTrophyPublished` และค่าจาก `dynamicLevels` ที่ Server mask มาแล้ว

- **Admin Setup Tab (`judgingTab === 'setup'`) — Text Sketch:**
```text
┌──────────────────────────────────────────────────────────────────────┐
│ 0. สถานะการเผยแพร่ชื่อถ้วยพระราชทานฯ ประจำปี 2570                     │
│ สถานะปัจจุบัน: [🔒 ซ่อนไว้ชั่วคราว — แสดงเป็น "ถ้วยรางวัลเกียรติยศ"]   │
│                                                                      │
│ [ ] เผยแพร่ชื่อถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้าฯ สู่สาธารณะ      │
│     (เปิดใช้งานเมื่อได้รับหนังสืออนุญาตจากสำนักพระราชวังแล้วเท่านั้น)     │
│                                                                      │
│ [ บันทึกสถานะการเผยแพร่ ]                                             │
└──────────────────────────────────────────────────────────────────────┘
```
  - เมื่อกดบันทึกสำเร็จ: เรียก `fetchConfigForYear(selectedJudgeYear)` และรีเฟรช `announcements` ทันที

---

## 8. What's Left to the Builder

- การจัดโครงสร้าง CSS ของการ์ดสวิตช์แอดมินให้เข้ากับ theme เดิมใน `client/src/App.css`
- การอัปเดต/เพิ่ม assertions ใน `heroThreeStageConfig.test.mjs`, `submissionDossierUtils.test.mjs`, `masters.test.ts`, และ test สำหรับ announcements/winners masking

---

## 9. Design Calls Made by Agent (for User Review)

1. **Masking ฝั่ง Server ครบทุก Public Endpoint (รวม `/api/masters/*`, `/api/announcements`, `/api/winners` และ `formatDossierResponse`):** บันทึกค่า canonical ใน DB แล้ว mask ตอนอ่านออก API เพื่อให้เปิดสวิตช์แล้วข้อมูลกลับมาครบ 100% และไม่มี JSON response ของปี 2570 หลุดข้อความถ้วยพระราชทานฯ
2. **Fail-Closed Default (`false`) ฝั่งหน้าเว็บและปีใหม่จากการ Rollover:** เริ่มต้นเป็น `false` เสมอเพื่อไม่ให้เกิดการแวบเห็นชื่อถ้วยพระราชทานฯ ก่อน API ตอบกลับ และปลอดภัยอัตโนมัติเมื่อเปิดปี 2571 ในอนาคต
3. **เก็บข้อมูลต้นฉบับและ `isRoyalTrophy: true` ไว้ใน DB:** เพื่อให้แอดมินกดเปิดสวิตช์ 1 ครั้งแล้วชื่อเต็มถ้วยพระราชทานฯ และประกาศปี 2570 กลับมาครบทุกจุดทันทีโดยไม่ต้องกรอกใหม่
4. **อัปเดต `client/index.html` meta description, ป้าย 3D Spotlight (`KMUTNB INNOVATION AWARD`), และไฮไลท์หน้าแรก 2570 ให้ปลอดภัย:** ปรับคำที่เชื่อมกับปี 2570 บนหน้าแรก (เช่นปุ่ม chapter `👑 ถ้วยพระราชทานฯ & 2570` และ metric card หน้าแรก) กับข้อความ `THE ROYAL INNOVATION AWARD` บนการ์ด 3D ให้เป็นคำกลางเมื่อ `royalTrophyPublished = false` โดยคงคลังผลงานปี 2569 ใน `#/halloffame` ไว้ตามเดิม
