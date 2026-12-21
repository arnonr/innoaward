import { test, expect, describe, afterAll } from "bun:test";
import { Elysia } from "elysia";
import { winnersController } from "../src/modules/winners/winners.controller";
import { announcementsController } from "../src/modules/announcements/announcements.controller";
import { configController } from "../src/modules/config/config.controller";
import { authController } from "../src/modules/auth/auth.controller";
import { submissionsController } from "../src/modules/submissions/submissions.controller";
import { judgingController } from "../src/modules/judging/judging.controller";
import {
  CATEGORIES_2570_DEFAULTS,
  LEVELS_2569_DEFAULTS,
  LEVELS_2570_DEFAULTS,
  PROTOTYPE_RULE_TH,
  formatLevelPrizeSummaryLine,
} from "../src/modules/config/competition-defaults";
import { prisma } from "../src/lib/prisma";
import { Role } from "@prisma/client";

describe("Winners Hall of Fame & Announcements Modules", () => {
  const app = new Elysia()
    .use(authController)
    .use(configController)
    .use(winnersController)
    .use(announcementsController)
    .use(submissionsController)
    .use(judgingController);

  const createdEmails: string[] = [];

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
  });

  test("GET /api/winners returns all awarded submissions", async () => {
    const response = await app.handle(new Request("http://localhost/api/winners"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(6);
  });

  test("GET /api/winners?year=2569 filters by year 2569 (2026)", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/winners?year=2569")
    );
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.length).toBe(6);
    expect(json.data.every((w: any) => w.year === 2569)).toBe(true);
    expect(json.data.every((w: any) => !String(w.prizeDetails || "").includes("โล่"))).toBe(true);

    const runnerUps = json.data.filter((w: any) => w.awardTier !== "grand_winner");
    expect(runnerUps.every((w: any) => !String(w.prizeDetails || "").includes("ถ้วย"))).toBe(true);
    expect(runnerUps.every((w: any) => !String(w.awardBadgeText || "").includes("ถ้วย"))).toBe(true);
  });

  test("GET /api/winners?category=medical_device filters by category", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/winners?category=medical_device")
    );
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.every((w: any) => w.category === "medical_device")).toBe(true);
  });

  test("GET /api/announcements returns published news and announcements with rosters", async () => {
    const response = await app.handle(new Request("http://localhost/api/announcements"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(2);

    const openingAnn = json.data.find((a: any) => a.category === "general");
    expect(openingAnn).toBeDefined();
    expect(openingAnn.title).toContain("2570");
    expect(openingAnn.title).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(openingAnn.title).not.toContain("ถ้วยพระราชทาน");
    expect(openingAnn.abstract).toContain("255,000 บาท");
    expect(openingAnn.abstract).toContain("3 ประเภท");
    expect(openingAnn.abstract).toContain("28 ก.พ. 2570");
    expect(openingAnn.abstract).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(openingAnn.abstract).not.toContain("ถ้วยพระราชทาน");
    expect(String(openingAnn.abstract || "")).not.toContain("โล่");

    // Mock finalists announcement stays hidden until Round 1 results are published
    const finalistAnn = json.data.find((a: any) => a.category === "finalists");
    expect(finalistAnn).toBeUndefined();

    const winnersAnn = json.data.find((a: any) => a.category === "winners");
    expect(winnersAnn).toBeDefined();
    expect(winnersAnn.date).toBe("มิถุนายน 2569");
    expect(winnersAnn.title).toContain("KMUTNB Innovation Awards 2026");
    expect(winnersAnn.title).toContain("ประจำปี 2569");
    expect(winnersAnn.title).toContain("ถ้วยพระราชทานฯ");
    expect(winnersAnn.abstract).toContain("ถ้วยพระราชทาน");
    expect(winnersAnn.roster.length).toBe(6);
    expect(winnersAnn.roster[0].code).toBe("KMUTNB-2569-0001");
  });

  test("Year 2569 winners preserve historical category and educationLevel labels while 2570 has 3 CompetitionYearLevels", async () => {
    const res = await app.handle(new Request("http://localhost/api/winners?year=2569"));
    const json: any = await res.json();
    expect(json.data.every((w: any) => w.isRoyalTrophy === true)).toBe(true);
    expect(json.data.every((w: any) => w.trophyShortTh === "ถ้วยพระราชทานฯ")).toBe(true);
    expect(
      json.data.every(
        (w: any) => typeof w.categoryNameTh === "string" && w.categoryNameTh.length > 0
      )
    ).toBe(true);

    const osse = json.data.find((w: any) => w.trackingCode === "KMUTNB-2569-0001");
    expect(osse.category).toBe("medical_device");
    expect(osse.categoryNameTh).toContain("Medical Device");
    expect(osse.educationLevel).toBe("higher_and_above");
    expect(osse.educationLevelNameTh).toBe("ระดับอุดมศึกษาและบุคคลทั่วไป");
    expect(osse.isRoyalTrophy).toBe(true);
    expect(osse.trophyShortTh).toBe("ถ้วยพระราชทานฯ");

    const roadAi = json.data.find((w: any) => w.trackingCode === "KMUTNB-2569-0004");
    expect(roadAi.category).toBe("social_economy");
    expect(roadAi.categoryNameTh).toContain("Social & Economy");
    expect(roadAi.educationLevel).toBe("below_higher");
    expect(roadAi.educationLevelNameTh).toBe("ระดับต่ำกว่าอุดมศึกษา");
    expect(roadAi.isRoyalTrophy).toBe(true);
    expect(roadAi.trophyShortTh).toBe("ถ้วยพระราชทานฯ");

    const y2570 = await prisma.competitionYear.findUnique({
      where: { year: 2570 },
      include: {
        levels: { include: { educationLevel: true }, orderBy: { orderIndex: "asc" } },
        categories: { where: { isActive: true }, include: { category: true }, orderBy: { orderIndex: "asc" } },
      },
    });
    const active2570Levels = y2570?.levels.filter((l) => l.isActive) || [];
    expect(active2570Levels.length).toBe(3);
    expect(active2570Levels.map((l) => l.educationLevel.code)).toEqual([
      "general_public",
      "higher_education",
      "below_higher",
    ]);
    expect(active2570Levels.reduce((sum, l) => sum + l.totalPrizeAmount, 0)).toBe(255000);
    expect(active2570Levels[0]?.isRoyalTrophy).toBe(true);
    expect(active2570Levels[1]?.isRoyalTrophy).toBe(false);
    expect(active2570Levels[1]?.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");
    expect(active2570Levels[2]?.isRoyalTrophy).toBe(false);
    expect(active2570Levels[2]?.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");
    expect(active2570Levels.every((l) => l.requiresPrototype && l.prototypeRuleTh === PROTOTYPE_RULE_TH)).toBe(true);
    expect(
      active2570Levels.every((l) => !formatLevelPrizeSummaryLine(l).includes("โล่"))
    ).toBe(true);

    expect(y2570?.categories.length).toBe(5);
    expect(y2570?.categories.map((c) => c.category.code)).toEqual(
      CATEGORIES_2570_DEFAULTS.map((c) => c.code)
    );

    const y2569 = await prisma.competitionYear.findUnique({
      where: { year: 2569 },
      include: {
        levels: { include: { educationLevel: true }, orderBy: { orderIndex: "asc" } },
        categories: { where: { isActive: true }, include: { category: true }, orderBy: { orderIndex: "asc" } },
      },
    });
    const active2569Levels = y2569?.levels.filter((l) => l.isActive) || [];
    expect(active2569Levels.length).toBe(2);
    expect(active2569Levels.map((l) => l.educationLevel.code)).toEqual(
      LEVELS_2569_DEFAULTS.map((l) => l.code)
    );
    expect(active2569Levels.reduce((sum, l) => sum + l.totalPrizeAmount, 0)).toBe(180000);
    expect(y2569?.categories.length).toBe(5);
    expect(y2569?.categories.map((c) => c.category.code)).toEqual([
      "energy_environment",
      "food_agriculture",
      "social_economy",
      "medical_device",
      "material",
    ]);

    const seeded2569Submissions = await prisma.submission.findMany({
      where: {
        trackingCode: {
          in: [
            "KMUTNB-2569-0001",
            "KMUTNB-2569-0002",
            "KMUTNB-2569-0003",
            "KMUTNB-2569-0004",
            "KMUTNB-2569-0005",
            "KMUTNB-2569-0006",
          ],
        },
      },
    });
    expect(seeded2569Submissions.length).toBe(6);
    expect(seeded2569Submissions.every((s) => Boolean(s.competitionYearLevelId))).toBe(true);
    expect(LEVELS_2570_DEFAULTS.length).toBe(3);
  });

  test("GET /api/news returns announcements as alias and masks 2570 Royal Trophy mentions", async () => {
    const response = await app.handle(new Request("http://localhost/api/news"));
    expect(response.status).toBe(200);

    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);

    const item2570 = json.data.find((a: any) => String(a.title || "").includes("2570"));
    expect(item2570).toBeDefined();
    expect(item2570.title).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(item2570.title).not.toContain("ถ้วยพระราชทาน");
    expect(item2570.summary).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(item2570.summary).not.toContain("ถ้วยพระราชทาน");

    // Single announcement detail endpoint also masks 2570
    const singleRes = await app.handle(new Request(`http://localhost/api/announcements/${item2570.id}`));
    expect(singleRes.status).toBe(200);
    const singleJson: any = await singleRes.json();
    expect(singleJson.data.title).toContain("ถ้วยรางวัลเกียรติยศ");
    expect(singleJson.data.title).not.toContain("ถ้วยพระราชทาน");
  });

  test("Read-time masking on /api/winners, /api/announcements, and submissions preserves canonical DB and restores on toggle", async () => {
    const adminEmail = `admin-winmask-${Date.now()}@kmutnb.ac.th`;
    const contestantEmail = `con-winmask-${Date.now()}@kmutnb.ac.th`;
    createdEmails.push(adminEmail, contestantEmail);

    const regAdmin = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Winner Mask Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const adminJson: any = await regAdmin.json();
    await prisma.user.update({ where: { id: adminJson.user.id }, data: { role: Role.ADMIN } });
    const adminToken = adminJson.token;

    const regCon = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Winner Mask Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const conToken = ((await regCon.json()) as any).token;

    const year2570Before = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    let createdSubId = "";
    let createdTrackingCode = "";
    let createdAnnId = "";

    try {
      const subRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${conToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            titleTh: "ต้นแบบทดสอบการซ่อนชื่อถ้วย 2570",
            category: "engineering_ai",
            educationLevel: "general_public",
            teamName: "MaskCheck Team",
            abstractTh: "บทคัดย่อทดสอบ",
            hasPrototypeConfirmed: true,
            isDraft: false,
          }),
        })
      );
      expect(subRes.status).toBe(200);
      const subJson: any = await subRes.json();
      createdSubId = subJson.data.id;
      createdTrackingCode = subJson.data.trackingCode;
      expect(subJson.data.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
      expect(JSON.stringify(subJson.data)).not.toContain("ถ้วยพระราชทาน");

      const awardRes = await app.handle(
        new Request(`http://localhost/api/submissions/${createdSubId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "AWARDED",
            round1Status: "PASSED",
            round2Status: "PASSED",
            round3Status: "PASSED",
            awardTier: "GRAND_WINNER",
            prizeDetails: "ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดา ฯ สยามบรมราชกุมารี พร้อมเงินรางวัล 40,000 บาท",
          }),
        })
      );
      expect(awardRes.status).toBe(200);
      const awardJson: any = await awardRes.json();
      expect(awardJson.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
      expect(awardJson.data.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");

      // Canonical DB keeps Royal Trophy string intact
      const dbSub = await prisma.submission.findUnique({ where: { id: createdSubId } });
      expect(dbSub?.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");

      const pubR3 = await app.handle(
        new Request("http://localhost/api/judging/publish-results", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, stage: "ROUND_3" }),
        })
      );
      expect(pubR3.status).toBe(200);
      createdAnnId = ((await pubR3.json()) as any).data.announcementId;

      // Read-time masked across /api/winners, /api/announcements, /api/submissions/status, /api/submissions/my
      const winners2570: any = await (
        await app.handle(new Request("http://localhost/api/winners?year=2570"))
      ).json();
      const maskedWinner = winners2570.data.find((w: any) => w.id === createdSubId);
      expect(maskedWinner).toBeDefined();
      expect(maskedWinner.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
      expect(maskedWinner.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
      expect(maskedWinner.prizeDetails).toContain("ถ้วยรางวัลเกียรติยศ");
      expect(JSON.stringify(maskedWinner)).not.toContain("ถ้วยพระราชทาน");
      expect(JSON.stringify(maskedWinner)).not.toContain("พระเทพ");

      const myRes: any = await (
        await app.handle(
          new Request("http://localhost/api/submissions/my", {
            headers: { Authorization: `Bearer ${conToken}` },
          })
        )
      ).json();
      const myItem = myRes.data.find((s: any) => s.id === createdSubId);
      expect(myItem.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
      expect(JSON.stringify(myItem)).not.toContain("ถ้วยพระราชทาน");

      const statusRes: any = await (
        await app.handle(
          new Request(`http://localhost/api/submissions/status/${createdTrackingCode}`)
        )
      ).json();
      expect(statusRes.data.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
      expect(statusRes.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");

      // Toggle 2570 royalTrophyPublished -> true: restores canonical Royal Trophy copy everywhere!
      await app.handle(
        new Request("http://localhost/api/config/royal-trophy", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, royalTrophyPublished: true }),
        })
      );

      const winnersRestored: any = await (
        await app.handle(new Request("http://localhost/api/winners?year=2570"))
      ).json();
      const restoredWinner = winnersRestored.data.find((w: any) => w.id === createdSubId);
      expect(restoredWinner.trophyShortTh).toBe("ถ้วยพระราชทานฯ");
      expect(restoredWinner.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");
      expect(restoredWinner.prizeDetails).toContain("ถ้วยพระราชทาน");

      const annRestored: any = await (
        await app.handle(new Request("http://localhost/api/announcements?year=2570"))
      ).json();
      const restoredOpening = annRestored.data.find((a: any) => a.category === "general");
      expect(restoredOpening?.title).toContain("ถ้วยพระราชทานฯ");
      const restoredR3 = annRestored.data.find((a: any) => a.id === createdAnnId);
      expect(restoredR3?.title).toContain("ถ้วยพระราชทานฯ");

      const statusRestored: any = await (
        await app.handle(
          new Request(`http://localhost/api/submissions/status/${createdTrackingCode}`)
        )
      ).json();
      expect(statusRestored.data.trophyShortTh).toBe("ถ้วยพระราชทานฯ");
      expect(statusRestored.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");
    } finally {
      if (createdAnnId) {
        await prisma.announcement.deleteMany({ where: { id: createdAnnId } });
      }
      await prisma.announcement.deleteMany({
        where: { badgeText: "ประกาศผลผู้ชนะเลิศ • 2570" },
      });
      if (createdSubId) {
        await prisma.submission.deleteMany({ where: { id: createdSubId } });
      }
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: {
            royalTrophyPublished: false,
            status: year2570Before.status,
          },
        });
      }
    }
  });

  test("GET /api/winners excludes un-published 2570 AWARDED submissions while 2570 is OPEN_FOR_SUBMISSION and excludes KMUTNB-2570-8977", async () => {
    const resAll = await app.handle(new Request("http://localhost/api/winners"));
    const jsonAll: any = await resAll.json();
    expect(jsonAll.data.some((w: any) => w.trackingCode === "KMUTNB-2570-8977")).toBe(false);

    const contestant = await prisma.user.findFirst({ where: { role: Role.CONTESTANT } });
    const year2570 = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    const cat = await prisma.category.findFirst({ where: { code: "agri_food" } });
    const lvl = await prisma.educationLevel.findFirst({ where: { code: "general_public" } });

    const leakedSub = await prisma.submission.create({
      data: {
        trackingCode: `KMUTNB-2570-TEST-${Date.now()}`,
        userId: contestant!.id,
        competitionYearId: year2570!.id,
        categoryId: cat!.id,
        educationLevelId: lvl!.id,
        titleTh: "Unpublished 2570 Leak Test",
        teamName: "LeakTest",
        abstractTh: "Test",
        status: "AWARDED",
      },
    });

    try {
      const res2570 = await app.handle(new Request("http://localhost/api/winners?year=2570"));
      expect(res2570.status).toBe(200);
      const json2570: any = await res2570.json();
      expect(json2570.data.some((w: any) => w.id === leakedSub.id)).toBe(false);
    } finally {
      await prisma.submission.deleteMany({ where: { id: leakedSub.id } });
    }
  });

  test("GET /api/announcements/:id returns 404 for unpublished announcement to public/contestant and 200 to ADMIN", async () => {
    const adminEmail = `admin-unpub-ann-${Date.now()}@kmutnb.ac.th`;
    const contestantEmail = `con-unpub-ann-${Date.now()}@kmutnb.ac.th`;
    createdEmails.push(adminEmail, contestantEmail);

    const regAdmin = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Announcement Tester",
        }),
      })
    );
    const adminJson: any = await regAdmin.json();
    await prisma.user.update({ where: { id: adminJson.user.id }, data: { role: Role.ADMIN } });
    const adminToken = adminJson.token;

    const regCon = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Announcement Tester",
        }),
      })
    );
    const conToken = ((await regCon.json()) as any).token;

    const year2570 = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    const draftAnn = await prisma.announcement.create({
      data: {
        competitionYearId: year2570!.id,
        type: "GENERAL",
        badgeText: "ร่างประกาศลับ",
        dateStr: "มกราคม 2570",
        title: `Draft Unpublished Announcement ${Date.now()}`,
        abstract: "Internal draft only",
        isPublished: false,
      },
    });

    try {
      const publicRes = await app.handle(
        new Request(`http://localhost/api/announcements/${draftAnn.id}`)
      );
      expect(publicRes.status).toBe(404);

      const contestantRes = await app.handle(
        new Request(`http://localhost/api/announcements/${draftAnn.id}`, {
          headers: { Authorization: `Bearer ${conToken}` },
        })
      );
      expect(contestantRes.status).toBe(404);

      const adminRes = await app.handle(
        new Request(`http://localhost/api/announcements/${draftAnn.id}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      expect(adminRes.status).toBe(200);
      const adminAnnJson: any = await adminRes.json();
      expect(adminAnnJson.success).toBe(true);
      expect(adminAnnJson.data.id).toBe(draftAnn.id);
    } finally {
      await prisma.announcement.deleteMany({ where: { id: draftAnn.id } });
    }
  });
});
