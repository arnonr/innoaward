# Design Spec: คุณสมบัติและเกณฑ์การรับสมัคร 5 หมวดนวัตกรรม (Shared Criteria + Per-Category Guide)

**วันที่:** 2026-12-12  
**สถานะ:** Draft รอการอนุมัติ  
**ขอบเขตระบบ:** KMUTNB Innovation Awards 2027 (ประจำปี พ.ศ. 2570 และรองรับ Multi-Year Rollover)

---

## 1. Intent & Why

### เป้าหมายหลัก
กำหนดโครงสร้าง **คุณสมบัติและเกณฑ์การรับสมัครของทั้ง 5 หมวดผลงานนวัตกรรม** ให้คุณสมบัติผู้สมัครและกติกาหลักเหมือนกันทั้งหมดทุกหมวด (ตั้งค่าที่เดียวต่อปีการแข่งขัน) ขณะที่แต่ละหมวดมีคำอธิบาย, ขอบเขตหัวข้อย่อย, ตัวอย่างผลงานที่ส่งได้ และคำแนะนำกรณีผลงานคาบเกี่ยวที่ชัดเจน เพื่อช่วยให้ผู้สมัครเข้าใจง่ายและมั่นใจว่าสามารถส่งผลงานได้ทุกหมวด

### ปัญหาของระบบปัจจุบัน
1. **`initialCriteria` ซ้ำซ้อนและไม่แยกชั้นข้อมูล:** ใน [domainCatalog.js](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/domainCatalog.js) เขียนเงื่อนไขคล้ายกันซ้ำทั้ง 5 หมวดโดยไม่ได้แยก "เกณฑ์กลางที่ใช้ร่วมกันทุกหมวด" ออกจาก "คำอธิบายและเกณฑ์เฉพาะหมวด"
2. **ฟอร์มสมัคร Step 1 ขาดตัวช่วยเลือกหมวด:** ช่องเลือกหมวดหมู่ (`#submission-category`) ใน [App.jsx](file:///Users/macbook-arnon/Projects/innoaward/client/src/App.jsx) แสดงเพียง dropdown รายชื่อหมวด ไม่มีคำอธิบายสั้นหรือตัวอย่างช่วยตรวจสอบว่าเลือกหมวดถูกต้อง (ต่างจากช่องประเภทการแข่งขันที่มีคำอธิบายใต้ช่องแล้ว)
3. **ข้อมูลหน้าเว็บกับหลังบ้านแยกส่วนกัน:** การ์ด 5 หมวดในหน้าแรก/หน้ากติกา และ Popup รายละเอียดหมวด (`detailDomainModal`) ยังอ่านค่าแบบ hardcode จาก `DOMAIN_CATALOG` ไม่ได้เชื่อมกับ `GET /api/config` ขณะที่หน้าแอดมิน (`จัดการกลุ่มนวัตกรรม`) แก้ได้แค่ `code` และ `nameTh` ทำให้การแก้ไขในหลังบ้านไม่สะท้อนขึ้นหน้าเว็บจริง

---

## 2. Work Size

**ขนาดงาน:** โปรเจกต์ย่อย Full-stack — ครอบคลุม Prisma Schema & Migration, Seed, Backend Config API + Multi-Year Rollover, Frontend Public Views + Submission Form Helper + Admin Setup Editor, และชุดทดสอบ (Unit & Integration Tests)

---

## 3. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Layer 1 — Shared Criteria (คุณสมบัติและเกณฑ์รับสมัครกลางประจำปี):** เก็บใน `CompetitionYear.sharedCriteriaConfig` (JSON) แก้ที่เดียวอัปเดตทุกจุด ได้แก่ Popup รายละเอียดหมวดทุกหมวด และกล่องกติกาทั่วไปในหน้ากติกา (`#/guidelines#eligibility`)
2. **Layer 2 — Per-Category Guide & Optional Extra Criteria:** เก็บใน `CompetitionYearCategory` ประกอบด้วย `summaryTh`, `customDescription` (fallback ไปยัง `Category.descriptionTh`), `subTopics`, `exampleWorks`, `overlapHintTh`, และ `extraCriteria` (เป็นทางเลือก — ปี 2570 ค่าเริ่มต้นเป็น `[]` แต่แอดมินเพิ่มภายหลังได้)
3. **Single Source of Truth ฝั่งหน้าเว็บ:** เปลี่ยน Hero 3D Stage HUD/Pills, การ์ด 5 หมวดหน้าแรก, การ์ด 5 หมวดหน้ากติกา, Popup รายละเอียดหมวด, และฟอร์มสมัคร Step 1 ให้ใช้ข้อมูล `activeDomains` ที่ merge จาก `GET /api/config` เข้ากับ asset metadata (ไอคอน, รูปพื้นหลัง, legacy category mapping) จาก `DOMAIN_CATALOG` โดยรองรับทั้ง 5 หมวดหลักและหมวดใหม่ที่แอดมินเพิ่มในอนาคต
4. **Submission Form Step 1 Category Helper:** ใต้ `#submission-category` แสดงกล่องสรุปสั้นของหมวดที่เลือก (`summaryTh` + แท็ก `exampleWorks` สูงสุด 3 ตัวอย่าง + ปุ่ม **"ดูรายละเอียดและเกณฑ์หมวดนี้"**) ซึ่งเปิด `detailDomainModal` ซ้อนขึ้นมาได้โดยไม่ล้างค่าใน `subForm` และกลับมากรอกฟอร์มต่อได้ทันที
5. **Admin Setup Editor:**
   - เพิ่มโซนตั้งค่า **"คุณสมบัติและเกณฑ์รับสมัครกลางประจำปี"** (`PATCH /api/config/shared-criteria`) แบบแก้ไขรายการทีละแถว (เพิ่ม/แก้ไข/ลบ)
   - อัปเกรดโซน **"จัดการกลุ่มนวัตกรรมรายปี"** (`POST /api/config/categories`) ให้คลิกปุ่มหมวดที่มีอยู่เพื่อโหลดข้อมูลเดิมมาแก้ไขได้ทุกฟิลด์ (แพตเทิร์นเดียวกับ Section 2B จัดการประเภทการแข่งขัน) พร้อมตัวแก้รายการทีละแถวสำหรับ `subTopics`, `exampleWorks`, และ `extraCriteria`
6. **Multi-Year Rollover:** `POST /api/config/years` คัดลอกทั้ง `sharedCriteriaConfig` และฟิลด์รายละเอียดทุกหมวดข้ามปีโดยอัตโนมัติ

### Non-Goals
- ไม่เปลี่ยนโครงสร้าง 3 ประเภทการแข่งขัน (`general_public`, `higher_education`, `below_higher`) และเงินรางวัลรวม 255,000 บาท (18 รางวัล)
- ไม่จำกัดสิทธิ์ประเภทผู้สมัครในแต่ละหมวด (ทั้ง 3 ประเภทสามารถสมัครได้ทุกหมวด)
- ไม่เปลี่ยนรูบริกคะแนน 3 รอบ โดย `extraCriteria` ทำหน้าที่เป็นข้อมูลชี้แจงให้ผู้สมัครรับทราบ (ไม่ใช่ dynamic validation rule ที่บล็อกการส่งฟอร์ม)
- ไม่แก้ไขข้อมูลประวัติศาสตร์และคลังผลงานปี 2566–2569

### Anti-Goals
- ห้ามให้แอดมินต้องพิมพ์หรือแก้ไข Raw JSON ในหน้าตั้งค่า
- ห้ามแสดงกล่อง "เกณฑ์เพิ่มเติมเฉพาะหมวด" ว่าง ๆ เมื่อ `extraCriteria` เป็น `[]`
- ห้ามล้างข้อมูลในฟอร์มสมัคร (`subForm`) เมื่อผู้สมัครกดดูรายละเอียดหมวดจาก Step 1
- ห้ามให้การสลับปีในหน้า Judge/Admin (`selectedJudgeYear`) ไปเขียนทับ state ของปีปัจจุบันฝั่งหน้าสาธารณะ (`dynamicCategories`, `sharedCriteria`)
- ห้ามทำให้ `client/src/components/domainCatalog.test.mjs` เดิมพัง และห้ามมีคำว่า `โล่` ในข้อมูลใด ๆ

---

## 4. Approaches Considered & Decision

- **แนวทาง A (ที่ผู้ใช้เลือก): Hybrid Structured JSON Config + Structured List Editor**
  - เพิ่ม `sharedCriteriaConfig Json?` บน `CompetitionYear` และ `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria` บน `CompetitionYearCategory` ตามแพตเทิร์นเดียวกับ `rubricConfig` และ `prizeBreakdown` ที่มีอยู่แล้ว
  - **เหตุผล:** เข้ากับสถาปัตยกรรมเดิม 100%, migration ขนาดเล็ก (เพิ่มเฉพาะ nullable columns), rollover ข้ามปีตรงไปตรงมา, และหน้าแอดมินใช้ฟอร์มรายการทีละแถวที่แก้ไขง่ายโดยไม่ต้องแตะ JSON
- **แนวทาง B (ไม่เลือก): แตกตาราง Normalized 4 ตารางลูก**
  - เพิ่มความซับซ้อนของ migration, Prisma includes และ transaction ตอน upsert/clone โดยไม่ได้เพิ่มคุณค่าต่อการใช้งานจริง
- **แนวทาง C (ไม่เลือก): ช่องข้อความอิสระ (Free-Text) อย่างละ 1 ช่อง**
  - สูญเสียโครงสร้างของการ์ด, แท็กตัวอย่างผลงาน และกล่องช่วยเลือกในฟอร์ม Step 1 และเสี่ยงที่แต่ละหมวดจะเขียนรูปแบบไม่สม่ำเสมอกัน

---

## 5. Data Model & Default 2570 Content

### 5.1 Prisma Schema Additions (`server/prisma/schema.prisma`)
- บน `model CompetitionYear`:
  - `sharedCriteriaConfig Json?`
- บน `model CompetitionYearCategory`:
  - `customNameEn String?`
  - `summaryTh String? @db.Text`
  - `subTopics Json?`
  - `exampleWorks Json?`
  - `overlapHintTh String? @db.Text`
  - `extraCriteria Json?`

Migration เป็นแบบ additive nullable columns ทั้งหมด จึงปลอดภัยต่อข้อมูลเดิมที่มีอยู่ และรองรับ fallback อัตโนมัติหากแถวเก่ามีค่าเป็น `null` (ส่วน `customNameEn` จะใช้รูปแบบเดียวกับ `CompetitionYearLevel.customNameEn` เพื่อให้การแก้ไขชื่อภาษาอังกฤษรายปีไม่ไปทับตาราง `Category` กลาง)

### 5.2 TypeScript Interfaces & Normalizers (`server/src/modules/config/competition-defaults.ts`)
```ts
export interface SharedCriterionItem {
  key: string;
  titleTh: string;
  detailTh: string;
  badgeTh?: string;
}

export interface SharedCriteriaConfig {
  headlineTh: string;
  summaryTh: string;
  eligibilitySummaryTh: string;
  admissionRules: SharedCriterionItem[];
}

export interface CategorySubTopicItem {
  title: string;
  detail: string;
}

export interface CategoryExtraCriterionItem {
  title: string;
  detail: string;
}
```

สร้าง normalizer และ validator helpers (ตามแพตเทิร์นของ `server/src/modules/judging/rubric-utils.ts`):
- `normalizeSharedCriteriaConfig(raw: unknown): SharedCriteriaConfig`
- `validateSharedCriteriaInput(raw: unknown): { valid: boolean; config?: SharedCriteriaConfig; message?: string }`
- `sanitizeSubTopics(raw: unknown): CategorySubTopicItem[]`
- `sanitizeExampleWorks(raw: unknown): string[]`
- `sanitizeExtraCriteria(raw: unknown): CategoryExtraCriterionItem[]`

### 5.3 Default 2570 Shared Criteria (`DEFAULT_SHARED_CRITERIA_2570`)
- **`headlineTh`:** `"เปิดรับสมัครทุกประเภทการแข่งขันในทุกหมวดนวัตกรรม"`
- **`summaryTh`:** `"ผู้สมัครทั้ง 3 ประเภท (บุคคลทั่วไป, อุดมศึกษา และต่ำกว่าอุดมศึกษา) สามารถส่งผลงานเข้าประกวดได้ในทุกหมวดหมู่ โดยมีคุณสมบัติและเกณฑ์การรับสมัครกลางร่วมกันดังนี้"`
- **`eligibilitySummaryTh`:** `"ส่งได้ทั้งแบบเดี่ยวหรือทีม (3–5 คน) ครบทั้ง 3 ประเภท: บุคคลทั่วไป, อุดมศึกษา และต่ำกว่าอุดมศึกษา (มัธยมศึกษา/ปวช./ปวส. ต้องมีอาจารย์ที่ปรึกษารับรองอย่างน้อย 1 ท่าน)"`
- **`admissionRules` (5 ข้อ ครอบคลุม Prototype, เอกสารที่ต้องส่ง และกติกาหลัก):**
  1. `prototype_baseline` (`badgeTh: "บังคับ"`): **ระดับความพร้อมของผลงาน (Prototype)** — ต้องมีชิ้นงานต้นแบบ (Prototype) เป็นขั้นต่ำ ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)
  2. `submission_deliverables` (`badgeTh: "เอกสารที่ต้องส่ง"`): **เอกสารและสื่อประกอบการสมัคร** — เอกสารข้อเสนอโครงการ (Proposal PDF ไม่เกิน 10 หน้า A4), ภาพถ่ายชิ้นงานต้นแบบ และคลิปวิดีโอสาธิตการทำงานความยาว 2–3 นาที
  3. `ip_ownership` (`badgeTh: "ทรัพย์สินทางปัญญา"`): **สิทธิ์ในทรัพย์สินทางปัญญา (IP)** — ผลงานต้องเป็นลิขสิทธิ์ของผู้สมัครเอง ไม่คัดลอกหรือละเมิดทรัพย์สินทางปัญญา สิทธิบัตร หรือสิทธิของผู้อื่น
  4. `prior_awards` (`badgeTh: "สถานะรางวัล"`): **สถานะรางวัลเดิม** — ผลงานต้องไม่เคยได้รับรางวัลชนะเลิศระดับชาติหรือนานาชาติที่ติดสัญญาเงื่อนไขผูกพันห้ามเผยแพร่
  5. `academic_publication` (`badgeTh: "การเผยแพร่"`): **การเผยแพร่เพื่อการศึกษา** — ยินยอมให้ผู้จัดงานเผยแพร่ภาพถ่าย วิดีโอ และบทคัดย่อ เพื่อประโยชน์ทางวิชาการและส่งเสริมนวัตกรรม

