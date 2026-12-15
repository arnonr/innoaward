# 2570 Submission Form Sync & Admin Screening Design (Approach B: Structured Screening Sync)

- **Date:** 2026-12-15
- **Status:** Draft — Awaiting User Approval
- **Source of Truth:**
  - [แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx](../../../แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรมปี70_v3.docx) (`client/public/docs/Proposal_Template_2570.docx`)
  - [เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx](../../../เกณฑ์การประกวดสิ่งประดิษฐ์และนวัตกรรมปี70.docx)
- **Target Scope:** Full-stack (`server/prisma/schema.prisma`, `server/src/modules/submissions/`, `server/src/modules/judging/`, `client/src/components/submissionDossierUtils.js`, `client/src/App.jsx`, `client/src/App.css`, and related unit/integration tests)

---

## 1. Intent & Why

สำหรับโครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570 (KMUTNB Innovation Awards 2027) ซึ่งเป็นปีแรกของการจัดระบบรับสมัครและประเมินผลออนไลน์ แบบฟอร์มบนเว็บปัจจุบันเก็บข้อมูลหลักได้บางส่วน แต่ยังมีช่องว่างสำคัญเมื่อเทียบกับแบบฟอร์มข้อเสนอโครงการ `.docx` (v3) ที่ผู้สมัครต้องดาวน์โหลดไปกรอกแล้วแปลงเป็น PDF อัปโหลด

การปรับระบบตามเอกสารฉบับนี้มีจุดประสงค์ 5 ประการ:
1. **คัดกรองเบื้องต้นได้รวดเร็วโดยไม่ต้องเปิดอ่าน PDF ทุกไฟล์:** เจ้าหน้าที่โครงการสามารถกวาดตาเช็คความครบถ้วน ความตรงหมวด ระดับความพร้อมต้นแบบ ประวัติรางวัลต้องห้าม และเงื่อนไขอาจารย์ที่ปรึกษาได้ทันทีจากหน้าคิวงาน
2. **ประสานงานทีมและอาจารย์ที่ปรึกษาได้ครบ:** โดยเฉพาะประเภท `below_higher` (มัธยมศึกษา/อาชีวศึกษา) ที่จำเป็นต้องติดต่ออาจารย์ที่ปรึกษาโดยตรง ทั้งสังกัด เบอร์โทร และอีเมล
3. **เสริมข้อมูลบริบทให้คณะกรรมการ (EAS 2570):** แสดงป้ายสถานะผลงาน ระดับต้นแบบ (Prototype Stage) และสถานภาพทรัพย์สินทางปัญญา (IP) คู่กับสรุปผลงานโดยย่อบนการ์ดประเมิน เพื่อช่วยให้กรรมการจับประเด็นได้ไวและให้คะแนนตรงตามเกณฑ์
4. **เก็บข้อมูลเชิงโครงสร้างสำหรับสรุปรายงานผู้บริหาร:** สามารถนับสถิติท้ายโครงการได้ทันทีจากคอลัมน์ในฐานข้อมูล (สัดส่วนสถานภาพผู้เข้าร่วม ระดับความพร้อมต้นแบบ การจด IP กลุ่มเป้าหมายผู้ใช้ประโยชน์)
5. **บันทึกหลักฐานคำรับรองครบ 3 ข้อตามกติกา:** จัดเก็บ Timestamp และสถานะการยืนยันครบทั้ง 3 ข้อของส่วนที่ 3 ใน `.docx` (ชิ้นงานต้นแบบ ความเป็นเจ้าของ/ไม่ละเมิด IP และเงื่อนไขตัดสิทธิ์-เรียกคืนรางวัลภายใน 1 ปี และการยินยอมเผยแพร่ผลงาน)

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- ซิงค์ข้อมูลเชิงโครงสร้างจากส่วนที่ 1, 2.3, 2.4, 2.8, 2.10, 2.13 และส่วนที่ 3 ของ `.docx` v3 เข้าสู่แบบฟอร์ม 3 ขั้นตอนบนเว็บ โดยเน้นช่องแบบคลิกเลือก (radio/checkbox/select) เพื่อเพิ่มเวลาการกรอกเพียง ~1–2 นาที
- จำกัดจำนวนสมาชิกทีมไม่เกิน 5 คน อนุญาตให้ส่ง 1–5 คน โดยมีข้อความเตือนแบบไม่บล็อก (non-blocking soft warning) เมื่อมีสมาชิก 2 คน (กติการะบุส่งเดี่ยวหรือทีม 3–5 คน) เพื่อให้เจ้าหน้าที่มีข้อมูลประกอบการพิจารณาอนุโลม
- ซ่อนช่องกรอกเลขบัตรประชาชน / พาสปอร์ต (`idCard`) ออกจากหน้าลงทะเบียนปี 2570 เพื่อลดความเสี่ยงและความกังวลด้าน PDPA (เก็บไว้ขอรับเอกสารเฉพาะทีมที่เข้ารอบชิง/รับเงินรางวัล) โดยยังคงคอลัมน์ฐานข้อมูลและตรรกะ PDPA masking เดิมไว้รองรับข้อมูลปี 2569
- แสดงสรุปข้อมูลคัดกรองและข้อมูลติดต่ออาจารย์ที่ปรึกษาบนการ์ดในหน้าคิวตรวจคัดกรอง/ประเมินผลของ Admin และ Judge พร้อมเพิ่มปุ่ม **"ย้ายหมวดหมู่"** เฉพาะ Admin (`PATCH /api/submissions/:id/category`)

