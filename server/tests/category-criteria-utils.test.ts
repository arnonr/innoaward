import { describe, expect, test } from "bun:test";
import {
  CATEGORIES_2570_DEFAULTS,
  DEFAULT_SHARED_CRITERIA_2570,
  getDefaultCategory2570ByCode,
  normalizeSharedCriteriaConfig,
  sanitizeExampleWorks,
  sanitizeExtraCriteria,
  sanitizeSubTopics,
  validateSharedCriteriaInput,
} from "../src/modules/config/competition-defaults";

describe("Shared Criteria & Per-Category Guide Utilities", () => {
  test("DEFAULT_SHARED_CRITERIA_2570 has 5 structured admission rules and never mentions โล่", () => {
    expect(DEFAULT_SHARED_CRITERIA_2570.headlineTh.trim().length).toBeGreaterThan(0);
    expect(DEFAULT_SHARED_CRITERIA_2570.summaryTh.trim().length).toBeGreaterThan(0);
    expect(DEFAULT_SHARED_CRITERIA_2570.eligibilitySummaryTh.trim().length).toBeGreaterThan(0);
    expect(DEFAULT_SHARED_CRITERIA_2570.admissionRules.length).toBe(5);
    expect(DEFAULT_SHARED_CRITERIA_2570.admissionRules.map((r) => r.key)).toEqual([
      "prototype_baseline",
      "submission_deliverables",
      "ip_ownership",
      "prior_awards",
      "academic_publication",
    ]);

    const serialized = JSON.stringify(DEFAULT_SHARED_CRITERIA_2570);
    expect(serialized).toContain("Prototype");
    expect(serialized).toContain("ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)");
    expect(serialized).not.toContain("โล่");
  });

  test("normalizeSharedCriteriaConfig falls back cleanly on null or malformed payloads", () => {
    expect(normalizeSharedCriteriaConfig(null)).toEqual(DEFAULT_SHARED_CRITERIA_2570);
    expect(normalizeSharedCriteriaConfig(undefined)).toEqual(DEFAULT_SHARED_CRITERIA_2570);
    expect(normalizeSharedCriteriaConfig("bad")).toEqual(DEFAULT_SHARED_CRITERIA_2570);

    const malformed = normalizeSharedCriteriaConfig({
      headlineTh: "  ",
      summaryTh: 123,
      admissionRules: [null, 123, { titleTh: " ", detailTh: "x" }],
    });
    expect(malformed).toEqual(DEFAULT_SHARED_CRITERIA_2570);

    const partiallyValid = normalizeSharedCriteriaConfig({
      headlineTh: "  หัวข้อใหม่  ",
      summaryTh: "  สรุปใหม่  ",
      eligibilitySummaryTh: "",
      admissionRules: [
        null,
        { key: " ", titleTh: " เกณฑ์ที่ 1 ", detailTh: " รายละเอียด 1 ", badgeTh: " บังคับ " },
      ],
    });
    expect(partiallyValid.headlineTh).toBe("หัวข้อใหม่");
    expect(partiallyValid.summaryTh).toBe("สรุปใหม่");
    expect(partiallyValid.eligibilitySummaryTh).toBe(DEFAULT_SHARED_CRITERIA_2570.eligibilitySummaryTh);
    expect(partiallyValid.admissionRules).toEqual([
      {
        key: "rule_1",
        titleTh: "เกณฑ์ที่ 1",
        detailTh: "รายละเอียด 1",
        badgeTh: "บังคับ",
      },
    ]);
  });

  test("validateSharedCriteriaInput validates required fields, rejects blank rules, and trims valid payloads", () => {
    expect(validateSharedCriteriaInput(null).valid).toBe(false);
    expect(
      validateSharedCriteriaInput({
        headlineTh: "   ",
        summaryTh: "สรุป",
        eligibilitySummaryTh: "คุณสมบัติ",
        admissionRules: [{ titleTh: "t", detailTh: "d" }],
      }).valid
    ).toBe(false);

    expect(
      validateSharedCriteriaInput({
        headlineTh: "หัวข้อ",
        summaryTh: "  ",
        eligibilitySummaryTh: "คุณสมบัติ",
        admissionRules: [{ titleTh: "t", detailTh: "d" }],
      }).valid
    ).toBe(false);

    expect(
      validateSharedCriteriaInput({
        headlineTh: "หัวข้อ",
        summaryTh: "สรุป",
        eligibilitySummaryTh: "  ",
        admissionRules: [{ titleTh: "t", detailTh: "d" }],
      }).valid
    ).toBe(false);

    expect(
      validateSharedCriteriaInput({
        headlineTh: "หัวข้อ",
        summaryTh: "สรุป",
        eligibilitySummaryTh: "คุณสมบัติ",
        admissionRules: [],
      }).valid
    ).toBe(false);

    expect(
      validateSharedCriteriaInput({
        headlineTh: "หัวข้อ",
        summaryTh: "สรุป",
        eligibilitySummaryTh: "คุณสมบัติ",
        admissionRules: [{ titleTh: "  ", detailTh: "รายละเอียด" }],
      }).valid
    ).toBe(false);

    expect(
      validateSharedCriteriaInput({
        headlineTh: "หัวข้อ",
        summaryTh: "สรุป",
        eligibilitySummaryTh: "คุณสมบัติ",
        admissionRules: [{ titleTh: "ชื่อข้อ", detailTh: "   " }],
      }).valid
    ).toBe(false);

    const validRes = validateSharedCriteriaInput({
      headlineTh: "  เปิดรับสมัครทุกหมวด  ",
      summaryTh: "  สรุปเกณฑ์กลาง  ",
      eligibilitySummaryTh: "  ส่งได้ทุกประเภท  ",
      admissionRules: [
        { titleTh: "  ต้นแบบ  ", detailTh: "  ต้องมี Prototype  ", badgeTh: "  บังคับ  " },
        { key: "deliverables", titleTh: "เอกสาร", detailTh: "Proposal PDF", badgeTh: "   " },
      ],
    });
    expect(validRes.valid).toBe(true);
    expect(validRes.config).toEqual({
      headlineTh: "เปิดรับสมัครทุกหมวด",
      summaryTh: "สรุปเกณฑ์กลาง",
      eligibilitySummaryTh: "ส่งได้ทุกประเภท",
      admissionRules: [
        {
          key: "rule_1",
          titleTh: "ต้นแบบ",
          detailTh: "ต้องมี Prototype",
          badgeTh: "บังคับ",
        },
        {
          key: "deliverables",
          titleTh: "เอกสาร",
          detailTh: "Proposal PDF",
        },
      ],
    });
  });

  test("sanitizeSubTopics, sanitizeExampleWorks, and sanitizeExtraCriteria strip null, primitives, and blank items", () => {
    expect(sanitizeSubTopics(null)).toEqual([]);
    expect(
      sanitizeSubTopics([
        null,
        123,
        "text",
        { title: "  ", detail: "x" },
        { title: "x", detail: "  " },
        { title: " หัวข้อ ", detail: " รายละเอียด " },
      ])
    ).toEqual([{ title: "หัวข้อ", detail: "รายละเอียด" }]);

    expect(sanitizeExampleWorks("not-array")).toEqual([]);
    expect(sanitizeExampleWorks([null, 123, "  ", {}, " ระบบโรงเรือนอัจฉริยะ "])).toEqual([
      "ระบบโรงเรือนอัจฉริยะ",
    ]);

    expect(sanitizeExtraCriteria(undefined)).toEqual([]);
    expect(
      sanitizeExtraCriteria([
        null,
        123,
        { title: "  ", detail: "x" },
        { title: " หัวข้อ ", detail: " รายละเอียด " },
      ])
    ).toEqual([{ title: "หัวข้อ", detail: "รายละเอียด" }]);
  });

  test("CATEGORIES_2570_DEFAULTS have rich curated guides, empty extraCriteria, and zero โล่", () => {
    expect(CATEGORIES_2570_DEFAULTS.length).toBe(5);
    for (const cat of CATEGORIES_2570_DEFAULTS) {
      expect(cat.summaryTh.trim().length).toBeGreaterThan(0);
      expect(cat.subTopics.length).toBeGreaterThanOrEqual(3);
      for (const st of cat.subTopics) {
        expect(st.title.trim().length).toBeGreaterThan(0);
        expect(st.detail.trim().length).toBeGreaterThan(0);
      }
      expect(cat.exampleWorks.length).toBeGreaterThanOrEqual(4);
      for (const ex of cat.exampleWorks) {
        expect(ex.trim().length).toBeGreaterThan(0);
      }
      expect(cat.overlapHintTh.trim().length).toBeGreaterThan(0);
      expect(cat.extraCriteria).toEqual([]);
      expect(JSON.stringify(cat)).not.toContain("โล่");
    }
  });

  test("getDefaultCategory2570ByCode resolves known codes and returns undefined for unknown codes", () => {
    const agri = getDefaultCategory2570ByCode("agri_food");
    expect(agri).toBeDefined();
    expect(agri?.code).toBe("agri_food");
    expect(getDefaultCategory2570ByCode("unknown")).toBeUndefined();
  });
});