### 5.4 Curated Default 2570 Per-Category Guides (`CATEGORIES_2570_DEFAULTS`)
คง `code`, `nameTh`, `nameEn`, `descriptionTh`, `subTopics` (3 กลุ่มย่อย), `icon`, `color`, `bgImage` เดิมไว้ครบทุกหมวด และเพิ่ม `summaryTh`, `exampleWorks`, `overlapHintTh`, `extraCriteria: []` ดังนี้:

1. **`agri_food` — ด้านการเกษตรและอุตสาหกรรมอาหาร**
   - `summaryTh`: นวัตกรรมการเกษตรอัจฉริยะ พืช ประมง ปศุสัตว์ แมลงเศรษฐกิจ การแปรรูปอาหาร อาหารฟังก์ชัน และการเพิ่มมูลค่าวัสดุเหลือทิ้งทางการเกษตร
   - `exampleWorks`:
     - ระบบโรงเรือนอัจฉริยะควบคุมน้ำ-ปุ๋ยอัตโนมัติ
     - อาหารฟังก์ชันหรือโปรตีนทางเลือกจากแมลงเศรษฐกิจ/พืชท้องถิ่น
     - เครื่องจักรกลเกษตรขนาดเล็กสำหรับเพาะปลูกหรือแปรรูปผลผลิต
     - บรรจุภัณฑ์ยืดอายุผักผลไม้และอาหารพร้อมบริโภค
     - การแปรรูปเปลือกหรือกากเหลือทิ้งเกษตรเป็นผลิตภัณฑ์มูลค่าเพิ่ม
   - `overlapHintTh`: หากผลงานใช้ AI/IoT หรือหุ่นยนต์เพื่อแก้ปัญหาการปลูก เลี้ยง หรือแปรรูปอาหารโดยตรง ให้ส่งหมวดนี้ (แต่หากเน้นตัวอัลกอริทึมหรือฮาร์ดแวร์อุตสาหกรรมทั่วไป ให้ส่งหมวดวิศวกรรมฯ และ AI)