### Non-Goals
- **ไม่นำหัวข้อบรรยายยาวข้อ 2.5–2.12** (ที่มา, วัตถุประสงค์, หลักการ, จุดเด่น, แนวทางต่อยอด, อัปโหลดภาพต้นแบบ 5 ภาพพร้อมคำอธิบาย) มากรอกซ้ำบนเว็บ ผู้สมัครยังคงกรอกใน `.docx` และอัปโหลดเป็นไฟล์ PDF ในขั้นตอนที่ 3
- **ไม่สร้างระบบ Auto-generate PDF** จากข้อมูลบนเว็บในรอบนี้
- **ไม่สร้างหน้า Dashboard สถิติแยกใหม่** ในรอบนี้ (การเก็บคอลัมน์เชิงโครงสร้างที่สะอาดในรอบนี้ช่วยให้ต่อยอดทำ Export CSV หรือ Dashboard ได้ทันทีในอนาคต)

### Anti-Goals
- ทำให้ข้อมูลย้อนหลังปี 2569, หน้าตรวจสอบสถานะสาธารณะ (`GET /api/submissions/status/:trackingCode`), หรือชุดทดสอบเดิม (`submissions.test.ts`, `judging.test.ts`, `winners-announcements.test.ts`, `criteria-tree.test.ts`) ใช้งานไม่ได้
- ทำให้คะแนนประเมิน (`SubmissionEvaluation`) ของกรรมการในหมวดเดิมค้างอยู่แบบผิดหมวด (orphaned leaf codes) เมื่อ Admin ย้ายผลงานไปหมวดอื่น
- เปิดเผยเบอร์โทร/อีเมลของอาจารย์ที่ปรึกษาหรือผู้ประสานงานโดยไม่ปิดบัง (mask) บน endpoint สาธารณะที่ไม่ได้ยืนยันตัวตน

---

## 3. Approaches Considered

| แนวทาง | สรุปขอบเขต | ข้อแลกเปลี่ยน (Trade-offs) |
|---|---|---|
| **Approach A — Minimal Sync** | ปรับเฉพาะจุดเสี่ยงขั้นต่ำ: ช่องอาจารย์ที่ปรึกษา 4 ช่อง, สถานภาพสมาชิก, จำกัด 5 คน, คำรับรอง 3 ข้อ, เปลี่ยนชื่อช่องบทคัดย่อ, ซ่อนเลขบัตรประชาชน | ฟอร์มสั้นที่สุด แก้ระบบน้อยที่สุด แต่เจ้าหน้าที่ยังต้องเปิด PDF เพื่อคัดกรองเรื่องรางวัลเดิม/ระดับต้นแบบ/IP และไม่มีข้อมูลสรุปสถิติหลังจบงาน |
| **Approach B — Structured Screening Sync *(Selected)*** | รวมทุกอย่างใน Approach A + ช่องคลิกเลือก 5 กลุ่มจากส่วนที่ 2 (2.3, 2.8, 2.10, 2.13) + การ์ดสรุปคัดกรองสำหรับ Admin/Judge + ปุ่มย้ายหมวดหมู่สำหรับ Admin | ต้องเพิ่มคอลัมน์ใน Prisma และ UI บางส่วน แต่ผู้สมัครใช้เวลาเพิ่ม ~1–2 นาที และลดภาระงานเจ้าหน้าที่ปีแรกได้ครบทั้งตอนคัดกรอง ตรวจหมวด ประสานงาน และสรุปผล |
| **Approach C — Full Web-First Form / Auto-PDF** | ย้ายข้อ 2.5–2.12 มาไว้บนเว็บทั้งหมดแล้วสร้างไฟล์ PDF แทน `.docx` | งานใหญ่และเสี่ยงสูง (การจัดหน้า PDF ภาษาไทย, ตารางภาพ 5 ภาพ, ลายเซ็นอาจารย์) ไม่คุ้มสำหรับปีแรกที่มี `.docx` v3 พร้อมใช้อยู่แล้ว |

**เหตุผลที่เลือก Approach B:** สมดุลที่สุดสำหรับทีมจัดงานปีแรก ได้ข้อมูลคัดกรองและสถิติที่ใช้งานได้จริงโดยไม่ทำให้ผู้สมัครต้องพิมพ์ซ้ำกับเอกสาร `.docx`

---

## 4. Constraints & Backward Compatibility

1. **Additive-Only Prisma Migration:** คอลัมน์ใหม่ทั้งหมดบน `Submission` และ `TeamMember` ต้องเป็น nullable หรือมี `@default(...)` ที่ปลอดภัย เพื่อให้ข้อมูลปี 2569 และชุดข้อมูลทดสอบเดิมใช้งานต่อได้โดยไม่สูญหาย
2. **Legacy `idCard` Retention:** คงคอลัมน์ `TeamMember.idCard`, `Submission.primaryCoordIdCard`, `Submission.secondaryCoordIdCard` และฟังก์ชัน `maskIdCard` ใน `dossier-utils.ts` ไว้เหมือนเดิม เพื่อให้ dossier ปี 2569 ยังแสดงผลได้ถูกต้อง หน้าเว็บปี 2570 เพียงไม่แสดงช่องกรอก `idCard` และหน้าสถานะ/รายละเอียดจะซ่อนบรรทัด `เลขบัตรประชาชน / พาสปอร์ต` เมื่อค่าเป็นค่าว่าง
3. **API Backward Compatibility:** `POST /api/submissions` ต้องยังรับ payload จาก caller เก่าที่ไม่ได้ส่งฟิลด์ใหม่ได้โดยไม่พัง แต่จะ validate ค่าของฟิลด์ใหม่อย่างเคร่งครัดเมื่อมีการส่งเข้ามา และหน้าเว็บ (`validateSubmissionStep`) จะบังคับกรอกฟิลด์คัดกรองทั้งหมดก่อนส่งฉบับสมบูรณ์

