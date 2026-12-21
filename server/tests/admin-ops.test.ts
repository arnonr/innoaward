import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { authController } from "../src/modules/auth/auth.controller";
import { submissionsController } from "../src/modules/submissions/submissions.controller";
import { winnersController } from "../src/modules/winners/winners.controller";
import { announcementsController } from "../src/modules/announcements/announcements.controller";
import { prisma } from "../src/lib/prisma";
import { clearTestEmailOutbox, testEmailOutbox } from "../src/lib/mailer";
import {
  AwardTier,
  CompetitionStatus,
  EvaluationRound,
  Role,
  RoundStatus,
  SubmissionStatus,
} from "@prisma/client";

describe("Admin Ops Overhaul (Awards, Rejections, Bulk Status, Admin Delete, CSV Export, Announcements CRUD)", () => {
  const app = new Elysia()
    .use(authController)
    .use(submissionsController)
    .use(winnersController)
    .use(announcementsController);

  const ts = Date.now();
  const tempYearNum = 2598;
  const adminEmail = `admin-ops-${ts}@kmutnb.ac.th`;
  const contestantEmail = `contestant-ops-${ts}@kmutnb.ac.th`;
  const otherEmail = `other-ops-${ts}@kmutnb.ac.th`;
  const judgeEmail = `judge-ops-${ts}@kmutnb.ac.th`;
  const judge2Email = `judge2-ops-${ts}@kmutnb.ac.th`;

  let adminToken = "";
  let contestantToken = "";
  let otherToken = "";
  let judgeToken = "";

  let adminUserId = "";
  let contestantUserId = "";
  let judgeUserId = "";
  let judge2UserId = "";

  let tempYearId = "";
  let catEngId = "";
  let levelGeneralId = "";
  let levelHigherId = "";
  let tempYearCatId = "";
  let tempYearLevelRoyalId = "";
  let tempYearLevelKmutnbId = "";

  const createdSubmissionIds: string[] = [];
  const createdAnnouncementIds: string[] = [];

  beforeAll(async () => {
    const regUser = async (email: string, fullName: string, role?: Role) => {
      const res = await app.handle(
        new Request("http://localhost/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password: "Password2027!",
            fullName,
            educationLevel: "general_public",
          }),
        })
      );
      const json: any = await res.json();
      expect(res.status).toBe(200);
      if (role && role !== Role.CONTESTANT) {
        await prisma.user.update({
          where: { id: json.user.id },
          data: { role },
        });
      }
      return { id: json.user.id as string, token: json.token as string };
    };

    const a = await regUser(adminEmail, "Admin Ops Tester", Role.ADMIN);
    adminUserId = a.id;
    adminToken = a.token;

    const c = await regUser(contestantEmail, "Contestant Ops Tester");
    contestantUserId = c.id;
    contestantToken = c.token;

    const o = await regUser(otherEmail, "Other Ops Tester");
    otherToken = o.token;

    const j1 = await regUser(judgeEmail, "Judge Alpha", Role.JUDGE);
    judgeUserId = j1.id;
    judgeToken = j1.token;

    const j2 = await regUser(judge2Email, "Judge Beta", Role.JUDGE);
    judge2UserId = j2.id;

    const cat = await prisma.category.findUniqueOrThrow({ where: { code: "engineering_ai" } });
    const lvlGen = await prisma.educationLevel.findUniqueOrThrow({
      where: { code: "general_public" },
    });
    const lvlHigh = await prisma.educationLevel.findUniqueOrThrow({
      where: { code: "higher_education" },
    });
    catEngId = cat.id;
    levelGeneralId = lvlGen.id;
    levelHigherId = lvlHigh.id;

    await prisma.competitionYear.deleteMany({ where: { year: tempYearNum } });

    const tempYear = await prisma.competitionYear.create({
      data: {
        year: tempYearNum,
        yearAd: tempYearNum - 543,
        titleTh: "ปีทดสอบระบบ Admin Ops",
        titleEn: "Admin Ops Test Year",
        isCurrent: false,
        royalTrophyPublished: false,
        status: CompetitionStatus.REVIEWING,
      },
    });
    tempYearId = tempYear.id;

    const yc = await prisma.competitionYearCategory.create({
      data: {
        competitionYearId: tempYearId,
        categoryId: catEngId,
        customNameTh: "วิศวกรรมและ AI ทดสอบ",
        isActive: true,
        orderIndex: 1,
      },
    });
    tempYearCatId = yc.id;

    const ylRoyal = await prisma.competitionYearLevel.create({
      data: {
        competitionYearId: tempYearId,
        educationLevelId: levelGeneralId,
        customNameTh: "บุคคลทั่วไป (ถ้วยเกียรติยศ)",
        isRoyalTrophy: true,
        trophyTitleTh: "ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี",
        trophyShortTh: "ถ้วยพระราชทานฯ",
        totalPrizeAmount: 90000,
        isActive: true,
        orderIndex: 1,
      },
    });
    tempYearLevelRoyalId = ylRoyal.id;

    const ylKmutnb = await prisma.competitionYearLevel.create({
      data: {
        competitionYearId: tempYearId,
        educationLevelId: levelHigherId,
        customNameTh: "อุดมศึกษา (ถ้วย มจพ.)",
        isRoyalTrophy: false,
        trophyTitleTh: "ถ้วยรางวัล มจพ.",
        trophyShortTh: "ถ้วยรางวัล มจพ.",
        totalPrizeAmount: 75000,
        isActive: true,
        orderIndex: 2,
      },
    });
    tempYearLevelKmutnbId = ylKmutnb.id;
  });

  afterAll(async () => {
    if (createdAnnouncementIds.length > 0) {
      await prisma.announcement.deleteMany({
        where: { id: { in: createdAnnouncementIds } },
      });
    }
    if (tempYearId) {
      await prisma.announcement.deleteMany({ where: { competitionYearId: tempYearId } });
      await prisma.submission.deleteMany({ where: { competitionYearId: tempYearId } });
      await prisma.competitionYear.deleteMany({ where: { id: tempYearId } });
    }
    if (createdSubmissionIds.length > 0) {
      await prisma.submission.deleteMany({ where: { id: { in: createdSubmissionIds } } });
    }
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [adminUserId, contestantUserId, judgeUserId, judge2UserId].filter(Boolean),
        },
      },
    });
    await prisma.user.deleteMany({ where: { email: otherEmail } });
  });

  async function seedSubmission(overrides: {
    suffix: string;
    educationLevelId?: string;
    competitionYearLevelId?: string;
    status?: SubmissionStatus;
    round1Status?: RoundStatus;
    round2Status?: RoundStatus;
    round3Status?: RoundStatus;
    titleTh?: string;
    teamName?: string;
    userId?: string;
    primaryCoordIdCard?: string;
    memberIdCard?: string;
  }) {
    const sub = await prisma.submission.create({
      data: {
        trackingCode: `OPS-${tempYearNum}-${overrides.suffix}-${ts.toString().slice(-4)}`,
        userId: overrides.userId ?? contestantUserId,
        competitionYearId: tempYearId,
        categoryId: catEngId,
        competitionYearCategoryId: tempYearCatId,
        educationLevelId: overrides.educationLevelId ?? levelGeneralId,
        competitionYearLevelId: overrides.competitionYearLevelId ?? tempYearLevelRoyalId,
        titleTh: overrides.titleTh ?? `ผลงานทดสอบ ${overrides.suffix}`,
        titleEn: `Test Project ${overrides.suffix}`,
        teamName: overrides.teamName ?? `Team ${overrides.suffix}`,
        affiliation: "มจพ.",
        abstractTh: "บทคัดย่อทดสอบ",
        status: overrides.status ?? SubmissionStatus.FINALIST,
        round1Status: overrides.round1Status ?? RoundStatus.PASSED,
        round2Status: overrides.round2Status ?? RoundStatus.PASSED,
        round3Status: overrides.round3Status ?? RoundStatus.PENDING,
        primaryCoordName: "ผู้ประสานงาน ทดสอบ",
        primaryCoordIdCard: overrides.primaryCoordIdCard ?? "enc:v1:secret-id-card-should-never-export",
        primaryCoordPhone: "081-000-9999",
        primaryCoordEmail: "coord-ops@kmutnb.ac.th",
        members: {
          create: [
            {
              fullName: "สมาชิก หนึ่ง",
              role: "หัวหน้าทีม",
              idCard: overrides.memberIdCard ?? "1100199998888",
              orderIndex: 1,
            },
          ],
        },
      },
    });
    createdSubmissionIds.push(sub.id);
    return sub;
  }

  test("1. All 4 Award Tiers populate accurate defaults for Royal and KMUTNB tiers and never fall back to Honorable Mention for Runner-Ups", async () => {
    const royalWinner = await seedSubmission({ suffix: "RGW" });
    const kmutnbWinner = await seedSubmission({
      suffix: "KGW",
      educationLevelId: levelHigherId,
      competitionYearLevelId: tempYearLevelKmutnbId,
    });
    const runnerUp1 = await seedSubmission({ suffix: "RU1" });
    const runnerUp2 = await seedSubmission({
      suffix: "RU2",
      educationLevelId: levelHigherId,
      competitionYearLevelId: tempYearLevelKmutnbId,
    });
    const honorable = await seedSubmission({ suffix: "HM1" });

    const patchAward = async (id: string, awardTier: AwardTier) => {
      const res = await app.handle(
        new Request(`http://localhost/api/submissions/${id}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "AWARDED",
            awardTier,
          }),
        })
      );
      expect(res.status).toBe(200);
      return (await res.json()) as any;
    };

    const rgwRes = await patchAward(royalWinner.id, AwardTier.GRAND_WINNER);
    // Read-time masked because royalTrophyPublished === false
    expect(rgwRes.data.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
    expect(rgwRes.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
    // Canonical DB stores ถ้วยพระราชทานฯ
    const rgwDb = await prisma.submission.findUniqueOrThrow({ where: { id: royalWinner.id } });
    expect(rgwDb.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");
    expect(rgwDb.awardNameEn).toBe("Grand Winner");
    expect(rgwDb.awardBadgeText).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");

    const kgwRes = await patchAward(kmutnbWinner.id, AwardTier.GRAND_WINNER);
    expect(kgwRes.data.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");
    const kgwDb = await prisma.submission.findUniqueOrThrow({ where: { id: kmutnbWinner.id } });
    expect(kgwDb.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");
    expect(kgwDb.awardNameEn).toBe("Grand Winner");
    expect(kgwDb.awardBadgeText).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");

    const ru1Res = await patchAward(runnerUp1.id, AwardTier.RUNNER_UP_1);
    expect(ru1Res.data.awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 1");
    expect(ru1Res.data.round3Result).toBe("รางวัลรองชนะเลิศอันดับ 1");
    const ru1Db = await prisma.submission.findUniqueOrThrow({ where: { id: runnerUp1.id } });
    expect(ru1Db.awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 1");
    expect(ru1Db.awardNameEn).toBe("1st Runner-Up");
    expect(ru1Db.awardBadgeText).toBe("รองชนะเลิศอันดับ 1");

    const ru2Res = await patchAward(runnerUp2.id, AwardTier.RUNNER_UP_2);
    expect(ru2Res.data.awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 2");
    expect(ru2Res.data.round3Result).toBe("รางวัลรองชนะเลิศอันดับ 2");
    const ru2Db = await prisma.submission.findUniqueOrThrow({ where: { id: runnerUp2.id } });
    expect(ru2Db.awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 2");
    expect(ru2Db.awardNameEn).toBe("2nd Runner-Up");
    expect(ru2Db.awardBadgeText).toBe("รองชนะเลิศอันดับ 2");

    const hmRes = await patchAward(honorable.id, AwardTier.HONORABLE_MENTION);
    expect(hmRes.data.awardNameTh).toBe("รางวัลชมเชย");
    const hmDb = await prisma.submission.findUniqueOrThrow({ where: { id: honorable.id } });
    expect(hmDb.awardNameEn).toBe("Honorable Mention");
    expect(hmDb.awardBadgeText).toBe("รางวัลชมเชย");

    // Flip tempYear to COMPLETED (still royalTrophyPublished: false) and inspect GET /api/winners
    await prisma.competitionYear.update({
      where: { id: tempYearId },
      data: { status: CompetitionStatus.COMPLETED },
    });
    try {
      const winRes = await app.handle(
        new Request(`http://localhost/api/winners?year=${tempYearNum}`)
      );
      expect(winRes.status).toBe(200);
      const winJson: any = await winRes.json();
      expect(winJson.data.length).toBe(5);

      const byId = new Map<string, any>(winJson.data.map((w: any) => [w.id, w]));
      expect(byId.get(royalWinner.id).awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
      expect(byId.get(royalWinner.id).awardNameEn).toBe("Grand Winner");
      expect(byId.get(kmutnbWinner.id).awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");
      expect(byId.get(runnerUp1.id).awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 1");
      expect(byId.get(runnerUp1.id).awardNameEn).toBe("1st Runner-Up");
      expect(byId.get(runnerUp1.id).awardBadgeText).toBe("รองชนะเลิศอันดับ 1");
      expect(byId.get(runnerUp1.id).awardNameTh).not.toContain("ชมเชย");
      expect(byId.get(runnerUp2.id).awardNameTh).toBe("รางวัลรองชนะเลิศอันดับ 2");
      expect(byId.get(runnerUp2.id).awardNameEn).toBe("2nd Runner-Up");
      expect(byId.get(runnerUp2.id).awardBadgeText).toBe("รองชนะเลิศอันดับ 2");
      expect(byId.get(runnerUp2.id).awardNameTh).not.toContain("ชมเชย");
      expect(byId.get(honorable.id).awardNameTh).toBe("รางวัลชมเชย");
    } finally {
      await prisma.competitionYear.update({
        where: { id: tempYearId },
        data: { status: CompetitionStatus.REVIEWING },
      });
    }
  });

  test("2. REJECTED preserves passed earlier rounds accurately across PASSED_FIRST_ROUND, FINALIST, and AWARDED", async () => {
    const r1Passed = await seedSubmission({
      suffix: "REJ1",
      status: SubmissionStatus.PASSED_FIRST_ROUND,
      round1Status: RoundStatus.PASSED,
      round2Status: RoundStatus.PENDING,
      round3Status: RoundStatus.PENDING,
    });
    const r2Finalist = await seedSubmission({
      suffix: "REJ2",
      status: SubmissionStatus.FINALIST,
      round1Status: RoundStatus.PASSED,
      round2Status: RoundStatus.PASSED,
      round3Status: RoundStatus.PENDING,
    });
    const awardedSub = await seedSubmission({
      suffix: "REJ3",
      status: SubmissionStatus.AWARDED,
      round1Status: RoundStatus.PASSED,
      round2Status: RoundStatus.PASSED,
      round3Status: RoundStatus.PASSED,
    });
    await prisma.submission.update({
      where: { id: awardedSub.id },
      data: { awardTier: AwardTier.HONORABLE_MENTION, awardNameTh: "รางวัลชมเชย" },
    });

    const reject = async (id: string) => {
      const res = await app.handle(
        new Request(`http://localhost/api/submissions/${id}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: "REJECTED" }),
        })
      );
      expect(res.status).toBe(200);
      return (await res.json()) as any;
    };

    const res1 = await reject(r1Passed.id);
    expect(res1.data.round1Status).toBe("PASSED");
    expect(res1.data.round2Status).toBe("FAILED");
    expect(res1.data.round3Status).toBe("PENDING");
    expect(res1.data.awardTier).toBeNull();

    const res2 = await reject(r2Finalist.id);
    expect(res2.data.round1Status).toBe("PASSED");
    expect(res2.data.round2Status).toBe("PASSED");
    expect(res2.data.round3Status).toBe("FAILED");
    expect(res2.data.awardTier).toBeNull();

    const res3 = await reject(awardedSub.id);
    expect(res3.data.round1Status).toBe("FAILED");
    expect(res3.data.round2Status).toBe("FAILED");
    expect(res3.data.round3Status).toBe("FAILED");
    expect(res3.data.awardTier).toBeNull();
    expect(res3.data.awardNameTh).toBe("");
  });

  test("3. POST /api/submissions/bulk-status enforces auth/role, rejects AWARDED (400), and batch updates", async () => {
    const subA = await seedSubmission({
      suffix: "BLKA",
      status: SubmissionStatus.UNDER_REVIEW,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
    });
    const subB = await seedSubmission({
      suffix: "BLKB",
      status: SubmissionStatus.PASSED_FIRST_ROUND,
      round1Status: RoundStatus.PASSED,
      round2Status: RoundStatus.PENDING,
    });

    const unauth = await app.handle(
      new Request("http://localhost/api/submissions/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionIds: [subA.id], status: "PASSED_FIRST_ROUND" }),
      })
    );
    expect(unauth.status).toBe(401);

    for (const token of [contestantToken, judgeToken]) {
      const forb = await app.handle(
        new Request("http://localhost/api/submissions/bulk-status", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ submissionIds: [subA.id], status: "PASSED_FIRST_ROUND" }),
        })
      );
      expect(forb.status).toBe(403);
    }

    const awardedReject = await app.handle(
      new Request("http://localhost/api/submissions/bulk-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ submissionIds: [subA.id], status: "AWARDED" }),
      })
    );
    expect(awardedReject.status).toBe(400);

    const okBulk = await app.handle(
      new Request("http://localhost/api/submissions/bulk-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          submissionIds: [subA.id, subB.id, "non-existent-id-xyz"],
          status: "FINALIST",
          feedback: "ผ่านเข้าสู่รอบชิงชนะเลิศ",
        }),
      })
    );
    expect(okBulk.status).toBe(200);
    const okJson: any = await okBulk.json();
    expect(okJson.success).toBe(true);
    expect(okJson.updatedCount).toBe(2);
    expect(okJson.skippedIds).toEqual(["non-existent-id-xyz"]);

    const freshA = await prisma.submission.findUniqueOrThrow({ where: { id: subA.id } });
    expect(freshA.status).toBe(SubmissionStatus.FINALIST);
    expect(freshA.round1Status).toBe(RoundStatus.PASSED);
    expect(freshA.round2Status).toBe(RoundStatus.PASSED);

    // Returning to DRAFT fires email
    clearTestEmailOutbox();
    const toDraft = await app.handle(
      new Request("http://localhost/api/submissions/bulk-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          submissionIds: [subA.id],
          status: "DRAFT",
          feedback: "กรุณาปรับปรุงไฟล์แบบฟอร์ม",
        }),
      })
    );
    expect(toDraft.status).toBe(200);
    const mail = testEmailOutbox.find((m) => m.kind === "submission_returned_draft");
    expect(mail).toBeDefined();
    expect(mail?.text).toContain("กรุณาปรับปรุงไฟล์แบบฟอร์ม");
  });

  test("4. DELETE /api/submissions/:id supports admin delete with 409 guard + ?force=true roster cleanup while preserving contestant rules", async () => {
    const conDraft = await seedSubmission({
      suffix: "CDFT",
      status: SubmissionStatus.DRAFT,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
    });
    const conSubmitted = await seedSubmission({
      suffix: "CSUB",
      status: SubmissionStatus.SUBMITTED,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
    });
    const adminEvalSub = await seedSubmission({
      suffix: "ADEL",
      status: SubmissionStatus.UNDER_REVIEW,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
    });

    await prisma.submissionEvaluation.create({
      data: {
        submissionId: adminEvalSub.id,
        judgeId: judgeUserId,
        round: EvaluationRound.ROUND_1,
        scores: { C1: 4 },
        weightedTotal: 80,
        comment: "คะแนนทดสอบก่อนลบ",
      },
    });

    const ann = await prisma.announcement.create({
      data: {
        competitionYearId: tempYearId,
        type: "FINALISTS",
        badgeText: "ทดสอบ Roster",
        dateStr: "มกราคม 2598",
        title: "ประกาศทดสอบการลบผลงาน",
        abstract: "ทดสอบการล้าง roster",
        isPublished: false,
        roster: {
          create: [
            {
              submissionId: adminEvalSub.id,
              code: adminEvalSub.trackingCode,
              title: adminEvalSub.titleTh,
              team: adminEvalSub.teamName,
              level: "บุคคลทั่วไป",
              orderIndex: 1,
            },
          ],
        },
      },
    });
    createdAnnouncementIds.push(ann.id);

    // Other contestant cannot delete someone else's draft (403)
    const otherDel = await app.handle(
      new Request(`http://localhost/api/submissions/${conDraft.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${otherToken}` },
      })
    );
    expect(otherDel.status).toBe(403);

    // Owner cannot delete SUBMITTED (400)
    const ownerSubDel = await app.handle(
      new Request(`http://localhost/api/submissions/${conSubmitted.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${contestantToken}` },
      })
    );
    expect(ownerSubDel.status).toBe(400);

    // Owner CAN delete own DRAFT (200)
    const ownerDraftDel = await app.handle(
      new Request(`http://localhost/api/submissions/${conDraft.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${contestantToken}` },
      })
    );
    expect(ownerDraftDel.status).toBe(200);

    // Admin deleting evaluated submission without ?force=true gets 409
    const admin409 = await app.handle(
      new Request(`http://localhost/api/submissions/${adminEvalSub.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(admin409.status).toBe(409);
    const json409: any = await admin409.json();
    expect(json409.requiresConfirmation).toBe(true);
    expect(json409.evaluationsCount).toBe(1);

    // Admin deleting with ?force=true succeeds and cleans announcementRoster
    const adminForce = await app.handle(
      new Request(`http://localhost/api/submissions/${adminEvalSub.id}?force=true`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(adminForce.status).toBe(200);
    expect(
      await prisma.announcementRoster.count({ where: { submissionId: adminEvalSub.id } })
    ).toBe(0);
    expect(
      await prisma.submission.findUnique({ where: { id: adminEvalSub.id } })
    ).toBeNull();
  });

  test("5. GET /api/submissions/export enforces ADMIN only, UTF-8 BOM, CSV formula neutralization, no idCard, and strict round filter", async () => {
    const formulaSub = await seedSubmission({
      suffix: "CSV1",
      titleTh: "=SUM(A1:A2)+1",
      teamName: "@EvilTeam",
      status: SubmissionStatus.UNDER_REVIEW,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
      primaryCoordIdCard: "enc:v1:TOPSECRET_IDCARD_123",
      memberIdCard: "9999888877776",
    });
    const r2EligibleSub = await seedSubmission({
      suffix: "CSV2",
      titleTh: "ผ่านรอบ 1 พร้อมแข่งรอบ 2",
      status: SubmissionStatus.PASSED_FIRST_ROUND,
      round1Status: RoundStatus.PASSED,
      round2Status: RoundStatus.PENDING,
    });
    const submittedOnlySub = await seedSubmission({
      suffix: "CSV3",
      titleTh: "ยังไม่ผ่านคัดกรอง",
      status: SubmissionStatus.SUBMITTED,
      round1Status: RoundStatus.PENDING,
      round2Status: RoundStatus.PENDING,
    });

    await prisma.submissionEvaluation.createMany({
      data: [
        {
          submissionId: formulaSub.id,
          judgeId: judgeUserId,
          round: EvaluationRound.ROUND_1,
          scores: { C1: 4 },
          weightedTotal: 80,
          comment: "R1 J1",
        },
        {
          submissionId: r2EligibleSub.id,
          judgeId: judgeUserId,
          round: EvaluationRound.ROUND_2,
          scores: { C1: 5 },
          weightedTotal: 90,
          comment: "R2 J1",
        },
        {
          submissionId: r2EligibleSub.id,
          judgeId: judge2UserId,
          round: EvaluationRound.ROUND_2,
          scores: { C1: 4 },
          weightedTotal: 84,
          comment: "R2 J2",
        },
      ],
    });

    // 403 for non-admin
    const judgeExport = await app.handle(
      new Request(`http://localhost/api/submissions/export?year=${tempYearNum}`, {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    expect(judgeExport.status).toBe(403);

    // Submissions CSV
    const subCsvRes = await app.handle(
      new Request(
        `http://localhost/api/submissions/export?year=${tempYearNum}&type=submissions`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      )
    );
    expect(subCsvRes.status).toBe(200);
    expect(subCsvRes.headers.get("Content-Type")).toContain("text/csv");
    expect(subCsvRes.headers.get("Content-Disposition")).toContain(
      `innoaward-${tempYearNum}-submissions.csv`
    );

    const subCsvText = await subCsvRes.text();
    expect(subCsvText.charCodeAt(0)).toBe(0xfeff);
    expect(subCsvText).not.toContain("idCard");
    expect(subCsvText).not.toContain("TOPSECRET_IDCARD_123");
    expect(subCsvText).not.toContain("9999888877776");
    expect(subCsvText).toContain(`"'=SUM(A1:A2)+1"`);
    expect(subCsvText).toContain(`"'@EvilTeam"`);

    // Scores CSV for ROUND_2 enforces strict round gating
    const r2CsvRes = await app.handle(
      new Request(
        `http://localhost/api/submissions/export?year=${tempYearNum}&type=scores&round=ROUND_2`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      )
    );
    expect(r2CsvRes.status).toBe(200);
    expect(r2CsvRes.headers.get("Content-Disposition")).toContain(
      `innoaward-${tempYearNum}-scores-round_2.csv`
    );

    const r2CsvText = await r2CsvRes.text();
    expect(r2CsvText.charCodeAt(0)).toBe(0xfeff);
    expect(r2CsvText).toContain(r2EligibleSub.trackingCode);
    expect(r2CsvText).toContain("Judge Alpha: 90.00; Judge Beta: 84.00");
    expect(r2CsvText).not.toContain(formulaSub.trackingCode);
    expect(r2CsvText).not.toContain(submittedOnlySub.trackingCode);
  });

  test("6. Announcements Admin CRUD (GET /admin, POST, PATCH hide/edit/PDF, DELETE) hides unpublished from public", async () => {
    const nonAdminList = await app.handle(
      new Request(`http://localhost/api/announcements/admin?year=${tempYearNum}`, {
        headers: { Authorization: `Bearer ${contestantToken}` },
      })
    );
    expect(nonAdminList.status).toBe(403);

    // Reject unsafe pdfUrl
    const badPdf = await app.handle(
      new Request("http://localhost/api/announcements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          year: tempYearNum,
          type: "GENERAL",
          title: "ประกาศลิงก์ไม่ปลอดภัย",
          abstract: "ทดสอบ",
          pdfUrl: "javascript:alert(1)",
        }),
      })
    );
    expect(badPdf.status).toBe(400);

    // Create published announcement
    const createRes = await app.handle(
      new Request("http://localhost/api/announcements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          year: tempYearNum,
          type: "FINALISTS",
          title: "ประกาศรายชื่อผู้เข้ารอบทดสอบ",
          abstract: "สรุปรายชื่อผู้ผ่านเข้ารอบ",
          isPublished: true,
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const createdJson: any = await createRes.json();
    const annId = createdJson.data.id as string;
    createdAnnouncementIds.push(annId);
    expect(createdJson.data.badgeClass).toBe("announcement-badge-finalist");
    expect(createdJson.data.isPublished).toBe(true);

    // Public list includes it
    const pubList1: any = await (
      await app.handle(new Request(`http://localhost/api/announcements?year=${tempYearNum}`))
    ).json();
    expect(pubList1.data.some((a: any) => a.id === annId)).toBe(true);

    // PATCH: hide + edit title + attach PDF
    const patchRes = await app.handle(
      new Request(`http://localhost/api/announcements/${annId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: "ประกาศรายชื่อผู้เข้ารอบ (อัปเดตแล้ว)",
          pdfUrl: "https://drive.google.com/file/d/official-roster/view",
          isPublished: false,
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchJson: any = await patchRes.json();
    expect(patchJson.data.isPublished).toBe(false);
    expect(patchJson.data.pdfUrl).toBe("https://drive.google.com/file/d/official-roster/view");

    // Public list hides it
    const pubList2: any = await (
      await app.handle(new Request(`http://localhost/api/announcements?year=${tempYearNum}`))
    ).json();
    expect(pubList2.data.some((a: any) => a.id === annId)).toBe(false);

    // Admin list still shows it with rosterCount
    const adminList: any = await (
      await app.handle(
        new Request(`http://localhost/api/announcements/admin?year=${tempYearNum}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      )
    ).json();
    const foundAdmin = adminList.data.find((a: any) => a.id === annId);
    expect(foundAdmin).toBeDefined();
    expect(foundAdmin.isPublished).toBe(false);
    expect(foundAdmin.rosterCount).toBe(0);

    // DELETE removes it
    const delRes = await app.handle(
      new Request(`http://localhost/api/announcements/${annId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(delRes.status).toBe(200);

    // Deleting again returns 404
    const del404 = await app.handle(
      new Request(`http://localhost/api/announcements/${annId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(del404.status).toBe(404);
  });
});