2. **`health_medtech` — ด้านการสาธารณสุข สุขภาพ และเทคโนโลยีทางการแพทย์**
   - `summaryTh`: นวัตกรรมส่งเสริมสุขภาพ การป้องกัน วินิจฉัย และบำบัดโรค อุปกรณ์การแพทย์ กายภาพบำบัด สมุนไพร Healthtech, Medtech และ Smart Healthcare
   - `exampleWorks`:
     - อุปกรณ์ตรวจคัดกรองโรคเบื้องต้นหรือชุดทดสอบวินิจฉัย
     - เครื่องช่วยกายภาพบำบัดหรืออุปกรณ์ช่วยผู้สูงอายุและผู้พิการ
     - ระบบ AI คัดกรองภาพถ่ายทางการแพทย์หรือติดตามสัญญาณชีพผู้ป่วย
     - ผลิตภัณฑ์สมุนไพร เวชสำอาง หรืออาหารเสริมที่มีผลทดสอบประสิทธิภาพ
   - `overlapHintTh`: หากผลงานเป็นซอฟต์แวร์ AI, แอปพลิเคชัน หรืออุปกรณ์ IoT ที่มีเป้าหมายหลักเพื่อดูแลสุขภาพ วินิจฉัย หรือฟื้นฟูผู้ป่วย ให้ส่งหมวดนี้

