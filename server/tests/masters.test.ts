import { test, expect, describe, afterAll } from "bun:test";
import { Elysia } from "elysia";
import { mastersController } from "../src/modules/masters/masters.controller";
import { configController } from "../src/modules/config/config.controller";
import { authController } from "../src/modules/auth/auth.controller";
import {
  CATEGORIES_2570_DEFAULTS,
  DEFAULT_SHARED_CRITERIA_2570,
  LEVELS_2570_DEFAULTS,
  PROTOTYPE_RULE_TH,
  formatLevelPrizeSummaryLine,
} from "../src/modules/config/competition-defaults";
import { prisma } from "../src/lib/prisma";
import { Role } from "@prisma/client";

describe("Masters & Config API Modules", () => {
  const app = new Elysia()
    .use(authController)
    .use(mastersController)
    .use(configController);

  const createdUserEmails: string[] = [];

  afterAll(async () => {
    if (createdUserEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdUserEmails } },
      });
    }
  });

  test("GET /api/masters/years returns list of competition years", async () => {
    const response = await app.handle(new Request("http://localhost/api/masters/years"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(4);

    const year2570 = json.data.find((y: any) => y.year === 2570);
    expect(year2570).toBeDefined();
    expect(year2570.isCurrent).toBe(true);
  });

  test("GET /api/masters/years/2570/categories returns the 5 new 2570 categories", async () => {
    const response = await app.handle(new Request("http://localhost/api/masters/years/2570/categories"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBe(5);
    expect(json.data.map((yc: any) => yc.category.code)).toEqual([
      "agri_food",
      "health_medtech",
      "engineering_ai",
      "energy_env_material_bcg",
      "quality_of_life_soft_power",
    ]);
  });

  test("GET /api/masters/categories returns master category catalog", async () => {
    const response = await app.handle(new Request("http://localhost/api/masters/categories"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.length).toBe(5);
    expect(json.data.map((c: any) => c.code)).toEqual([
      "agri_food",
      "health_medtech",
      "engineering_ai",
      "energy_env_material_bcg",
      "quality_of_life_soft_power",
    ]);
  });

  test("GET /api/masters/education-levels returns 3 active education levels", async () => {
    const response = await app.handle(new Request("http://localhost/api/masters/education-levels"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.length).toBe(3);
    expect(json.data.map((l: any) => l.code)).toEqual([
      "general_public",
      "higher_education",
      "below_higher",
    ]);
  });

  test("GET /api/masters/years/:year/levels returns 3 levels for 2570 and 2 historical levels for 2569", async () => {
    const res2570 = await app.handle(new Request("http://localhost/api/masters/years/2570/levels"));
    expect(res2570.status).toBe(200);
    const json2570: any = await res2570.json();
    expect(json2570.success).toBe(true);
    expect(json2570.data.length).toBe(3);
    expect(json2570.data.map((yl: any) => yl.educationLevel.code)).toEqual([
      "general_public",
      "higher_education",
      "below_higher",
    ]);

    const res2569 = await app.handle(new Request("http://localhost/api/masters/years/2569/levels"));
    expect(res2569.status).toBe(200);
    const json2569: any = await res2569.json();
    expect(json2569.success).toBe(true);
    expect(json2569.data.length).toBe(2);
    expect(json2569.data.map((yl: any) => yl.educationLevel.code)).toEqual([
      "higher_and_above",
      "below_higher",
    ]);

    const res404 = await app.handle(new Request("http://localhost/api/masters/years/2999/levels"));
    expect(res404.status).toBe(404);
  });

  test("GET /api/config (default 2570) returns 3 tiers, 255,000 THB pool, 18 awards, and prototype rule", async () => {
    const response = await app.handle(new Request("http://localhost/api/config"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.event).toBeDefined();
    expect(json.event.year).toBe(2570);
    expect(json.event.royalTrophyPublished).toBe(false);
    expect(json.event.grandPrize).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(json.event.nameTh).toContain("2570");
    expect(json.event.submissionDeadline).toContain("2027-02-28");
    expect(json.categories.length).toBe(5);
    expect(json.categories.map((c: any) => c.code)).toEqual([
      "agri_food",
      "health_medtech",
      "engineering_ai",
      "energy_env_material_bcg",
      "quality_of_life_soft_power",
    ]);

    expect(json.totalPrizePool).toBe(255000);
    expect(json.totalAwardCount).toBe(18);
    expect(json.educationLevels.length).toBe(3);
    expect(json.educationLevels[0].id).toBe("general_public");
    expect(json.educationLevels[0].code).toBe("general_public");
    expect(json.educationLevels[0].educationLevelId).toBeDefined();
    expect(json.educationLevels[0].isRoyalTrophy).toBe(true);
    expect(json.educationLevels[0].totalPrizeAmount).toBe(105000);
    expect(json.educationLevels[1].code).toBe("higher_education");
    expect(json.educationLevels[1].isRoyalTrophy).toBe(false);
    expect(json.educationLevels[1].trophyShortTh).toBe("ถ้วยรางวัล มจพ.");
    expect(json.educationLevels[1].totalPrizeAmount).toBe(75000);
    expect(json.educationLevels[2].code).toBe("below_higher");
    expect(json.educationLevels[2].isRoyalTrophy).toBe(false);
    expect(json.educationLevels[2].trophyShortTh).toBe("ถ้วยรางวัล มจพ.");
    expect(json.educationLevels[2].totalPrizeAmount).toBe(75000);
    expect(json.educationLevels.every((l: any) => l.requiresPrototype === true)).toBe(true);
    expect(
      json.educationLevels.every((l: any) => l.prototypeRuleTh === PROTOTYPE_RULE_TH)
    ).toBe(true);
    expect(
      json.educationLevels.every((l: any) => Array.isArray(l.prizeBreakdown) && l.prizeBreakdown.length === 4)
    ).toBe(true);

    expect(json.prizes.length).toBe(3);
    expect(json.prizes[0].title).toContain("40,000");
    expect(json.prizes[0].title).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(json.prizes[0].title).not.toContain("ถ้วยพระราชทาน");
    expect(json.prizes[1].title).toContain("30,000");
    expect(json.prizes[1].title).toContain("ถ้วยรางวัล มจพ.");
    expect(json.prizes.every((p: any) => !p.title.includes("โล่"))).toBe(true);

    const serialized2570 = JSON.stringify(json);
    for (const forbidden of [
      "ถ้วยพระราชทาน",
      "พระเทพ",
      "สมเด็จพระกนิษฐา",
      "กรมสมเด็จ",
      "สยามบรมราชกุมารี",
      "Royal Trophy",
    ]) {
      expect(serialized2570).not.toContain(forbidden);
    }
  });

  test("GET /api/config?year=2569 returns historical 180,000 THB pool, 2 levels, and 5 legacy categories", async () => {
    const response = await app.handle(new Request("http://localhost/api/config?year=2569"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.event.year).toBe(2569);
    expect(json.event.royalTrophyPublished).toBe(true);
    expect(json.prizes[0].title).toContain("ถ้วยพระราชทานฯ");
    expect(json.totalPrizePool).toBe(180000);
    expect(json.totalAwardCount).toBe(12);
    expect(json.educationLevels.length).toBe(2);
    expect(json.educationLevels.map((l: any) => l.code)).toEqual([
      "higher_and_above",
      "below_higher",
    ]);
    expect(json.categories.map((c: any) => c.code)).toEqual([
      "energy_environment",
      "food_agriculture",
      "social_economy",
      "medical_device",
      "material",
    ]);
    expect(json.prizes.length).toBe(2);
    expect(json.prizes.every((p: any) => !p.title.includes("โล่"))).toBe(true);
  });

  test("PATCH /api/config/deadline rejects non-admin and allows ADMIN to update submissionDeadline", async () => {
    const unauthRes = await app.handle(
      new Request("http://localhost/api/config/deadline", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionDeadline: "2027-03-15T16:59:59.000Z" }),
      })
    );
    expect([401, 403]).toContain(unauthRes.status);

    // Register a user and promote to ADMIN
    const adminEmail = `admin-deadline-${Date.now()}@kmutnb.ac.th`;
    createdUserEmails.push(adminEmail);
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Deadline Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const regJson: any = await regRes.json();
    await prisma.user.update({
      where: { id: regJson.user.id },
      data: { role: Role.ADMIN },
    });

    const currentYearBefore = await prisma.competitionYear.findFirst({
      where: { isCurrent: true },
    });

    try {
      const adminRes = await app.handle(
        new Request("http://localhost/api/config/deadline", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${regJson.token}`,
          },
          body: JSON.stringify({ submissionDeadline: "2027-03-15T16:59:59.000Z" }),
        })
      );
      expect(adminRes.status).toBe(200);
      const adminJson: any = await adminRes.json();
      expect(adminJson.success).toBe(true);
      expect(adminJson.submissionDeadline).toBe("2027-03-15T16:59:59.000Z");
    } finally {
      if (currentYearBefore) {
        await prisma.competitionYear.update({
          where: { id: currentYearBefore.id },
          data: { submissionEnd: currentYearBefore.submissionEnd },
        });
      }
    }
  });

  test("PATCH /api/config/rubric, POST /api/config/categories, POST /api/config/levels, and POST /api/config/years support multi-year rollover", async () => {
    const contestantEmail = `contestant-levels-${Date.now()}@kmutnb.ac.th`;
    const adminEmail = `admin-multiyear-${Date.now()}@kmutnb.ac.th`;
    createdUserEmails.push(contestantEmail, adminEmail);

    const contestantRegRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Level Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const contestantJson: any = await contestantRegRes.json();

    // Non-admin rejected from POST /api/config/levels (401 without token, 403 as CONTESTANT)
    const unauthLevelRes = await app.handle(
      new Request("http://localhost/api/config/levels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: "general_public",
          nameTh: "บุคคลทั่วไป",
        }),
      })
    );
    expect([401, 403]).toContain(unauthLevelRes.status);

    const forbiddenLevelRes = await app.handle(
      new Request("http://localhost/api/config/levels", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantJson.token}`,
        },
        body: JSON.stringify({
          code: "general_public",
          nameTh: "บุคคลทั่วไป",
        }),
      })
    );
    expect(forbiddenLevelRes.status).toBe(403);

    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin MultiYear Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const regJson: any = await regRes.json();
    await prisma.user.update({
      where: { id: regJson.user.id },
      data: { role: Role.ADMIN },
    });
    const adminToken = regJson.token;

    const year2570Before = await prisma.competitionYear.findUnique({
      where: { year: 2570 },
    });

    const dynamicCatCode = `ai_robotics_${Date.now()}`;
    const dynamicLevelCode = `startup_track_${Date.now()}`;
    const testFutureYear = 2599;
    const testFallbackYear = 2598;
    const testClone2569Year = 2597;

    try {
      // 1. PATCH /api/config/rubric rejects weights summing to 90 (400)
      const badRubricRes = await app.handle(
        new Request("http://localhost/api/config/rubric", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            criteria: [
              { id: "c1", titleTh: "ความคิดสร้างสรรค์", weight: 50 },
              { id: "c2", titleTh: "ความสมบูรณ์ต้นแบบ", weight: 40 },
            ],
          }),
        })
      );
      expect(badRubricRes.status).toBe(400);

      // 2. PATCH /api/config/rubric accepts weights summing to 100 (200)
      const validRubricRes = await app.handle(
        new Request("http://localhost/api/config/rubric", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            criteria: [
              { id: "creativity", titleTh: "ความคิดสร้างสรรค์และความใหม่ของนวัตกรรม", weight: 30 },
              { id: "prototype", titleTh: "ความสมบูรณ์และประสิทธิภาพของชิ้นงานต้นแบบ", weight: 25 },
              { id: "impact", titleTh: "การนำไปใช้งานจริงและผลกระทบที่วัดผลได้", weight: 20 },
              { id: "sustainability", titleTh: "ศักยภาพเชิงพาณิชย์ สังคม และความยั่งยืน", weight: 15 },
              { id: "presentation", titleTh: "ความชัดเจนของเอกสาร โปสเตอร์ และการนำเสนอ", weight: 10 },
            ],
          }),
        })
      );
      expect(validRubricRes.status).toBe(200);
      const validRubricJson: any = await validRubricRes.json();
      expect(validRubricJson.success).toBe(true);
      expect(validRubricJson.rubricConfig[0].weight).toBe(30);

      // 3. POST /api/config/categories adds a 6th category dynamically for year 2570
      const addCatRes = await app.handle(
        new Request("http://localhost/api/config/categories", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            code: dynamicCatCode,
            nameTh: "AI & Robotics (ปัญญาประดิษฐ์และหุ่นยนต์อัจฉริยะ)",
            nameEn: "AI & Robotics",
            descriptionTh: "นวัตกรรมหุ่นยนต์และระบบอัตโนมัติอัจฉริยะ",
            color: "#8B5CF6",
            isActive: true,
          }),
        })
      );
      expect(addCatRes.status).toBe(200);

      // Verify newly created CompetitionYearCategory has 2570 255,000 THB prizeSummary (not stale 180,000 THB)
      const createdDynamicCatRow = await prisma.competitionYearCategory.findFirst({
        where: {
          competitionYear: { year: 2570 },
          category: { code: dynamicCatCode },
        },
      });
      expect(createdDynamicCatRow?.prizeSummary).toContain("255,000");
      expect(createdDynamicCatRow?.prizeSummary).not.toContain("180,000");

      const cfgRes = await app.handle(new Request("http://localhost/api/config?year=2570"));
      const cfgJson: any = await cfgRes.json();
      expect(cfgJson.categories.some((c: any) => c.id === dynamicCatCode)).toBe(true);
      expect(Array.isArray(cfgJson.rubricConfig)).toBe(true);
      expect(cfgJson.rubricConfig[0].weight).toBe(30);
      expect(Array.isArray(cfgJson.years)).toBe(true);

      // 4. POST /api/config/years creates future competition year and clones active categories, levels, and rubric
      const newYearRes = await app.handle(
        new Request("http://localhost/api/config/years", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            yearAd: testFutureYear - 543,
            titleTh: `โครงการประกวดสิ่งประดิษฐ์ ประจำปี ${testFutureYear}`,
            setAsCurrent: false,
          }),
        })
      );
      expect(newYearRes.status).toBe(200);
      const newYearJson: any = await newYearRes.json();
      expect(newYearJson.success).toBe(true);
      expect(newYearJson.data.year).toBe(testFutureYear);

      const futureCfgRes = await app.handle(
        new Request(`http://localhost/api/config?year=${testFutureYear}`)
      );
      const futureCfgJson: any = await futureCfgRes.json();
      expect(futureCfgJson.event.year).toBe(testFutureYear);
      expect(futureCfgJson.categories.some((c: any) => c.id === dynamicCatCode)).toBe(true);
      expect(futureCfgJson.rubricConfig[0].weight).toBe(30);
      expect(futureCfgJson.educationLevels.length).toBe(3);
      expect(futureCfgJson.educationLevels.map((l: any) => l.code)).toEqual([
        "general_public",
        "higher_education",
        "below_higher",
      ]);
      expect(futureCfgJson.totalPrizePool).toBe(255000);
      expect(futureCfgJson.totalAwardCount).toBe(18);

      // 5. POST /api/config/levels lets ADMIN update an existing year level & add a new year level on testFutureYear
      const updateLevelRes = await app.handle(
        new Request("http://localhost/api/config/levels", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            code: "higher_education",
            nameTh: "อุดมศึกษา (วิจัยประยุกต์)",
            totalPrizeAmount: 95000,
            trophyShortTh: "   ",
          }),
        })
      );
      expect(updateLevelRes.status).toBe(200);
      const updateLevelJson: any = await updateLevelRes.json();
      expect(updateLevelJson.success).toBe(true);
      expect(updateLevelJson.data.totalPrizeAmount).toBe(95000);
      expect(updateLevelJson.data.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");

      const addLevelRes = await app.handle(
        new Request("http://localhost/api/config/levels", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            code: dynamicLevelCode,
            nameTh: "วิสาหกิจเริ่มต้น (Startup Sandbox)",
            nameEn: "Startup Sandbox",
            eligibleTh: "ทีมสตาร์ทอัพที่มีต้นแบบพร้อมทดสอบตลาด",
            isRoyalTrophy: false,
            totalPrizeAmount: 45000,
            trophyShortTh: "   ",
            prizeBreakdown: [
              null,
              "invalid-primitive",
              {
                tier: "GRAND_WINNER",
                labelTh: "ชนะเลิศ",
                count: 1,
                amountEach: 30000,
                totalAmount: 30000,
              },
              {
                tier: "HONORABLE_MENTION",
                labelTh: "ชมเชย",
                count: 3,
                amountEach: 5000,
                totalAmount: 15000,
              },
            ],
            requiresPrototype: true,
            orderIndex: 4,
          }),
        })
      );
      expect(addLevelRes.status).toBe(200);
      const addLevelJson: any = await addLevelRes.json();
      expect(addLevelJson.success).toBe(true);
      expect(addLevelJson.data.code).toBe(dynamicLevelCode);

      const updatedFutureCfgRes = await app.handle(
        new Request(`http://localhost/api/config?year=${testFutureYear}`)
      );
      const updatedFutureCfgJson: any = await updatedFutureCfgRes.json();
      expect(updatedFutureCfgJson.educationLevels.length).toBe(4);
      // 105,000 + 95,000 + 75,000 + 45,000 = 320,000
      expect(updatedFutureCfgJson.totalPrizePool).toBe(320000);
      // 6 + 6 + 6 + (1 + 3) = 22
      expect(updatedFutureCfgJson.totalAwardCount).toBe(22);
      expect(updatedFutureCfgJson.prizes.every((p: any) => !p.title.includes("โล่"))).toBe(true);

      // 6. POST /api/config/years falls back to CATEGORIES_2570_DEFAULTS and LEVELS_2570_DEFAULTS when previousCurrent is null
      await prisma.competitionYear.updateMany({
        where: { isCurrent: true },
        data: { isCurrent: false },
      });
      try {
        const fallbackYearRes = await app.handle(
          new Request("http://localhost/api/config/years", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
              year: testFallbackYear,
              yearAd: testFallbackYear - 543,
              setAsCurrent: false,
            }),
          })
        );
        expect(fallbackYearRes.status).toBe(200);

        const fallbackCfgRes = await app.handle(
          new Request(`http://localhost/api/config?year=${testFallbackYear}`)
        );
        const fallbackCfgJson: any = await fallbackCfgRes.json();
        expect(fallbackCfgJson.categories.map((c: any) => c.code)).toEqual(
          CATEGORIES_2570_DEFAULTS.map((c) => c.code)
        );
        expect(fallbackCfgJson.educationLevels.map((l: any) => l.code)).toEqual(
          LEVELS_2570_DEFAULTS.map((l) => l.code)
        );
        expect(fallbackCfgJson.totalPrizePool).toBe(255000);
        expect(fallbackCfgJson.totalAwardCount).toBe(18);
      } finally {
        if (year2570Before) {
          await prisma.competitionYear.update({
            where: { id: year2570Before.id },
            data: { isCurrent: true },
          });
        }
      }

      // 6b. POST /api/config/years with cloneFromYear: 2569 clones 2569's 2 levels and 180,000 THB pool
      const clone2569Res = await app.handle(
        new Request("http://localhost/api/config/years", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testClone2569Year,
            yearAd: testClone2569Year - 543,
            cloneFromYear: 2569,
            setAsCurrent: false,
          }),
        })
      );
      expect(clone2569Res.status).toBe(200);

      const clone2569CfgRes = await app.handle(
        new Request(`http://localhost/api/config?year=${testClone2569Year}`)
      );
      const clone2569CfgJson: any = await clone2569CfgRes.json();
      expect(clone2569CfgJson.event.royalTrophyPublished).toBe(false);
      expect(clone2569CfgJson.educationLevels.length).toBe(2);
      expect(clone2569CfgJson.educationLevels.map((l: any) => l.code)).toEqual([
        "higher_and_above",
        "below_higher",
      ]);
      expect(clone2569CfgJson.totalPrizePool).toBe(180000);

      // Direct guard check on formatLevelPrizeSummaryLine
      expect(
        formatLevelPrizeSummaryLine({
          trophyShortTh: "   ",
          totalPrizeAmount: 50000,
          prizeBreakdown: [null, 123, "bad"] as any,
        })
      ).toContain("ถ้วยรางวัล มจพ.");
    } finally {
      await prisma.competitionYear.deleteMany({
        where: { year: { in: [testFutureYear, testFallbackYear, testClone2569Year] } },
      });
      await prisma.category.deleteMany({ where: { code: dynamicCatCode } });
      await prisma.educationLevel.deleteMany({ where: { code: dynamicLevelCode } });
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: {
            isCurrent: true,
            rubricConfig: (year2570Before.rubricConfig ?? undefined) as any,
          },
        });
      }
    }

    // Verify seeded 2570 and 2569 states remain completely intact after cleanup
    const postCheck2570 = await app.handle(new Request("http://localhost/api/config"));
    const postJson2570: any = await postCheck2570.json();
    expect(postJson2570.event.year).toBe(2570);
    expect(postJson2570.educationLevels.length).toBe(3);
    expect(postJson2570.totalPrizePool).toBe(255000);
    expect(postJson2570.categories.length).toBe(5);

    const postCheck2569 = await app.handle(new Request("http://localhost/api/config?year=2569"));
    const postJson2569: any = await postCheck2569.json();
    expect(postJson2569.event.year).toBe(2569);
    expect(postJson2569.educationLevels.length).toBe(2);
    expect(postJson2569.totalPrizePool).toBe(180000);
    expect(postJson2569.categories.length).toBe(5);
  });

  test("Shared Criteria, Category Guides, Year Isolation, Partial Update/Clear, and Rollover Cloning", async () => {
    // 1. GET /api/config (2570) exposes sharedCriteria + enriched categories
    const cfg2570Res = await app.handle(new Request("http://localhost/api/config"));
    expect(cfg2570Res.status).toBe(200);
    const cfg2570: any = await cfg2570Res.json();

    expect(cfg2570.sharedCriteria).toBeDefined();
    expect(cfg2570.sharedCriteria.headlineTh).toBe(DEFAULT_SHARED_CRITERIA_2570.headlineTh);
    expect(cfg2570.sharedCriteria.summaryTh).toBe(DEFAULT_SHARED_CRITERIA_2570.summaryTh);
    expect(cfg2570.sharedCriteria.eligibilitySummaryTh).toBe(
      DEFAULT_SHARED_CRITERIA_2570.eligibilitySummaryTh
    );
    expect(cfg2570.sharedCriteria.admissionRules.length).toBe(5);
    expect(JSON.stringify(cfg2570.sharedCriteria)).not.toContain("โล่");

    expect(cfg2570.categories.length).toBe(5);
    for (const cat of cfg2570.categories) {
      expect(typeof cat.nameEn).toBe("string");
      expect(cat.nameEn.trim().length).toBeGreaterThan(0);
      expect(typeof cat.summaryTh).toBe("string");
      expect(cat.summaryTh.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(cat.subTopics)).toBe(true);
      expect(cat.subTopics.length).toBeGreaterThanOrEqual(3);
      expect(Array.isArray(cat.exampleWorks)).toBe(true);
      expect(cat.exampleWorks.length).toBeGreaterThanOrEqual(4);
      expect(typeof cat.overlapHintTh).toBe("string");
      expect(cat.overlapHintTh.trim().length).toBeGreaterThan(0);
      expect(cat.extraCriteria).toEqual([]);
      expect(typeof cat.orderIndex).toBe("number");
      expect(JSON.stringify(cat)).not.toContain("โล่");
    }

    // Create CONTESTANT & ADMIN test accounts
    const contestantEmail = `contestant-criteria-${Date.now()}@kmutnb.ac.th`;
    const adminEmail = `admin-criteria-${Date.now()}@kmutnb.ac.th`;
    createdUserEmails.push(contestantEmail, adminEmail);

    const contestantReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Criteria Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const contestantToken = ((await contestantReg.json()) as any).token;

    const adminReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Criteria Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const adminRegJson: any = await adminReg.json();
    await prisma.user.update({
      where: { id: adminRegJson.user.id },
      data: { role: Role.ADMIN },
    });
    const adminToken = adminRegJson.token;

    // 2. PATCH /api/config/shared-criteria auth & validation checks
    const unauthSharedRes = await app.handle(
      new Request("http://localhost/api/config/shared-criteria", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sharedCriteria: DEFAULT_SHARED_CRITERIA_2570 }),
      })
    );
    expect(unauthSharedRes.status).toBe(401);

    const forbiddenSharedRes = await app.handle(
      new Request("http://localhost/api/config/shared-criteria", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({ sharedCriteria: DEFAULT_SHARED_CRITERIA_2570 }),
      })
    );
    expect(forbiddenSharedRes.status).toBe(403);

    const invalidHeadlineRes = await app.handle(
      new Request("http://localhost/api/config/shared-criteria", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          sharedCriteria: {
            ...DEFAULT_SHARED_CRITERIA_2570,
            headlineTh: "   ",
          },
        }),
      })
    );
    expect(invalidHeadlineRes.status).toBe(400);

    const emptyRulesRes = await app.handle(
      new Request("http://localhost/api/config/shared-criteria", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          sharedCriteria: {
            ...DEFAULT_SHARED_CRITERIA_2570,
            admissionRules: [],
          },
        }),
      })
    );
    expect(emptyRulesRes.status).toBe(400);

    const testFutureYear = 2595;
    const testClonedYear = 2596;
    const agriMasterBefore = await prisma.category.findUnique({
      where: { code: "agri_food" },
    });

    try {
      // Create testFutureYear cloned from 2570
      const createFutureYearRes = await app.handle(
        new Request("http://localhost/api/config/years", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            yearAd: testFutureYear - 543,
            cloneFromYear: 2570,
            setAsCurrent: false,
          }),
        })
      );
      expect(createFutureYearRes.status).toBe(200);

      // Update sharedCriteria on testFutureYear
      const customSharedCriteria = {
        headlineTh: "เปิดรับสมัครทุกประเภท ปี 2595",
        summaryTh: "สรุปเกณฑ์กลางสำหรับปีทดสอบ 2595",
        eligibilitySummaryTh: "ส่งได้ทั้ง 3 ประเภทการแข่งขัน",
        admissionRules: [
          {
            key: "prototype_2595",
            badgeTh: "บังคับ",
            titleTh: "ต้นแบบระดับ TRL 4+",
            detailTh: "ต้องมีชิ้นงานต้นแบบที่ทดสอบในห้องปฏิบัติการแล้ว",
          },
        ],
      };

      const updateSharedRes = await app.handle(
        new Request("http://localhost/api/config/shared-criteria", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            sharedCriteria: customSharedCriteria,
          }),
        })
      );
      expect(updateSharedRes.status).toBe(200);
      const updateSharedJson: any = await updateSharedRes.json();
      expect(updateSharedJson.success).toBe(true);
      expect(updateSharedJson.sharedCriteria).toEqual(customSharedCriteria);

      // Verify 2570 sharedCriteria was NOT affected
      const check2570AfterShared = await (
        await app.handle(new Request("http://localhost/api/config?year=2570"))
      ).json();
      expect((check2570AfterShared as any).sharedCriteria.headlineTh).toBe(
        DEFAULT_SHARED_CRITERIA_2570.headlineTh
      );

      // 3. POST /api/config/categories year-isolation & partial update vs explicit clear
      const customSubTopics = [
        { title: "หัวข้อย่อยทดสอบ 1", detail: "รายละเอียดทดสอบ 1" },
        { title: "หัวข้อย่อยทดสอบ 2", detail: "รายละเอียดทดสอบ 2" },
        { title: "หัวข้อย่อยทดสอบ 3", detail: "รายละเอียดทดสอบ 3" },
      ];
      const customExamples = ["ตัวอย่างเกษตร 2595 ก", "ตัวอย่างเกษตร 2595 ข"];
      const customExtra = [
        { title: "เกณฑ์เพิ่มเติมปี 2595", detail: "ต้องแนบผลทดสอบความปลอดภัยอาหาร" },
      ];

      const updateCatRes = await app.handle(
        new Request("http://localhost/api/config/categories", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            code: "agri_food",
            nameTh: "ด้านเกษตรอัจฉริยะ ปี 2595",
            nameEn: "Smart Agri 2595",
            descriptionTh: "คำอธิบายทางการใหม่เฉพาะปี 2595",
            summaryTh: "สรุปหมวดเกษตรเฉพาะปี 2595",
            subTopics: customSubTopics,
            exampleWorks: customExamples,
            overlapHintTh: "คำแนะนำคาบเกี่ยวเฉพาะปี 2595",
            extraCriteria: customExtra,
          }),
        })
      );
      expect(updateCatRes.status).toBe(200);

      // Verify testFutureYear has updated fields while 2570 and Category master remain untouched
      const futureCfgAfterCat: any = await (
        await app.handle(new Request(`http://localhost/api/config?year=${testFutureYear}`))
      ).json();
      const futureAgri = futureCfgAfterCat.categories.find((c: any) => c.code === "agri_food");
      expect(futureAgri.nameTh).toBe("ด้านเกษตรอัจฉริยะ ปี 2595");
      expect(futureAgri.nameEn).toBe("Smart Agri 2595");
      expect(futureAgri.descriptionTh).toBe("คำอธิบายทางการใหม่เฉพาะปี 2595");
      expect(futureAgri.summaryTh).toBe("สรุปหมวดเกษตรเฉพาะปี 2595");
      expect(futureAgri.subTopics).toEqual(customSubTopics);
      expect(futureAgri.exampleWorks).toEqual(customExamples);
      expect(futureAgri.overlapHintTh).toBe("คำแนะนำคาบเกี่ยวเฉพาะปี 2595");
      expect(futureAgri.extraCriteria).toEqual(customExtra);

      const check2570AfterCat: any = await (
        await app.handle(new Request("http://localhost/api/config?year=2570"))
      ).json();
      const agri2570 = check2570AfterCat.categories.find((c: any) => c.code === "agri_food");
      expect(agri2570.nameTh).toBe(CATEGORIES_2570_DEFAULTS[0]?.nameTh);
      expect(agri2570.nameEn).toBe(CATEGORIES_2570_DEFAULTS[0]?.nameEn);
      expect(agri2570.extraCriteria).toEqual([]);

      const agriMasterAfter = await prisma.category.findUnique({
        where: { code: "agri_food" },
      });
      expect(agriMasterAfter?.nameTh).toBe(agriMasterBefore?.nameTh);
      expect(agriMasterAfter?.nameEn).toBe(agriMasterBefore?.nameEn);
      expect(agriMasterAfter?.descriptionTh).toBe(agriMasterBefore?.descriptionTh);

      // Partial update omitting optional fields must preserve existing rich fields
      const partialCatRes = await app.handle(
        new Request("http://localhost/api/config/categories", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            code: "agri_food",
            nameTh: "ด้านเกษตรอัจฉริยะ ปี 2595 (แก้ไขชื่อ)",
          }),
        })
      );
      expect(partialCatRes.status).toBe(200);
      const futureAfterPartial: any = await (
        await app.handle(new Request(`http://localhost/api/config?year=${testFutureYear}`))
      ).json();
      const agriAfterPartial = futureAfterPartial.categories.find(
        (c: any) => c.code === "agri_food"
      );
      expect(agriAfterPartial.nameTh).toBe("ด้านเกษตรอัจฉริยะ ปี 2595 (แก้ไขชื่อ)");
      expect(agriAfterPartial.nameEn).toBe("Smart Agri 2595");
      expect(agriAfterPartial.summaryTh).toBe("สรุปหมวดเกษตรเฉพาะปี 2595");
      expect(agriAfterPartial.subTopics).toEqual(customSubTopics);
      expect(agriAfterPartial.exampleWorks).toEqual(customExamples);
      expect(agriAfterPartial.overlapHintTh).toBe("คำแนะนำคาบเกี่ยวเฉพาะปี 2595");
      expect(agriAfterPartial.extraCriteria).toEqual(customExtra);

      // 4. POST /api/config/years clones custom sharedCriteria & category guides before clearing extraCriteria
      const cloneYearRes = await app.handle(
        new Request("http://localhost/api/config/years", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testClonedYear,
            yearAd: testClonedYear - 543,
            cloneFromYear: testFutureYear,
            setAsCurrent: false,
          }),
        })
      );
      expect(cloneYearRes.status).toBe(200);
      const clonedCfg: any = await (
        await app.handle(new Request(`http://localhost/api/config?year=${testClonedYear}`))
      ).json();
      expect(clonedCfg.sharedCriteria).toEqual(customSharedCriteria);
      const clonedAgri = clonedCfg.categories.find((c: any) => c.code === "agri_food");
      expect(clonedAgri.nameTh).toBe("ด้านเกษตรอัจฉริยะ ปี 2595 (แก้ไขชื่อ)");
      expect(clonedAgri.nameEn).toBe("Smart Agri 2595");
      expect(clonedAgri.summaryTh).toBe("สรุปหมวดเกษตรเฉพาะปี 2595");
      expect(clonedAgri.subTopics).toEqual(customSubTopics);
      expect(clonedAgri.exampleWorks).toEqual(customExamples);
      expect(clonedAgri.overlapHintTh).toBe("คำแนะนำคาบเกี่ยวเฉพาะปี 2595");
      expect(clonedAgri.extraCriteria).toEqual(customExtra);

      // Explicit extraCriteria: [] clears it back to []
      const clearExtraRes = await app.handle(
        new Request("http://localhost/api/config/categories", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: testFutureYear,
            code: "agri_food",
            nameTh: "ด้านเกษตรอัจฉริยะ ปี 2595 (แก้ไขชื่อ)",
            extraCriteria: [],
          }),
        })
      );
      expect(clearExtraRes.status).toBe(200);
      const futureAfterClear: any = await (
        await app.handle(new Request(`http://localhost/api/config?year=${testFutureYear}`))
      ).json();
      const agriAfterClear = futureAfterClear.categories.find(
        (c: any) => c.code === "agri_food"
      );
      expect(agriAfterClear.extraCriteria).toEqual([]);
      expect(agriAfterClear.summaryTh).toBe("สรุปหมวดเกษตรเฉพาะปี 2595");

      // 5. Malformed JSON in DB sanitizes gracefully on GET /api/config
      await prisma.competitionYear.update({
        where: { year: testFutureYear },
        data: { sharedCriteriaConfig: { headlineTh: " ", admissionRules: [null, 123] } as any },
      });
      await prisma.competitionYearCategory.updateMany({
        where: {
          competitionYear: { year: testFutureYear },
          category: { code: "agri_food" },
        },
        data: {
          subTopics: [null, 123, { title: " ", detail: "x" }] as any,
          exampleWorks: [null, 123, "  "] as any,
          extraCriteria: [null, { title: " ", detail: "x" }] as any,
        },
      });
      const malformedCfg: any = await (
        await app.handle(new Request(`http://localhost/api/config?year=${testFutureYear}`))
      ).json();
      expect(malformedCfg.sharedCriteria).toEqual(DEFAULT_SHARED_CRITERIA_2570);
      const malformedAgri = malformedCfg.categories.find((c: any) => c.code === "agri_food");
      expect(malformedAgri.subTopics).toEqual([]);
      expect(malformedAgri.exampleWorks).toEqual([]);
      expect(malformedAgri.extraCriteria).toEqual([]);
    } finally {
      await prisma.competitionYear.deleteMany({
        where: { year: { in: [testFutureYear, testClonedYear] } },
      });
    }
  });

  test("Royal Trophy masking on /api/masters/* and PATCH /api/config/royal-trophy toggle", async () => {
    const forbiddenTokens = [
      "ถ้วยพระราชทาน",
      "พระเทพ",
      "สมเด็จพระกนิษฐา",
      "กรมสมเด็จ",
      "สยามบรมราชกุมารี",
      "Royal Trophy",
    ];

    // 1. /api/masters/years masks 2570 while preserving 2569
    const yearsRes = await app.handle(new Request("http://localhost/api/masters/years"));
    expect(yearsRes.status).toBe(200);
    const yearsJson: any = await yearsRes.json();
    const y2570 = yearsJson.data.find((y: any) => y.year === 2570);
    const y2569 = yearsJson.data.find((y: any) => y.year === 2569);
    expect(y2570?.royalTrophyPublished).toBe(false);
    expect(y2569?.royalTrophyPublished).toBe(true);
    for (const token of forbiddenTokens) {
      expect(JSON.stringify(y2570)).not.toContain(token);
    }
    expect(JSON.stringify(y2569)).toContain("ถ้วยพระราชทานฯ");

    // 2. /api/masters/years/2570/levels and /categories mask Royal Trophy mentions
    const levels2570Res = await app.handle(
      new Request("http://localhost/api/masters/years/2570/levels")
    );
    expect(levels2570Res.status).toBe(200);
    const levels2570Json: any = await levels2570Res.json();
    expect(levels2570Json.data[0]?.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
    for (const token of forbiddenTokens) {
      expect(JSON.stringify(levels2570Json)).not.toContain(token);
    }

    const cats2570Res = await app.handle(
      new Request("http://localhost/api/masters/years/2570/categories")
    );
    expect(cats2570Res.status).toBe(200);
    const cats2570Json: any = await cats2570Res.json();
    expect(cats2570Json.data[0]?.prizeSummary).toContain("ถ้วยรางวัลเกียรติยศ");
    for (const token of forbiddenTokens) {
      expect(JSON.stringify(cats2570Json)).not.toContain(token);
    }

    // 3. Auth checks on PATCH /api/config/royal-trophy
    const unauthToggle = await app.handle(
      new Request("http://localhost/api/config/royal-trophy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: 2570, royalTrophyPublished: true }),
      })
    );
    expect(unauthToggle.status).toBe(401);

    const contestantEmail = `contestant-royal-${Date.now()}@kmutnb.ac.th`;
    const adminEmail = `admin-royal-${Date.now()}@kmutnb.ac.th`;
    createdUserEmails.push(contestantEmail, adminEmail);

    const cRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Royal Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const cToken = ((await cRes.json()) as any).token;

    const forbiddenToggle = await app.handle(
      new Request("http://localhost/api/config/royal-trophy", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cToken}`,
        },
        body: JSON.stringify({ year: 2570, royalTrophyPublished: true }),
      })
    );
    expect(forbiddenToggle.status).toBe(403);

    const aRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Royal Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const aJson: any = await aRes.json();
    await prisma.user.update({
      where: { id: aJson.user.id },
      data: { role: Role.ADMIN },
    });
    const adminToken = aJson.token;

    const notFoundToggle = await app.handle(
      new Request("http://localhost/api/config/royal-trophy", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 2999, royalTrophyPublished: true }),
      })
    );
    expect(notFoundToggle.status).toBe(404);

    // 4. Toggle 2570 true -> verify full restoration -> toggle back false
    try {
      const pubOnRes = await app.handle(
        new Request("http://localhost/api/config/royal-trophy", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, royalTrophyPublished: true }),
        })
      );
      expect(pubOnRes.status).toBe(200);
      const pubOnJson: any = await pubOnRes.json();
      expect(pubOnJson.success).toBe(true);
      expect(pubOnJson.year).toBe(2570);
      expect(pubOnJson.royalTrophyPublished).toBe(true);

      const cfgPub: any = await (
        await app.handle(new Request("http://localhost/api/config?year=2570"))
      ).json();
      expect(cfgPub.event.royalTrophyPublished).toBe(true);
      expect(cfgPub.event.grandPrize).toContain("ถ้วยพระราชทาน");
      expect(cfgPub.educationLevels[0].trophyShortTh).toBe("ถ้วยพระราชทานฯ");
      expect(cfgPub.prizes[0].title).toContain("ถ้วยพระราชทานฯ");

      const lvlsPub: any = await (
        await app.handle(new Request("http://localhost/api/masters/years/2570/levels"))
      ).json();
      expect(lvlsPub.data[0].trophyShortTh).toBe("ถ้วยพระราชทานฯ");

      const catsPub: any = await (
        await app.handle(new Request("http://localhost/api/masters/years/2570/categories"))
      ).json();
      expect(catsPub.data[0].prizeSummary).toContain("ถ้วยพระราชทานฯ");

      const pubOffRes = await app.handle(
        new Request("http://localhost/api/config/royal-trophy", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, royalTrophyPublished: false }),
        })
      );
      expect(pubOffRes.status).toBe(200);
      const cfgOff: any = await (
        await app.handle(new Request("http://localhost/api/config?year=2570"))
      ).json();
      expect(cfgOff.event.royalTrophyPublished).toBe(false);
      expect(cfgOff.event.grandPrize).toBe("ถ้วยรางวัลเกียรติยศ");
      expect(cfgOff.educationLevels[0].trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
    } finally {
      await prisma.competitionYear.updateMany({
        where: { year: 2570 },
        data: { royalTrophyPublished: false },
      });
    }
  });
});