---

## 5. Detailed Design — Data Model (`server/prisma/schema.prisma`)

### 5.1 Model `TeamMember`
เพิ่ม 1 ฟิลด์:
- `memberStatus String? @default("")`
  - ค่ามาตรฐาน: `'FACULTY'` (`อาจารย์`) | `'STUDENT'` (`นักเรียน/นักศึกษา`) | `'GENERAL'` (`บุคคลทั่วไป`) | `''` (ข้อมูลเดิมก่อนอัปเดต)

### 5.2 Model `Submission`
เพิ่มฟิลด์ใน 5 กลุ่มต่อไปนี้ (คง `advisorName` และ `hasPrototypeConfirmed` ให้ตรงกับระบบเดิม):

1. **ข้อมูลอาจารย์ที่ปรึกษา (ขยายจาก `advisorName` ที่มีอยู่แล้ว):**
   - `advisorAffiliation String? @default("")` — สังกัด (คณะ / สถานศึกษา)
   - `advisorPhone String? @default("")` — หมายเลขโทรศัพท์มือถือ
   - `advisorEmail String? @default("")` — อีเมล

2. **ส่วนที่ 2.3 สถานะการพัฒนาผลงานและประวัติรางวัล:**
   - `developmentStatus String? @default("")` — `'NEW'` | `'EXTENDED'`
   - `developmentNote String? @db.Text @default("")` — ส่วนที่ปรับปรุง / พัฒนาเพิ่มเติม (จำเป็นเมื่อเลือก `'EXTENDED'`)
   - `priorAwardStatus String? @default("")` — `'NONE'` | `'AWARDED'`
   - `priorAwardDetail String? @db.Text @default("")` — ชื่อรางวัล / หน่วยงานผู้จัด / ปี พ.ศ. (จำเป็นเมื่อเลือก `'AWARDED'`)

3. **ส่วนที่ 2.8 สถานะชิ้นงานต้นแบบ (Prototype Stage):**
   - `prototypeStage String? @default("")`
     - `'LAB_SIMULATED'` — ชิ้นงานต้นแบบที่ผ่านการทดสอบในห้องปฏิบัติการ / สภาพแวดล้อมจำลอง
     - `'FIELD_TESTED'` — ชิ้นงานต้นแบบที่ผ่านการทดสอบใช้งานในสภาพแวดล้อมจริงแล้ว
     - `'READY_COMMERCIAL'` — ผลิตภัณฑ์หรือระบบต้นแบบที่พร้อมใช้งานจริง / พร้อมต่อยอดเชิงพาณิชย์

4. **ส่วนที่ 2.10 กลุ่มเป้าหมายผู้ใช้ประโยชน์ (Multi-select):**
   - `targetUsers Json?` — array ของ string ที่เลือกได้หลายค่าจาก `['GOVERNMENT', 'PRIVATE_INDUSTRY', 'COMMUNITY_SOCIAL', 'EDUCATION_OTHER']`
   - `targetUsersOther String? @default("")` — ข้อความระบุเพิ่มเติมเมื่อเลือก `'EDUCATION_OTHER'` (ไม่บังคับกรอก แต่บันทึกไว้ถ้ากรอก)

5. **ส่วนที่ 2.13 สถานภาพทรัพย์สินทางปัญญา (IP Status):**
   - `ipStatus String? @default("")` — `'NONE'` | `'PENDING'` | `'REGISTERED'`
   - `ipType String? @default("")` — `'PATENT'` (สิทธิบัตรการประดิษฐ์) | `'PETTY_PATENT'` (อนุสิทธิบัตร) | `'DESIGN_PATENT'` (สิทธิบัตรการออกแบบผลิตภัณฑ์) | `'COPYRIGHT_OTHER'` (ลิขสิทธิ์ / อื่นๆ)
   - `ipApplicationNo String? @default("")` — เลขที่คำขอ / ทะเบียน (ไม่บังคับ)
   - `ipFilingDate String? @default("")` — วันที่ยื่น / ออกให้ (เก็บเป็น string ตามตาราง `.docx` เพื่อรองรับทั้ง พ.ศ. และ ค.ศ., ไม่บังคับ)

6. **ส่วนที่ 3 คำรับรองและการลงนาม (Audit Trail):**
   - `hasPrototypeConfirmed Boolean @default(false)` — เก็บลงฐานข้อมูลจริง (เดิม schema ยังไม่มีคอลัมน์นี้ ใช้เช็คแค่ใน request)
   - `ipOriginalityConfirmed Boolean @default(false)` — รับรองว่าเป็นผลงานที่พัฒนาเอง ไม่ละเมิด IP/ไม่ติดข้อผูกพันรางวัลชนะเลิศระดับชาติ-นานาชาติ และยินยอมให้ตัดสิทธิ์/เรียกคืนรางวัลภายใน 1 ปี
   - `publicationConsentConfirmed Boolean @default(false)` — ยินยอมให้ มจพ. เผยแพร่บทคัดย่อ ภาพถ่าย วิดีโอ และข้อมูลผลงาน
   - `declarationsConfirmedAt DateTime?` — วันเวลาที่ผู้สมัครกดส่งผลงานพร้อมยืนยันครบทั้ง 3 ข้อ