3. **`engineering_ai` — ด้านวิศวกรรมศาสตร์ เทคโนโลยีปัญญาประดิษฐ์และอุปกรณ์อัจฉริยะ**
   - `summaryTh`: นวัตกรรมวิศวกรรมและอุตสาหกรรมทั้ง Software และ Hardware หุ่นยนต์ ระบบราง IoT, Automation, Big Data, Machine Learning และระบบอัจฉริยะ
   - `exampleWorks`:
     - หุ่นยนต์อุตสาหกรรมหรือหุ่นยนต์บริการอัตโนมัติ
     - ระบบตรวจสอบคุณภาพสินค้าด้วย Computer Vision / Machine Learning
     - อุปกรณ์ IoT และระบบควบคุมเครื่องจักรหรือระบบราง
     - แพลตฟอร์ม Fintech / Edtech / e-Commerce / VR ที่มีต้นแบบใช้งานได้จริง
   - `overlapHintTh`: เหมาะกับผลงานที่จุดเด่นหลักอยู่ที่ตัววิศวกรรม ซอฟต์แวร์ อัลกอริทึม หรือระบบอัตโนมัติ (หากประยุกต์เฉพาะทางเกษตร การแพทย์ หรือพลังงาน/สิ่งแวดล้อมเป็นหลัก ให้พิจารณาหมวดเฉพาะด้านนั้นก่อน)