---

## 6. Detailed Design — Backend API, Validation & PDPA

### 6.1 Schemas (`server/src/modules/submissions/submissions.schema.ts`)
- ขยาย `memberObjectSchema`: เพิ่ม `memberStatus: t.Optional(t.String())`
- ขยาย `submissionPayloadSchema`: เพิ่ม
  - `advisorAffiliation`, `advisorPhone`, `advisorEmail` (`t.Optional(t.String())`)
  - `developmentStatus`, `developmentNote`, `priorAwardStatus`, `priorAwardDetail`, `prototypeStage` (`t.Optional(t.String())`)
  - `targetUsers: t.Optional(t.Array(t.String()))`, `targetUsersOther: t.Optional(t.String())`
  - `ipStatus`, `ipType`, `ipApplicationNo`, `ipFilingDate` (`t.Optional(t.String())`)
  - `ipOriginalityConfirmed`, `publicationConsentConfirmed` (`t.Optional(t.Boolean())`)
- เพิ่ม schema ใหม่:
  ```ts
  export const reassignCategorySchema = t.Object({
    category: t.String(),
    forceClearEvaluations: t.Optional(t.Boolean()),
  });
  ```

### 6.2 `POST /api/submissions` Validation & Persistence (`submissions.controller.ts`)
1. **Team Size Cap:**
   - หลัง normalize รายชื่อสมาชิก (`normalizeMembersInput`), หาก `normalizedMembers.length > 5` ให้ตอบ `400`: `"จำนวนสมาชิกในทีมต้องไม่เกิน 5 คน (ส่งเดี่ยวหรือทีม 3–5 คน)"`
   - ยอมรับ `1..5` คน (รวมถึงกรณี 2 คน เพื่อให้ข้อยกเว้นผ่านหน้าเว็บได้พร้อม soft warning)
2. **Enum & Conditional Validation:**
   - สร้าง helper กลางใน `dossier-utils.ts` สำหรับตรวจและ normalize ค่า enum:
     - `memberStatus`: ถ้ามีค่าไม่ว่าง ต้องอยู่ใน `['FACULTY', 'STUDENT', 'GENERAL']` (หรือ map จากข้อความไทย เช่น `'อาจารย์'` -> `'FACULTY'`); ถ้าไม่ตรงตอบ `400`
     - `developmentStatus`: ถ้ามีค่าไม่ว่าง ต้องอยู่ใน `['NEW', 'EXTENDED']`; เมื่อ `!isDraft && developmentStatus === 'EXTENDED'` ต้องมี `developmentNote` ที่ไม่ว่าง, เมื่อ `developmentStatus === 'NEW'` ให้ล้าง `developmentNote = ''`
     - `priorAwardStatus`: ถ้ามีค่าไม่ว่าง ต้องอยู่ใน `['NONE', 'AWARDED']`; เมื่อ `!isDraft && priorAwardStatus === 'AWARDED'` ต้องมี `priorAwardDetail` ที่ไม่ว่าง, เมื่อ `priorAwardStatus === 'NONE'` ให้ล้าง `priorAwardDetail = ''`
     - `prototypeStage`: ถ้ามีค่าไม่ว่าง ต้องอยู่ใน `['LAB_SIMULATED', 'FIELD_TESTED', 'READY_COMMERCIAL']`
     - `targetUsers`: ถ้าส่งมา ต้องเป็น array ที่ทุกสมาชิกอยู่ใน `['GOVERNMENT', 'PRIVATE_INDUSTRY', 'COMMUNITY_SOCIAL', 'EDUCATION_OTHER']` และ deduplicate; หากไม่มี `'EDUCATION_OTHER'` ให้ล้าง `targetUsersOther = ''`
     - `ipStatus`: ถ้ามีค่าไม่ว่าง ต้องอยู่ใน `['NONE', 'PENDING', 'REGISTERED']`; เมื่อ `!isDraft && (ipStatus === 'PENDING' || ipStatus === 'REGISTERED')` ต้องมี `ipType` ใน `['PATENT', 'PETTY_PATENT', 'DESIGN_PATENT', 'COPYRIGHT_OTHER']`; เมื่อ `ipStatus === 'NONE'` ให้ล้าง `ipType = ''`, `ipApplicationNo = ''`, `ipFilingDate = ''`
3. **Advisor Validation (`!isDraft && educationLevel.code === 'below_higher'`):**
   - คงกฎบังคับ `advisorName` ไม่ว่าง
   - หาก payload มีฟิลด์ติดต่ออาจารย์ที่ปรึกษา (`advisorAffiliation !== undefined || advisorPhone !== undefined || advisorEmail !== undefined`) ต้องกรอกครบทั้ง 4 ช่อง (`advisorName`, `advisorAffiliation`, `advisorPhone`, `advisorEmail`) เมื่อ `!isDraft` (ช่วยรักษา backward compatibility กับ test เดิมที่ส่งแค่ `advisorName`)
4. **3-Point Declarations Validation & Persistence:**
   - เมื่อ `!isDraft`:
     - ถ้า `(yearLevel?.requiresPrototype ?? true) && payload.hasPrototypeConfirmed === false` → `400`
     - ถ้า `payload.ipOriginalityConfirmed === false` → `400` (`"กรุณายืนยันคำรับรองด้านทรัพย์สินทางปัญญาและสิทธิ์การประกวด"`)
     - ถ้า `payload.publicationConsentConfirmed === false` → `400` (`"กรุณายืนยันความยินยอมในการเผยแพร่ผลงานเพื่อประโยชน์ทางวิชาการและประชาสัมพันธ์"`)
   - การบันทึกค่าลง DB:
     - หาก `isDraft === true`: บันทึกค่า boolean ตาม payload (`Boolean(payload.*)`) และ `declarationsConfirmedAt: null`
     - หาก `isDraft === false`: บันทึก `hasPrototypeConfirmed: payload.hasPrototypeConfirmed ?? true`, `ipOriginalityConfirmed: payload.ipOriginalityConfirmed ?? true`, `publicationConsentConfirmed: payload.publicationConsentConfirmed ?? true`, และตั้งค่า `declarationsConfirmedAt: new Date()` (หรือคงเวลาเดิมถ้าแก้ไขโดย Admin/เจ้าของที่เคยยืนยันแล้ว — *[Design Call]: อัปเดตเป็นเวลาปัจจุบันเมื่อบันทึกฉบับสมบูรณ์ครั้งล่าสุด*)

### 6.3 New Endpoint: `PATCH /api/submissions/:id/category` (`submissions.controller.ts`)
- **Auth:** `401` ถ้ายังไม่เข้าสู่ระบบ, `403` ถ้า `currentUser.role !== Role.ADMIN`
- **Target Resolution:**
  - ค้นหา `Submission` ตาม `params.id` (`404` ถ้าไม่พบ)
  - ค้นหา `Category` เป้าหมายจาก `body.category` (เทียบ `code` หรือ `id`) และตรวจสอบ `CompetitionYearCategory` สำหรับ `existing.competitionYearId` ต้องมีอยู่จริงและ `isActive === true` (ไม่รวม `'others'` เว้นแต่ถูกเปิดใช้งานจริง) — หากไม่พบหรือปิดรับตอบ `400`
  - หาก `targetCategory.id === existing.categoryId` ให้ตอบ `200` พร้อม `{ success: true, unchanged: true, clearedEvaluationsCount: 0, data: formatDossierResponse(existing, true) }`
- **Evaluation Safety Guard (ป้องกันคะแนน EAS ผิดหมวด):**
  - นับจำนวนคะแนนที่มีอยู่: `const evalCount = await prisma.submissionEvaluation.count({ where: { submissionId: existing.id } })`
  - ถ้า `evalCount > 0 && body.forceClearEvaluations !== true`:
    - ตอบ `409 Conflict`:
      ```json
      {
        "success": false,
        "requiresConfirmation": true,
        "evaluationsCount": 2,
        "message": "ผลงานนี้มีผลการประเมินจากกรรมการแล้ว 2 รายการ การย้ายหมวดหมู่จะล้างคะแนนเดิมทั้งหมด ยืนยันการดำเนินการหรือไม่"
      }
      ```
  - ดำเนินการภายใน `prisma.$transaction`:
    1. ถ้า `evalCount > 0` ให้ลบ `prisma.submissionEvaluation.deleteMany({ where: { submissionId: existing.id } })`
    2. อัปเดต `prisma.submission.update` ตั้ง `categoryId: targetCategory.id`, `competitionYearCategoryId: targetYearCategory.id`
  - ตอบ `200` พร้อม `{ success: true, clearedEvaluationsCount: evalCount, message: 'ย้ายหมวดหมู่ผลงานเรียบร้อยแล้ว', data: formatDossierResponse(updated, true) }`

### 6.4 Response Formatting & PDPA Masking (`server/src/modules/submissions/dossier-utils.ts`)
ใน `formatDossierResponse(found, isOwnerOrAdmin)`:
- `memberDetails[]`: เพิ่ม `memberStatus: m.memberStatus || ''`
- เพิ่ม `advisor` object และ top-level fields:
  - `advisorName: found.advisorName || ''`
  - `advisorAffiliation: found.advisorAffiliation || ''`
  - `advisorPhone: isOwnerOrAdmin ? (found.advisorPhone || '') : maskPhone(found.advisorPhone)`
  - `advisorEmail: isOwnerOrAdmin ? (found.advisorEmail || '') : maskEmail(found.advisorEmail)`
  - `advisor: { name, affiliation, phone, email }` (ใช้ค่าที่ผ่านการ mask ตาม `isOwnerOrAdmin` เช่นเดียวกัน)
- เพิ่มฟิลด์คัดกรอง (ทั้ง top-level เพื่อความสะดวกและใน `screening` object):
  - `developmentStatus`, `developmentNote`, `priorAwardStatus`, `priorAwardDetail`, `prototypeStage`, `targetUsers` (array ที่ normalize แล้ว), `targetUsersOther`, `ipStatus`, `ipType`, `ipApplicationNo`, `ipFilingDate`
- เพิ่ม `declarations`:
  - `{ hasPrototypeConfirmed, ipOriginalityConfirmed, publicationConsentConfirmed, confirmedAt }` (พร้อม top-level booleans `hasPrototypeConfirmed`, `ipOriginalityConfirmed`, `publicationConsentConfirmed` สำหรับ `hydrateSubmissionFormFromServer`)