4. **`energy_env_material_bcg` — ด้านพลังงาน สิ่งแวดล้อม เทคโนโลยีวัสดุ และ BCG Economy Model**
   - `summaryTh`: นวัตกรรมพลังงานสะอาด ยานยนต์ไฟฟ้า แบตเตอรี่ การจัดการขยะ มลพิษและน้ำเสีย เทคโนโลยีวัสดุ และเศรษฐกิจชีวภาพ-หมุนเวียน-สีเขียว (BCG)
   - `exampleWorks`:
     - ระบบโซล่าเซลล์ พลังงานทางเลือก หรืออุปกรณ์ประหยัดพลังงาน
     - แบตเตอรี่และชิ้นส่วนเทคโนโลยียานยนต์ไฟฟ้า (EV)
     - ระบบบำบัดน้ำเสีย ดักจับฝุ่น PM2.5 หรือแปรรูปขยะเป็นพลังงาน
     - วัสดุวิศวกรรม จีโอโพลิเมอร์ หรือพลาสติกชีวภาพจากของเหลือทิ้งตามแนวทาง BCG
   - `overlapHintTh`: หากผลงานเน้นการพัฒนาสูตรวัสดุใหม่ การจัดการขยะ/มลพิษ การลดคาร์บอน หรือพลังงานสะอาด ให้ส่งหมวดนี้ (หากเป็นการนำวัสดุเหลือทิ้งเกษตรมาทำอาหาร/เกษตร ให้ส่งหมวดเกษตรและอาหาร)

5. **`quality_of_life_soft_power` — ด้านคุณภาพชีวิต และ Soft Power**
   - `summaryTh`: นวัตกรรมการออกแบบ ความคิดสร้างสรรค์ ศิลปะ วัฒนธรรม ภูมิปัญญาท้องถิ่น สื่อมัลติมีเดีย Traveltech และอุตสาหกรรมสร้างสรรค์ 11 สาขาเพื่อพัฒนา Soft Power
   - `exampleWorks`:
     - ผลิตภัณฑ์ออกแบบเชิงสร้างสรรค์ แฟชั่น หรือบรรจุภัณฑ์ต่อยอดภูมิปัญญาท้องถิ่น
     - เกม แอนิเมชัน สื่อมัลติมีเดีย หรือสื่อการเรียนรู้เชิงสร้างสรรค์
     - แพลตฟอร์ม Traveltech หรือนวัตกรรมยกระดับประสบการณ์ท่องเที่ยวและบริการ
     - งานออกแบบสถาปัตยกรรมหรือพื้นที่เพื่อคุณภาพชีวิตชุมชน
   - `overlapHintTh`: เหมาะกับผลงานที่สร้างมูลค่าจากความคิดสร้างสรรค์ การออกแบบ วัฒนธรรม การบริการ หรืออุตสาหกรรมสร้างสรรค์ 11 สาขา (อาหาร กีฬา เทศกาล ท่องเที่ยว ดนตรี หนังสือ ภาพยนตร์ เกม ศิลปะ การออกแบบ และแฟชั่น)

---

## 6. API Contract (`server/src/modules/config/config.controller.ts`)