- เพิ่ม computed helper:
  - `teamSizeWarning: memberDetails.length === 2`
- หมายเหตุ: `judging.controller.ts` เรียก `formatDossierResponse(s, true)` อยู่แล้ว ทำให้หน้า Admin/Judge ได้รับฟิลด์ใหม่ทั้งหมดโดยอัตโนมัติ

---

## 7. Detailed Design — Frontend 3-Step Form & Tracking Modal

ไฟล์หลัก: `client/src/components/submissionDossierUtils.js`, `client/src/App.jsx`, `client/src/App.css`

### 7.1 Shared Metadata & Helpers (`submissionDossierUtils.js`)
- เพิ่มตารางค่าคงที่ + ป้ายกำกับภาษาไทยสำหรับทุก enum เพื่อใช้ร่วมกันทั้งในฟอร์มสมัคร, หน้าติดตามสถานะ, และการ์ด Admin/Judge:
  - `MEMBER_STATUS_OPTIONS`: `FACULTY` (`อาจารย์`), `STUDENT` (`นักเรียน/นักศึกษา`), `GENERAL` (`บุคคลทั่วไป`)
  - `DEVELOPMENT_STATUS_OPTIONS`: `NEW` (`เป็นผลงานที่สร้างขึ้นใหม่`), `EXTENDED` (`พัฒนาต่อยอดจากผลงานเดิม`)
  - `PRIOR_AWARD_OPTIONS`: `NONE` (`ไม่เคยได้รับรางวัลมาก่อน`), `AWARDED` (`เคยได้รับรางวัล`)
  - `PROTOTYPE_STAGE_OPTIONS` (3 ระดับตรงตามข้อ 2.8)
  - `TARGET_USER_OPTIONS` (4 ตัวเลือกตรงตามข้อ 2.10)
  - `IP_STATUS_OPTIONS` (3 สถานะ) และ `IP_TYPE_OPTIONS` (4 ประเภท)
  - `MAX_TEAM_MEMBERS = 5`
- อัปเดต `createInitialSubmissionForm()`, `buildSubmissionApiPayload()`, `hydrateSubmissionFormFromServer()` ให้รองรับฟิลด์ใหม่ครบถ้วน:
  - *[Design Call]* สำหรับ `createInitialSubmissionForm()` ตั้งค่าเริ่มต้นของช่องคัดกรองเป็นค่าว่าง (`''` / `[]`) และคำรับรองเป็น `false` เพื่อให้ผู้สมัครตั้งใจคลิกเลือกเอง (ไม่ pre-select หลอก)
  - *[Design Call]* เมื่อ `hydrateSubmissionFormFromServer(record)` โหลดข้อมูลเดิม (เช่น ข้อมูลปี 2569 หรือ Draft) หากฟิลด์คัดกรองยังไม่เคยกรอก ให้คงเป็นค่าว่างไว้ เพื่อให้แก้ไขได้หรือเตือนให้เติมก่อนกดส่งฉบับสมบูรณ์
- อัปเดต `validateSubmissionStep(form, step, isDraft, options)`:
  - **Step 1 (`!isDraft`):** ตรวจฟิลด์เดิม + `developmentStatus` (และ `developmentNote` เมื่อ `'EXTENDED'`), `priorAwardStatus` (และ `priorAwardDetail` เมื่อ `'AWARDED'`), `prototypeStage`, `targetUsers.length > 0`, `ipStatus` (และ `ipType` เมื่อ `'PENDING'` หรือ `'REGISTERED'`)
  - **Step 2 (`!isDraft`):**
    - สมาชิกทีม 1–5 คน (`validMembers.length >= 1 && validMembers.length <= 5`) และสมาชิกทุกคนที่มีชื่อต้องเลือก `memberStatus`
    - ถ้า `educationLevel === 'below_higher'` บังคับกรอกครบ 4 ช่องของอาจารย์ที่ปรึกษา (`advisorName`, `advisorAffiliation`, `advisorPhone`, `advisorEmail`)
    - คงการบังคับผู้ประสานงานหลัก (`name`, `phone`, `email`)
  - **Step 3 (`!isDraft`):**
    - คงการตรวจ Proposal PDF, Video URL, Cover Image
    - บังคับติ๊กครบทั้ง 3 คำรับรอง: `hasPrototypeConfirmed` (เมื่อ `requiresPrototype`), `ipOriginalityConfirmed`, และ `publicationConsentConfirmed`

### 7.2 UI ฟอร์มรับสมัคร 3 ขั้นตอน (`client/src/App.jsx`)
- **Step 1: ข้อมูลผลงานและคัดกรอง**
  - คง: ชื่อผลงาน (ไทย)*, ชื่อผลงาน (อังกฤษ), หมวดหมู่* (พร้อม helper), ประเภทการแข่งขัน* (พร้อม helper), ชื่อทีม*, สังกัด*
  - ย้ายช่องอาจารย์ที่ปรึกษาออกจาก Step 1 ไปรวมใน Step 2
  - เปลี่ยน label ของ `abstractTh` เป็น **"สรุปผลงานโดยย่อ (3–5 บรรทัด) *"** พร้อม placeholder/helper ตรงข้อ 2.4 ของ `.docx`
  - เพิ่มกล่อง **"ข้อมูลคัดกรองผลงาน (ตรงตามแบบฟอร์ม .docx ส่วนที่ 2)"** จัดวางเป็น radio/checkbox cards อ่านง่าย ประกอบด้วย:
    1. สถานะการพัฒนาผลงาน (2.3)* + ช่อง `ส่วนที่ปรับปรุง / พัฒนาเพิ่มเติม *` (แสดงเมื่อเลือกต่อยอด)
    2. ประวัติการรับรางวัล (2.3)* + ช่อง `ชื่อรางวัล / หน่วยงานผู้จัด / ปี พ.ศ. *` (แสดงเมื่อเลือกเคยได้รับรางวัล) + หมายเหตุเงื่อนไขรางวัลระดับชาติ/นานาชาติ
    3. ระดับความพร้อมของชิ้นงานต้นแบบ (2.8)* (3 ตัวเลือก)
    4. กลุ่มเป้าหมายผู้ใช้ประโยชน์ (2.10)* (เลือกได้ > 1 ข้อ) + ช่องระบุเพิ่มเติม (แสดงเมื่อเลือก `การศึกษา/อื่นๆ`)
    5. สถานภาพทรัพย์สินทางปัญญา (2.13)* (3 ตัวเลือก); เมื่อเลือก `อยู่ระหว่างยื่นจดทะเบียน` หรือ `ได้รับการจดทะเบียนแล้ว` แสดง: ประเภททรัพย์สินทางปัญญา* (4 ตัวเลือก) + ช่องไม่บังคับ `เลขที่คำขอ / ทะเบียน` และ `วันที่ยื่น / ออกให้`

- **Step 2: สมาชิกทีม อาจารย์ที่ปรึกษา และผู้ประสานงาน**
  - **กล่องสมาชิกทีม (สูงสุด 5 คน):**
    - คอลัมน์: `ลำดับ`, `ชื่อ-สกุล *`, `บทบาทในทีม` (`หัวหน้าทีม` / `สมาชิก` — *[Design Call]* ซ่อน `'ที่ปรึกษา'` สำหรับแถวใหม่เพราะมีกล่องอาจารย์ที่ปรึกษาเฉพาะแล้ว แต่ยังคงรองรับการแสดง/แก้ไขถ้า record เก่ามี role `'ที่ปรึกษา'`), `สถานภาพ *` (`อาจารย์` / `นักเรียน/นักศึกษา` / `บุคคลทั่วไป`)
    - **นำช่องกรอก `idCard` และข้อความ PDPA เลขบัตรประชาชนออกจาก Step 2** (รวมทั้งในผู้ประสานงานหลักและผู้ประสานงานรอง) โดยใน state ยัง passthrough `idCard` เดิมไว้เฉพาะกรณีแก้ record เก่าที่มีค่าอยู่แล้ว
    - ปิดปุ่ม `เพิ่มสมาชิกทีม` เมื่อครบ 5 คน พร้อมป้ายกำกับ `"สูงสุด 5 คน (ส่งเดี่ยวหรือทีม 3–5 คน)"`
    - เมื่อจำนวนสมาชิกที่มีข้อมูลหรือจำนวนแถวเท่ากับ 2 แสดงแถบแจ้งเตือนสีเหลืองอำพันแบบไม่บล็อก: *"หมายเหตุ: กติการะบุส่งผลงานแบบเดี่ยวหรือทีม 3–5 คน ระบบยังคงอนุญาตให้ส่งข้อมูลได้ แต่เจ้าหน้าที่จะตรวจสอบเงื่อนไขจำนวนสมาชิกในรอบคัดกรอง"*
  - **กล่องอาจารย์ที่ปรึกษา (Dedicated `dossier-section-box`):**
    - หัวข้อ: `อาจารย์ที่ปรึกษา` + ป้าย `(บังคับสำหรับประเภทต่ำกว่าอุดมศึกษา)` หรือ `(ถ้ามี)`
    - ตาราง 2×2: `ชื่อ-สกุล`, `สังกัด (คณะ / สถานศึกษา)`, `หมายเลขโทรศัพท์มือถือ`, `อีเมล` (แสดงเครื่องหมาย `*` เมื่อ `educationLevel === 'below_higher'`)
  - **กล่องผู้ประสานงานหลัก*** (ชื่อ-สกุล*, อีเมล*, โทรศัพท์* + ปุ่ม `"ใช้ข้อมูลเดียวกับหัวหน้าทีม"`) และ **ผู้ประสานงานรอง** (พับเก็บได้เหมือนเดิม)

- **Step 3: ไฟล์ประกอบผลงานและคำรับรอง 3 ข้อ**
  - คงช่องอัปโหลด PDF, วิดีโอ 2–3 นาที, ภาพชิ้นงานต้นแบบ (+ Poster / Presentation เมื่อผ่านรอบ 1)
  - เปลี่ยนการ์ดติ๊กยืนยัน 1 ข้อ เป็น **"คำรับรองและข้อตกลงการส่งผลงาน (3 ข้อ) *"** ตรงตามส่วนที่ 3 ของ `.docx`:
    1. ยืนยันการมีชิ้นงานต้นแบบ (Prototype) ที่สาธิตหรือแสดงผลการทดสอบได้จริง ไม่ใช่เพียงแนวคิด
    2. ยืนยันความเป็นเจ้าของผลงาน ไม่ละเมิดทรัพย์สินทางปัญญา ไม่เคยได้รับรางวัลชนะเลิศระดับชาติ/นานาชาติที่มีข้อผูกพันห้ามเผยแพร่ และยินยอมให้คณะกรรมการตัดสิทธิ์/เรียกคืนรางวัลภายใน 1 ปีหากพบการลอกเลียนแบบ
    3. ยินยอมให้ มจพ. เผยแพร่บทคัดย่อ ภาพถ่าย วิดีโอ และข้อมูลผลงาน เพื่อประโยชน์ทางวิชาการและการประชาสัมพันธ์โครงการ