1. **`GET /api/config?year=<int>`**
   - เพิ่ม `sharedCriteria: SharedCriteriaConfig` ใน response root (normalize จาก `targetYear.sharedCriteriaConfig` fallback เป็น `DEFAULT_SHARED_CRITERIA_2570`)
   - ขยายแต่ละ object ใน `categories[]` เพิ่มฟิลด์: `nameEn` (`yc.customNameEn || yc.category.nameEn`), `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `orderIndex` (fallback จาก `CATEGORIES_2570_DEFAULTS` เมื่อคอลัมน์ใน DB เป็น `null` เพื่อ backward compatibility)

2. **`PATCH /api/config/shared-criteria` (Admin Only)**
   - Body: `{ year?: number, sharedCriteria: SharedCriteriaConfig }`
   - ตรวจ auth (`401`) และ `Role.ADMIN` (`403`) + validate input (`400` หาก `headlineTh`/`summaryTh`/`eligibilitySummaryTh` ว่าง หรือ `admissionRules` ว่าง)
   - อัปเดต `CompetitionYear.sharedCriteriaConfig` และคืน `{ success: true, message, sharedCriteria }`

3. **`POST /api/config/categories` (Admin Only — backward-compatible & year-isolated)**
   - ขยาย body schema เพิ่ม optional fields: `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `icon`, `bgImage`, `orderIndex`
   - **กฎการอัปเดตและ Year Isolation (แพตเทิร์นเดียวกับ `POST /api/config/levels`):**
     - หากยังไม่มี `Category` master สำหรับ `cleanCode` ให้ `create` ขึ้นใหม่; **แต่หากมีอยู่แล้ว ห้ามเขียนทับ `nameTh`, `nameEn`, `descriptionTh` บนตาราง `Category` กลาง** (เพื่อไม่ให้การแก้ไขปี `2571` ไปกระทบปี `2570`)
     - อัปเดตค่าเฉพาะปีบน `CompetitionYearCategory` เท่านั้น (`customNameTh`, `customNameEn`, `customDescription`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria`, `isActive`, `orderIndex`)
     - หาก optional field ใดเป็น `undefined` ตอนอัปเดต ให้คงค่าเดิมที่มีอยู่ใน `CompetitionYearCategory` (ไม่เขียนทับด้วยค่าว่าง); แต่ถ้าส่ง `extraCriteria: []` ชัดเจน ให้ล้างเป็น `[]` ได้

4. **`POST /api/config/years` (Multi-Year Rollover)**
   - คัดลอก `sharedCriteriaConfig` จาก `previousCurrent` (หรือ `DEFAULT_SHARED_CRITERIA_2570`) ไปยังปีใหม่
   - คัดลอก `customNameTh`, `customNameEn`, `customDescription`, `summaryTh`, `subTopics`, `exampleWorks`, `overlapHintTh`, `extraCriteria` ของแต่ละหมวดไปยัง `CompetitionYearCategory` ของปีใหม่

---

## 7. Frontend Experience & Text Sketches

### 7.1 Single Merged Domain Selector (`domainCatalog.js` + `App.jsx`) & Hero 3D Stage Mapping
- สร้าง helper `mergeDynamicDomains(apiCategories, fallbackCatalog)` ใน [domainCatalog.js](file:///Users/macbook-arnon/Projects/innoaward/client/src/components/domainCatalog.js) เพื่อรวมข้อมูลจาก `/api/config` เข้ากับ metadata ภาพ/ไอคอน/legacy mapping จาก `DOMAIN_CATALOG` (รองรับทั้ง 5 หมวดหลักและหมวดใหม่ที่แอดมินเพิ่มโดยใช้ default icon `Box` และภาพ `/domain-engineering.jpg`)
- เปลี่ยนการ์ดหมวดหน้าแรก, การ์ดหมวดหน้ากติกา (`#/guidelines#domains`), และ `detailDomainModal` จาก `DOMAINS` แบบ static มาใช้ `activeDomains` ที่คำนวณผ่าน `useMemo`
- **การทำงานร่วมกับ `HeroThreeStage.jsx`:** คงฉาก 3D WebGL (`HeroThreeStage.jsx` และ `heroThreeStageConfig.js`) ไว้ที่ 5 จอหลักตาม `DOMAIN_CATALOG[0..4]` เพื่อไม่ให้กระทบ shader และ `heroThreeStageConfig.test.mjs` โดยใน `App.jsx` จะจับคู่ index `0..4` กับ `DOMAIN_CATALOG[idx].id` แล้วค้นหาข้อมูลล่าสุดจาก `activeDomains` ตาม `id` (fallback เป็น `DOMAIN_CATALOG[idx]`) เพื่อให้ชื่อใน HUD/Pill และ Popup เมื่อคลิกจอกระจก 3D อัปเดตตามฐานข้อมูลเสมอ ส่วนหมวดเพิ่มเติมที่ 6+ (ถ้าแอดมินเพิ่มในอนาคต) จะแสดงในการ์ดหน้าแรก หน้ากติกา และ dropdown ฟอร์มสมัครตามปกติ
- คง `DOMAIN_CATALOG` export และ invariants เดิมไว้ครบเพื่อไม่ให้กระทบ `domainCatalog.test.mjs` และใช้เป็น offline fallback

### 7.2 Text Sketch — Popup รายละเอียดหมวด (`detailDomainModal`)
```text
┌──────────────────────────────────────────────────────────┐
│ [Banner Image]  DOMAIN 01 • Agriculture & Food Industry  │
│ ด้านการเกษตรและอุตสาหกรรมอาหาร                           │
│ (คำนิยามทางการ overview / descriptionTh)                  │
│                                                          │
│ [ขอบเขตและด้านที่เกี่ยวข้อง (subTopics)]                 │
│  • กลุ่มย่อยที่ 1: ...                                   │
│  • กลุ่มย่อยที่ 2: ...                                   │
│  • กลุ่มย่อยที่ 3: ...                                   │
│                                                          │
│ [ตัวอย่างผลงานที่ส่งได้ในหมวดนี้ (exampleWorks)]         │
│  [ตัวอย่าง 1] [ตัวอย่าง 2] [ตัวอย่าง 3] [ตัวอย่าง 4]     │
│  💡 คำแนะนำกรณีผลงานคาบเกี่ยว: (overlapHintTh)           │
│                                                          │
│ [คุณสมบัติและเกณฑ์การรับสมัคร (ใช้ร่วมกันทุกหมวด)]       │
│  เปิดรับสมัครทุกประเภทการแข่งขันในทุกหมวดนวัตกรรม        │
│  • (badge) ระดับความพร้อมของผลงาน (Prototype): ...       │
│  • (badge) เอกสารและสื่อประกอบการสมัคร: ...              │
│  • (badge) สิทธิ์ในทรัพย์สินทางปัญญา / รางวัลเดิม / เผยแพร่ │
│                                                          │
│  (แสดงกล่องด้านล่างนี้เฉพาะเมื่อ extraCriteria.length > 0) │
│  [เกณฑ์เพิ่มเติมเฉพาะหมวดนี้]                            │
│   • ...                                                  │
│                                                          │
│ [ตัวอย่างวิดีโอผลงานที่เคยได้รับรางวัลในหมวดนี้]         │
│                                                          │
│ [🚀 สมัครประกวดในหมวดนี้]  [📖 ดูกติกาฉบับเต็ม]          │
└──────────────────────────────────────────────────────────┘
```

### 7.3 Text Sketch — ตัวช่วยเลือกหมวดในฟอร์มสมัคร Step 1 (`#submission-category`)
```text
หมวดหมู่ *
[ ด้านการเกษตรและอุตสาหกรรมอาหาร                       ▼ ]
┌────────────────────────────────────────────────────────┐
│ นวัตกรรมการเกษตรอัจฉริยะ พืช ประมง ปศุสัตว์...         │
│ ตัวอย่าง: • โรงเรือนอัจฉริยะ  • อาหารฟังก์ชัน  • บรรจุภัณฑ์ │
│ [ดูรายละเอียดและเกณฑ์หมวดนี้ →]  (เปิด Modal ไม่ล้างฟอร์ม) │
└────────────────────────────────────────────────────────┘
```
- เมื่อเปิด `detailDomainModal` จาก Step 1 ให้ตั้ง `domainModalFromSubmission = true`, วาง `z-index` ของ Modal สูงกว่า `showPortalModal` (โดยไม่ปิด `showPortalModal` และไม่ล้าง `subForm`), และปุ่มหลักด้านล่างเปลี่ยนเป็น **"ใช้หมวดนี้และกลับไปกรอกฟอร์ม"**

### 7.4 หน้ากติกา (`#/guidelines`)
- **Section 1 (`#eligibility`):** กล่อง `general-rules-box` render รายการจาก `sharedCriteria.admissionRules` แทนข้อความ hardcode 4 ข้อ พร้อมสรุป `sharedCriteria.eligibilitySummaryTh`
- **Section 2 (`#domains`):** เพิ่มข้อความกำกับใต้หัวข้อว่า "ผู้สมัครทั้ง 3 ประเภทสามารถเลือกส่งผลงานได้ทุกหมวด" และ render การ์ดจาก `activeDomains` โดยใช้ `summaryTh`

### 7.5 หน้าตั้งค่าแอดมิน (`judgingTab === 'setup'`)
- **โซน 2A: คุณสมบัติและเกณฑ์รับสมัครกลางประจำปี `{selectedJudgeYear}`**
  - แก้ไข `headlineTh`, `summaryTh`, `eligibilitySummaryTh` และรายการ `admissionRules` ทีละแถว (เพิ่ม/แก้ไข/ลบแถว พร้อมช่อง `badgeTh`, `titleTh`, `detailTh`) และปุ่มบันทึก (`PATCH /api/config/shared-criteria`)
- **โซน 2B: จัดการกลุ่มนวัตกรรมและคำอธิบายรายหมวด ประจำปี `{selectedJudgeYear}`**
  - คลิกปุ่มหมวดที่มีอยู่เพื่อโหลดข้อมูลหมวดนั้นลงฟอร์มแก้ไข (พร้อมปุ่ม "เพิ่มหมวดใหม่ / ล้างฟอร์ม")
  - ช่องแก้ไข: `code`, `nameTh`, `nameEn`, `summaryTh`, `descriptionTh`, `overlapHintTh`, รายการ `subTopics[]` (เพิ่ม/ลบแถว title+detail), รายการ `exampleWorks[]` (เพิ่ม/ลบทีละตัวอย่าง), รายการ `extraCriteria[]` (เพิ่ม/ลบแถว title+detail พร้อมคำอธิบายว่า "เว้นว่างได้หากใช้เกณฑ์กลาง 100%")
- **Year-State Isolation:** เมื่อแอดมินบันทึกข้อมูลของปีปัจจุบัน (`selectedJudgeYear === activeCompetitionYear`) ให้อัปเดตทั้ง state ฝั่งสาธารณะ (`dynamicCategories`, `sharedCriteria`) และ state ฝั่งแอดมิน (`judgeDynamicCategories`, `judgeSharedCriteria`); หากแก้ไขปีอื่น ให้อัปเดตเฉพาะ state ฝั่งแอดมินเท่านั้น

---

## 8. What's Left to the Builder

- การตั้งชื่อ CSS class และรายละเอียดการจัดวาง responsive ให้สอดคล้องกับ theme เดิมใน `client/src/App.css`
- ชื่อไฟล์ Prisma migration ตาม timestamp ตอนรันจริง
- โครงสร้างการแบ่ง unit/integration tests ใน `server/tests/` และ `client/src/components/domainCatalog.test.mjs`

---

## 9. Design Calls Made by Agent (for User Review)

1. เพิ่มฟิลด์ `overlapHintTh` (คำแนะนำกรณีผลงานคาบเกี่ยวหลายหมวด เช่น AI + แพทย์ หรือ AI + เกษตร) เพื่อให้ผู้สมัครตัดสินใจเลือกหมวดได้มั่นใจขึ้น
2. เชื่อมกล่อง `general-rules-box` ในหน้ากติกา Section 1 ให้ดึง `sharedCriteria.admissionRules` ชุดเดียวกับใน Popup รายละเอียดหมวด เพื่อให้เป็น Single Source of Truth แท้จริง
3. ออกแบบให้ปุ่ม **"ดูรายละเอียดและเกณฑ์หมวดนี้"** ในฟอร์มสมัคร Step 1 เปิด `detailDomainModal` ซ้อนขึ้นเหนือฟอร์มได้โดยไม่ปิดฟอร์มและไม่ล้างข้อมูล `subForm`
4. คง `DOMAIN_CATALOG` เดิมไว้เป็น offline fallback และ asset lookup เพื่อไม่ให้กระทบ test เดิม (`domainCatalog.test.mjs`) และรองรับกรณี API ยังไม่พร้อม
5. เพิ่ม `customNameEn` ใน `CompetitionYearCategory` และไม่เขียนทับ `Category` master table เมื่อแก้ไขหมวดรายปี (ตามแพตเทิร์น `CompetitionYearLevel`) เพื่อให้การแก้ไขปีอื่น (เช่น 2571) แยกอิสระจากปีปัจจุบัน (2570) อย่างสมบูรณ์
6. คงฉาก 3D WebGL (`HeroThreeStage.jsx`) ไว้ที่ 5 จอหลักตาม `DOMAIN_CATALOG[0..4]` แต่ดึงข้อความ HUD และข้อมูล Popup จาก `activeDomains` ด้วยการจับคู่ `id` แทนการแก้ Three.js shader เพื่อให้ได้ข้อมูลล่าสุดโดยไม่เพิ่มความเสี่ยงต่อฉาก 3D เดิม