### 7.3 หน้าติดตามสถานะผลงาน (`App.jsx` ~L5970–L6046)
- ปรับป้าย `รายละเอียดผลงาน` เป็น `สรุปผลงานโดยย่อ`
- เพิ่มแถวป้ายข้อมูลคัดกรองแบบย่อ (แสดงเฉพาะฟิลด์ที่มีข้อมูล เพื่อรองรับข้อมูลปี 2569 ได้สวย)
- แสดง `สถานภาพ` ข้างชื่อสมาชิกทีม และแสดงกล่องข้อมูลอาจารย์ที่ปรึกษาเมื่อมีข้อมูล (เบอร์/อีเมลจะถูก mask อัตโนมัติสำหรับผู้ชมทั่วไป และแสดงเต็มสำหรับเจ้าของผลงาน/Admin/Judge)
- คงการแสดง `เลขบัตรประชาชน / พาสปอร์ต` เฉพาะเมื่อ record นั้นมีค่าไม่ว่าง (ข้อมูลปี 2569)

---

## 8. Detailed Design — Admin & Judge Screening Card + Category Reassignment

ปรับปรุงการ์ดในคิวงานคัดกรองและประเมินผล (`client/src/App.jsx` ~L7118–L7255):
1. **แสดง `สรุปผลงานโดยย่อ` (`abstractTh`):** แสดงตัวอย่าง 2–3 บรรทัดพร้อมปุ่มกดขยายอ่านเต็ม (`ดูเพิ่มเติม` / `ย่อ`) บนการ์ดเพื่อให้ Admin และกรรมการตรวจสอบความตรงหมวดได้ทันที
2. **แถวป้ายคัดกรอง (Screening Chips):**
   - `ระดับต้นแบบ` (เช่น `ต้นแบบ: ทดสอบใช้งานจริง`)
   - `สถานะพัฒนา` (`ผลงานใหม่` หรือ `ต่อยอด` + แสดงรายละเอียดเมื่อ hover/expand)
   - `ประวัติรางวัล` (เน้นสีเหลืองอำพันเมื่อ `AWARDED` พร้อมแสดง `priorAwardDetail` ให้เจ้าหน้าที่เช็คข้อผูกพันทันที)
   - `ทรัพย์สินทางปัญญา` (เช่น `IP: อยู่ระหว่างยื่น (อนุสิทธิบัตร)`)
   - `กลุ่มเป้าหมาย` (tags สั้นๆ)
   - `จำนวนสมาชิก` (`สมาชิก N คน`) + ป้ายเตือนสีเหลืองอำพันเมื่อ `N === 2` (`ทีม 2 คน — โปรดตรวจเงื่อนไขกติกา`)
3. **แถบข้อมูลติดต่อและอาจารย์ที่ปรึกษา:**
   - แสดงชื่อ/เบอร์/อีเมลของผู้ประสานงานหลัก และอาจารย์ที่ปรึกษา (ถ้ามี)
   - หากเป็น `below_higher` และขาดข้อมูลติดต่ออาจารย์ที่ปรึกษา ให้แสดงป้ายเตือนสีแดง `"ขาดข้อมูลอาจารย์ที่ปรึกษาครบถ้วน"`
4. **ปุ่มย้ายหมวดหมู่ (เฉพาะ `user?.role === 'ADMIN'`):**
   - แสดงปุ่ม/เมนู `"ย้ายหมวดหมู่"` บนการ์ดผลงาน (เลือกหมวดปลายทางจาก `judgeDynamicCategories`)
   - กดยืนยันแล้วยิง `PATCH /api/submissions/:id/category`
   - หาก API ตอบ `409 Conflict` (`requiresConfirmation: true`, `evaluationsCount`): แสดงกล่องยืนยันที่ระบุจำนวนผลประเมินที่จะถูกล้างให้ชัดเจน และส่งซ้ำพร้อม `forceClearEvaluations: true` เมื่อ Admin กดยืนยันเท่านั้น
   - หลังสำเร็จให้รีเฟรชรายการคิวงานและแจ้งผลลัพธ์บนหน้าจอ

---

## 9. What's Left to the Builder

- การเลือกคำสั่งซิงค์ฐานข้อมูล (`bunx prisma db push` หรือสร้าง Prisma migration file ใน `server/prisma/migrations/`) ให้สอดคล้องกับ workflow ที่ใช้อยู่ในโปรเจกต์
- การตั้งชื่อ CSS class และ spacing tokens ใน `client/src/App.css` ให้กลมกลืนกับธีม National Editorial (`--kmutnb-vermilion`, `--honor-gold`, `--border-hairline`, `--bg-surface`) และรองรับ responsive บนมือถือ
- โครงสร้างชุดทดสอบเพิ่มเติมใน `server/tests/submissions.test.ts` (รวมถึงการทดสอบ `PATCH /api/submissions/:id/category` กรณี 401/403/400/409/200 และ PDPA masking ของอาจารย์ที่ปรึกษา) และ `client/src/components/submissionDossierUtils.test.mjs`
