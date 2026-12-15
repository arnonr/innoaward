import { afterAll, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { submissionsController } from "../src/modules/submissions/submissions.controller";
import { authController } from "../src/modules/auth/auth.controller";
import { prisma } from "../src/lib/prisma";
import { clearTestEmailOutbox, testEmailOutbox } from "../src/lib/mailer";
import { EvaluationRound, Role } from "@prisma/client";

describe("Submissions & Tracking Module (/api/submissions)", () => {
  const app = new Elysia()
    .use(authController)
    .use(submissionsController);

  const ts = Date.now();
  const freshEmail = `contestant-${ts}@kmutnb.ac.th`;
  const otherEmail = `other-${ts}@kmutnb.ac.th`;
  const gateEmail = `gate-tester-${ts}@kmutnb.ac.th`;
  const guardEmail = `guard-tester-${ts}@kmutnb.ac.th`;
  const syncEmail = `sync-2570-${ts}@kmutnb.ac.th`;
  const adminCatEmail = `admin-cat-${ts}@kmutnb.ac.th`;
  const judgeCatEmail = `judge-cat-${ts}@kmutnb.ac.th`;

  let contestantToken = "";
  let createdTrackingCode = "";
  let createdSubmissionId = "";
  let secondTrackingCode = "";
  let secondSubmissionId = "";
  const cleanupSubmissionIds: string[] = [];

  afterAll(async () => {
    const ids = [
      createdSubmissionId,
      secondSubmissionId,
      ...cleanupSubmissionIds,
    ].filter(Boolean);
    if (ids.length > 0) {
      await prisma.submission.deleteMany({
        where: { id: { in: ids } },
      });
    }
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            freshEmail,
            otherEmail,
            gateEmail,
            guardEmail,
            syncEmail,
            adminCatEmail,
            judgeCatEmail,
          ],
        },
      },
    });
  });

  test("Register and login contestant to get token", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: freshEmail,
          password: "Contestant2026!",
          fullName: "นักนวัตกรรม ทดสอบระบบ",
          phone: "081-234-5678",
          institution: "มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ",
          educationLevel: "general_public",
        }),
      })
    );
    expect(regRes.status).toBe(200);

    const loginRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: freshEmail,
          password: "Contestant2026!",
        }),
      })
    );

    const json: any = await loginRes.json();
    expect(loginRes.status).toBe(200);
    expect(json.token).toBeDefined();
    contestantToken = json.token;
  });

  test("POST /api/submissions creates a new 2570 general_public submission with coverImage, members, and competitionYearLevel", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "ระบบ AI คัดแยกขยะอัตโนมัติด้วยเซนเซอร์สเปกตรัม",
          titleEn: "Automated AI Waste Sorting System via Spectral Sensors",
          category: "engineering_ai",
          educationLevel: "general_public",
          teamName: "GreenVision AI",
          advisorName: "ผศ.ดร. นวัตกรรม สิ่งแวดล้อม",
          members: ["นาย ชัยชนะ เทคโนโลยี", "นางสาว ปัญญา นวัตกรรม"],
          abstractTh: "ระบบตรวจจับและคัดแยกขยะพลาสติกชีวภาพแบบอัตโนมัติด้วย AI และ Spectral Camera ความแม่นยำ 99%",
          abstractEn: "Automated bio-plastic waste detection and sorting robot with 99% accuracy using Spectral Vision.",
          coverImage: "/photo_candidates/robotics_engineer.jpg",
          videoUrl: "https://youtube.com/watch?v=mock123",
          documentUrl: "https://drive.google.com/mock-doc.pdf",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    createdTrackingCode = json.data?.trackingCode || "";
    createdSubmissionId = json.data?.id || "";
    expect(json.success).toBe(true);
    expect(json.data.trackingCode).toMatch(/^KMUTNB-2570-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(json.data.status).toBe("SUBMITTED");
    expect(json.data.coverImage).toBe("/photo_candidates/robotics_engineer.jpg");
    expect(json.data.members.length).toBe(2);
    expect(json.data.competitionYearLevelId).toBeTruthy();
    expect(json.data.competitionYearLevel?.isRoyalTrophy).toBe(true);
    expect(json.data.isRoyalTrophy).toBe(true);
    expect(json.data.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(typeof json.data.categoryNameTh).toBe("string");
    expect(json.data.categoryNameTh.length).toBeGreaterThan(0);
    expect(typeof json.data.educationLevelNameTh).toBe("string");
    expect(json.data.educationLevelNameTh).toBe("บุคคลทั่วไป");
  });

  test("GET /api/submissions/status/:trackingCode retrieves submission status and Royal Trophy metadata correctly", async () => {
    const response = await app.handle(
      new Request(`http://localhost/api/submissions/status/${createdTrackingCode}`)
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.trackingCode).toBe(createdTrackingCode);
    expect(json.data.titleTh).toContain("ระบบ AI คัดแยกขยะอัตโนมัติ");
    expect(json.data.teamName).toBe("GreenVision AI");
    expect(json.data.status).toBe("SUBMITTED");
    expect(json.data.category).toBe("engineering_ai");
    expect(json.data.educationLevel).toBe("general_public");
    expect(json.data.isRoyalTrophy).toBe(true);
    expect(json.data.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
  });

  test("GET /api/submissions/my returns submissions for authenticated user", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/submissions/my", {
        headers: {
          Authorization: `Bearer ${contestantToken}`,
        },
      })
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.some((s: any) => s.id === createdSubmissionId)).toBe(true);
  });

  test("GET /api/submissions/status/INVALID-CODE returns 404", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/submissions/status/INVALID-CODE-9999")
    );

    expect(response.status).toBe(404);
    const json: any = await response.json();
    expect(json.success).toBe(false);
    expect(json.message).toContain("ไม่พบรหัสติดตาม");
  });

  test("POST /api/submissions creates full higher_education dossier with affiliation, object members, coordinators, and sanitizes round statuses", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "เครื่องควบคุมและบันทึกผลการเชื่อมท่อ HDPE แบบอัจฉริยะ",
          titleEn: "Smart HDPE Pipe Welding Controller",
          category: "others",
          educationLevel: "higher_education",
          teamName: "เขาชื่ออะไร",
          affiliation: "คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ",
          advisorName: "อ.สมมติ ทดสอบระบบ",
          abstractTh: "ระบบควบคุมและบันทึกข้อมูลการเชื่อมท่อ HDPE แบบ Butt Fusion",
          members: [
            { fullName: "อ.สมมติ ทดสอบระบบ", role: "หัวหน้าทีม", idCard: "5-1601-00000-00-1" },
            { fullName: "นาย นวัตกร วิจัยดี", role: "สมาชิก", idCard: "1100100234567" },
          ],
          primaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "5-1601-00000-00-1",
            phone: "089-000-1234",
            email: "mock-lead@example.ac.th",
          },
          secondaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "AA9876543",
            phone: "089-000-1234",
            email: "mock-backup@example.ac.th",
          },
          files: {
            proposalPdfUrl: "https://drive.google.com/proposal.pdf",
            videoUrl: "https://youtube.com/watch?v=hdpe123",
            imageUrl: "/hdpe-poster.jpg",
            posterUrl: "",
            presentationUrl: "",
          },
          // Attempt privilege escalation (must be ignored by server)
          round1Status: "PASSED",
          round2Status: "PASSED",
          round3Status: "PASSED",
          round3Result: "รางวัลชนะเลิศ",
          hasPrototypeConfirmed: true,
          isDraft: true,
        }),
      })
    );

    expect(response.status).toBe(200);
    const json: any = await response.json();
    secondTrackingCode = json.data?.trackingCode || "";
    secondSubmissionId = json.data?.id || "";
    expect(json.success).toBe(true);
    expect(json.data.affiliation).toContain("คณะครุศาสตร์อุตสาหกรรม");
    expect(json.data.round1Status).toBe("PENDING");
    expect(json.data.round2Status).toBe("PENDING");
    expect(json.data.round3Status).toBe("PENDING");
    expect(json.data.round3Result).toBe("");
    expect(json.data.members[0].idCard).toBe("5-1601-00000-00-1");
    expect(json.data.competitionYearLevel?.isRoyalTrophy).toBe(false);
    expect(json.data.isRoyalTrophy).toBe(false);
    expect(json.data.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");
    expect(typeof json.data.categoryNameTh).toBe("string");
    expect(typeof json.data.educationLevelNameTh).toBe("string");
    expect(json.data.educationLevelNameTh).toBe("อุดมศึกษา");
  });

  test("POST /api/submissions enforces max 2 projects per account while allowing updates to existing projects", async () => {
    const thirdRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "โครงการที่ 3 เกินโควตา",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "QuotaExceeded",
          isDraft: true,
        }),
      })
    );
    expect(thirdRes.status).toBe(400);
    const thirdJson: any = await thirdRes.json();
    expect(thirdJson.success).toBe(false);
    expect(thirdJson.message).toContain("2 โครงการ");

    // Updating existing project #2 by id succeeds even when account has 2 projects
    const updateRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          id: secondSubmissionId,
          titleTh: "เครื่องควบคุมและบันทึกผลการเชื่อมท่อ HDPE แบบอัจฉริยะ (แก้ไขครั้งที่ 1)",
          titleEn: "Smart HDPE Pipe Welding Controller",
          category: "others",
          educationLevel: "higher_education",
          teamName: "เขาชื่ออะไร",
          affiliation: "คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ",
          advisorName: "อ.สมมติ ทดสอบระบบ",
          abstractTh: "ระบบควบคุมและบันทึกข้อมูลการเชื่อมท่อ HDPE แบบ Butt Fusion",
          members: [
            { fullName: "อ.สมมติ ทดสอบระบบ", role: "หัวหน้าทีม", idCard: "5-1601-00000-00-1" },
            { fullName: "นาย นวัตกร วิจัยดี", role: "สมาชิก", idCard: "1100100234567" },
          ],
          primaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "5-1601-00000-00-1",
            phone: "089-000-1234",
            email: "mock-lead@example.ac.th",
          },
          secondaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "AA9876543",
            phone: "089-000-1234",
            email: "mock-backup@example.ac.th",
          },
          files: {
            proposalPdfUrl: "https://drive.google.com/proposal.pdf",
            videoUrl: "https://youtube.com/watch?v=hdpe123",
            imageUrl: "/hdpe-poster.jpg",
          },
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(updateRes.status).toBe(200);
    const updateJson: any = await updateRes.json();
    expect(updateJson.data.titleTh).toContain("แก้ไขครั้งที่ 1");
    expect(updateJson.data.status).toBe("SUBMITTED");

    // Once SUBMITTED, owner cannot downgrade back to DRAFT (400), CAN update while SUBMITTED (200 + confirmation email),
    // and is blocked (403) once status advances to UNDER_REVIEW
    const downgradeRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          id: secondSubmissionId,
          titleTh: "พยายามถอยกลับเป็นฉบับร่าง",
          category: "others",
          educationLevel: "higher_education",
          teamName: "เขาชื่ออะไร",
          isDraft: true,
        }),
      })
    );
    expect(downgradeRes.status).toBe(400);

    clearTestEmailOutbox();
    const submittedEditRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          id: secondSubmissionId,
          titleTh: "เครื่องเชื่อมท่อ HDPE อัตโนมัติ (แก้ไขขณะ SUBMITTED)",
          titleEn: "Smart HDPE Pipe Welding Controller",
          category: "others",
          educationLevel: "higher_education",
          teamName: "เขาชื่ออะไร",
          affiliation: "คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ",
          advisorName: "อ.สมมติ ทดสอบระบบ",
          abstractTh: "ระบบควบคุมและบันทึกข้อมูลการเชื่อมท่อ HDPE แบบ Butt Fusion",
          members: [
            { fullName: "อ.สมมติ ทดสอบระบบ", role: "หัวหน้าทีม", idCard: "5-1601-00000-00-1" },
            { fullName: "นาย นวัตกร วิจัยดี", role: "สมาชิก", idCard: "1100100234567" },
          ],
          primaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "5-1601-00000-00-1",
            phone: "089-000-1234",
            email: "mock-lead@example.ac.th",
          },
          secondaryCoordinator: {
            name: "อ.สมมติ ทดสอบระบบ",
            idCard: "AA9876543",
            phone: "089-000-1234",
            email: "mock-backup@example.ac.th",
          },
          files: {
            proposalPdfUrl: "https://drive.google.com/proposal.pdf",
            videoUrl: "https://youtube.com/watch?v=hdpe123",
            imageUrl: "/hdpe-poster.jpg",
          },
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(submittedEditRes.status).toBe(200);
    const submittedEditJson: any = await submittedEditRes.json();
    expect(submittedEditJson.data.status).toBe("SUBMITTED");
    expect(submittedEditJson.data.titleTh).toContain("แก้ไขขณะ SUBMITTED");
    const confirmEmail = testEmailOutbox.find(
      (m) => m.kind === "submission_confirmation" && m.to === freshEmail
    );
    expect(confirmEmail).toBeDefined();
    expect(confirmEmail?.cc).toBe("mock-lead@example.ac.th");
    expect(confirmEmail?.text).toContain(secondTrackingCode);

    // Advance temporarily to UNDER_REVIEW -> owner edit is locked with 403, then restore SUBMITTED
    await prisma.submission.update({
      where: { id: secondSubmissionId },
      data: { status: "UNDER_REVIEW" },
    });
    try {
      const lockedEditRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            id: secondSubmissionId,
            titleTh: "พยายามแก้ไขหลังเจ้าหน้าที่รับตรวจ",
            category: "others",
            educationLevel: "higher_education",
            teamName: "เขาชื่ออะไร",
            hasPrototypeConfirmed: true,
            isDraft: false,
          }),
        })
      );
      expect(lockedEditRes.status).toBe(403);
    } finally {
      await prisma.submission.update({
        where: { id: secondSubmissionId },
        data: { status: "SUBMITTED" },
      });
    }
  });

  test("GET /api/submissions/status/:trackingCode redacts PII & private artifacts for public, encrypts idCards at rest, and unmasks for owner", async () => {
    const dbSub = await prisma.submission.findUnique({
      where: { id: secondSubmissionId },
      include: { members: true },
    });
    expect(dbSub?.primaryCoordIdCard).toStartWith("enc:v1:");
    expect(dbSub?.secondaryCoordIdCard).toStartWith("enc:v1:");
    expect(dbSub?.members[0]?.idCard).toStartWith("enc:v1:");

    const publicRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${secondTrackingCode}`)
    );
    expect(publicRes.status).toBe(200);
    const pubJson: any = await publicRes.json();
    expect(pubJson.data.primaryCoordinator.idCard).toBe("");
    expect(pubJson.data.primaryCoordinator.phone).toBe("");
    expect(pubJson.data.primaryCoordinator.email).toBe("");
    expect(pubJson.data.secondaryCoordinator.idCard).toBe("");
    expect(pubJson.data.members).toEqual([]);
    expect(pubJson.data.memberDetails).toEqual([]);
    expect(pubJson.data.abstractTh).toBe("");
    expect(pubJson.data.artifacts.proposalPdfUrl).toBe("");
    expect(pubJson.data.artifacts.videoUrl).toBe("");
    expect(pubJson.data.artifacts.imageUrl).toBe("");
    expect(pubJson.data.isRoyalTrophy).toBe(false);
    expect(pubJson.data.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");

    const ownerRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${secondTrackingCode}`, {
        headers: { Authorization: `Bearer ${contestantToken}` },
      })
    );
    const ownerJson: any = await ownerRes.json();
    expect(ownerJson.data.primaryCoordinator.idCard).toBe("5-1601-00000-00-1");
    expect(ownerJson.data.primaryCoordinator.phone).toBe("089-000-1234");
    expect(ownerJson.data.primaryCoordinator.email).toBe("mock-lead@example.ac.th");
    expect(ownerJson.data.memberDetails[0].idCard).toBe("5-1601-00000-00-1");
    expect(pubJson.data.userId).toBe("");

    // GET /api/submissions/:id also redacts PII for unauthenticated requests
    const byIdPublicRes = await app.handle(
      new Request(`http://localhost/api/submissions/${pubJson.data.id}`)
    );
    expect(byIdPublicRes.status).toBe(200);
    const byIdPubJson: any = await byIdPublicRes.json();
    expect(byIdPubJson.data.primaryCoordinator.idCard).toBe("");
    expect(byIdPubJson.data.memberDetails).toEqual([]);
    expect(byIdPubJson.data.abstractTh).toBe("");
    expect(byIdPubJson.data.isRoyalTrophy).toBe(false);
    expect(byIdPubJson.data.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");

    // Unauthenticated POST /api/submissions returns 401 (F-02)
    const hijackRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pubJson.data.id,
          titleTh: "Hijacked Title",
          category: "others",
          educationLevel: "higher_education",
          teamName: "Hijacker",
        }),
      })
    );
    expect(hijackRes.status).toBe(401);
  });

  test("POST /api/submissions enforces active 2570 CompetitionYearLevel and mandatory Prototype gate while allowing drafts", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: gateEmail,
          password: "Contestant2026!",
          fullName: "ผู้ทดสอบ เกณฑ์ปี 2570",
          educationLevel: "below_higher",
        }),
      })
    );
    expect(regRes.status).toBe(200);
    const regJson: any = await regRes.json();
    const gateToken = regJson.token;

    // 1. Review Focus #4: CONTESTANT submitting inactive legacy level higher_and_above for year 2570 returns 400
    const inactiveLevelRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gateToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ผลงานทดสอบส่งระดับเดิมในปี 2570",
          category: "agri_food",
          educationLevel: "higher_and_above",
          teamName: "LegacyLevelTeam",
          abstractTh: "ทดสอบการส่งระดับที่ไม่เปิดรับในปี 2570",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(inactiveLevelRes.status).toBe(400);
    const inactiveLevelJson: any = await inactiveLevelRes.json();
    expect(inactiveLevelJson.success).toBe(false);
    expect(inactiveLevelJson.message).toContain(
      "ประเภทการแข่งขันที่เลือกไม่เปิดรับในปีการแข่งขันนี้"
    );

    // 1b. CONTESTANT submitting inactive legacy 2569 category medical_device for year 2570 returns 400
    const inactiveCatRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gateToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ผลงานทดสอบส่งสาขาเดิมในปี 2570",
          category: "medical_device",
          educationLevel: "general_public",
          teamName: "LegacyCategoryTeam",
          abstractTh: "ทดสอบการส่งสาขาที่ไม่เปิดรับในปี 2570",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(inactiveCatRes.status).toBe(400);
    const inactiveCatJson: any = await inactiveCatRes.json();
    expect(inactiveCatJson.success).toBe(false);
    expect(inactiveCatJson.message).toContain(
      "หมวดหมู่นวัตกรรมที่เลือกไม่เปิดรับในปีการแข่งขันนี้"
    );

    // 2. Final submission (isDraft: false) with hasPrototypeConfirmed: false returns 400 mentioning Prototype
    const noProtoRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gateToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ผลงานแนวคิดที่ยังไม่มีชิ้นงานต้นแบบ",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "IdeaOnlyTeam",
          abstractTh: "ทดสอบการไม่ยืนยันชิ้นงานต้นแบบ",
          hasPrototypeConfirmed: false,
          isDraft: false,
        }),
      })
    );
    expect(noProtoRes.status).toBe(400);
    const noProtoJson: any = await noProtoRes.json();
    expect(noProtoJson.success).toBe(false);
    expect(noProtoJson.message).toContain("Prototype");

    // 3. Review Focus #1: Draft save (isDraft: true) with hasPrototypeConfirmed: false succeeds (200, DRAFT)
    const draftRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gateToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ฉบับร่างผลงานเกษตรอัจฉริยะ",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "AgriDraftTeam",
          abstractTh: "บันทึกร่างไว้ก่อนยืนยันชิ้นงานต้นแบบ",
          hasPrototypeConfirmed: false,
          isDraft: true,
        }),
      })
    );
    expect(draftRes.status).toBe(200);
    const draftJson: any = await draftRes.json();
    expect(draftJson.success).toBe(true);
    expect(draftJson.data.status).toBe("DRAFT");
    if (draftJson.data?.id) {
      cleanupSubmissionIds.push(draftJson.data.id);
    }

    // 4. Unauthenticated lookup of DRAFT returns 404 (F-03/F-12), while owner sees year-scoped metadata
    const unauthDraftRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${draftJson.data.trackingCode}`)
    );
    expect(unauthDraftRes.status).toBe(404);

    const draftStatusRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${draftJson.data.trackingCode}`, {
        headers: { Authorization: `Bearer ${gateToken}` },
      })
    );
    expect(draftStatusRes.status).toBe(200);
    const draftStatusJson: any = await draftStatusRes.json();
    expect(draftStatusJson.data.isRoyalTrophy).toBe(false);
    expect(draftStatusJson.data.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");

    const hist2569Res = await app.handle(
      new Request("http://localhost/api/submissions/status/KMUTNB-2569-0004")
    );
    expect(hist2569Res.status).toBe(200);
    const hist2569Json: any = await hist2569Res.json();
    expect(hist2569Json.data.educationLevel).toBe("below_higher");
    expect(hist2569Json.data.isRoyalTrophy).toBe(true);
    expect(hist2569Json.data.trophyShortTh).toBe("ถ้วยพระราชทานฯ");
  });

  test("PATCH /api/submissions/tracking/:trackingCode/artifacts requires owner auth (401/403) and ignores spoofed payload.userId on POST /api/submissions", async () => {
    const otherRegRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: otherEmail,
          password: "Contestant2026!",
          fullName: "ผู้แข่งขัน อีกราย",
          educationLevel: "general_public",
        }),
      })
    );
    const otherRegJson: any = await otherRegRes.json();
    const otherToken = otherRegJson.token;
    const otherUserId = otherRegJson.user.id;

    // Unauthenticated caller attempting to spoof otherUserId is rejected with 401 (F-02)
    const spoofRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: otherUserId,
          titleTh: "Spoofed Project",
          category: "agri_food",
          educationLevel: "general_public",
          teamName: "Spoofer",
        }),
      })
    );
    expect(spoofRes.status).toBe(401);

    // Authenticated different user attempting to overwrite existing submission id returns 403
    const crossOwnerUpdateRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${otherToken}`,
        },
        body: JSON.stringify({
          id: secondSubmissionId,
          titleTh: "Cross Owner Overwrite",
          category: "others",
          educationLevel: "higher_education",
          teamName: "Attacker",
        }),
      })
    );
    expect(crossOwnerUpdateRes.status).toBe(403);

    const otherMyRes = await app.handle(
      new Request("http://localhost/api/submissions/my", {
        headers: { Authorization: `Bearer ${otherToken}` },
      })
    );
    const otherMyJson: any = await otherMyRes.json();
    expect(otherMyJson.data.length).toBe(0);

    const unauthPatch = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          posterUrl: "https://drive.google.com/unauthorized.pdf",
        }),
      })
    );
    expect(unauthPatch.status).toBe(401);

    const otherUserPatch = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${otherToken}`,
        },
        body: JSON.stringify({
          posterUrl: "https://drive.google.com/other-user.pdf",
        }),
      })
    );
    expect(otherUserPatch.status).toBe(403);

    const patchRes = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          posterUrl: "https://drive.google.com/poster-round2.pdf",
          presentationUrl: "https://drive.google.com/slides-round3.pdf",
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchJson: any = await patchRes.json();
    expect(patchJson.success).toBe(true);
    expect(patchJson.data.artifacts.posterUrl).toBe("https://drive.google.com/poster-round2.pdf");
    expect(patchJson.data.artifacts.presentationUrl).toBe("https://drive.google.com/slides-round3.pdf");
    expect(patchJson.data.artifacts.proposalPdfUrl).toBe("https://drive.google.com/proposal.pdf");

    // Sending empty posterUrl does not wipe existing posterUrl
    const partialRes = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          posterUrl: "",
          presentationUrl: "https://drive.google.com/slides-round3-v2.pdf",
        }),
      })
    );
    const partialJson: any = await partialRes.json();
    expect(partialJson.data.artifacts.posterUrl).toBe("https://drive.google.com/poster-round2.pdf");
    expect(partialJson.data.artifacts.presentationUrl).toBe("https://drive.google.com/slides-round3-v2.pdf");

    // When submissionEnd is in the past, full-form POST is rejected (403) while late artifacts PATCH succeeds (200)
    const currentYear = await prisma.competitionYear.findFirst({ where: { isCurrent: true } });
    try {
      if (currentYear) {
        await prisma.competitionYear.update({
          where: { id: currentYear.id },
          data: { submissionEnd: new Date("2020-01-01T00:00:00.000Z") },
        });
      }

      const lateFormEditRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            id: secondSubmissionId,
            titleTh: "แก้ไขหลังปิดรับสมัคร",
            category: "others",
            educationLevel: "higher_education",
            teamName: "เขาชื่ออะไร",
          }),
        })
      );
      expect(lateFormEditRes.status).toBe(403);

      const lateArtifactAfterDeadlineRes = await app.handle(
        new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            posterUrl: "https://drive.google.com/poster-round2-final.pdf",
          }),
        })
      );
      expect(lateArtifactAfterDeadlineRes.status).toBe(200);

      // Post-deadline PATCH attempting to overwrite proposalPdfUrl or videoUrl is rejected (F-15)
      const lateProposalEditRes = await app.handle(
        new Request(`http://localhost/api/submissions/tracking/${secondTrackingCode}/artifacts`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            proposalPdfUrl: "https://drive.google.com/late-proposal-tamper.pdf",
          }),
        })
      );
      expect(lateProposalEditRes.status).toBe(403);
    } finally {
      if (currentYear) {
        await prisma.competitionYear.update({
          where: { id: currentYear.id },
          data: { submissionEnd: currentYear.submissionEnd },
        });
      }
    }
  });

  test("POST /api/submissions and PATCH artifacts validate videoUrl schemes and require advisorName for below_higher final submissions", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: guardEmail,
          password: "Contestant2026!",
          fullName: "ผู้ทดสอบ ความปลอดภัยลิงก์",
          educationLevel: "below_higher",
        }),
      })
    );
    expect(regRes.status).toBe(200);
    const guardToken = ((await regRes.json()) as any).token;

    // 1. Unsafe artifact URL schemes (including http://) and malformed URLs rejected with 400 (F-11)
    for (const badVideoUrl of [
      "javascript:alert(1)",
      "data:text/html,<script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "http://example.com/demo.mp4",
      "not a valid url",
    ]) {
      const badRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guardToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            titleTh: "ทดสอบลิงก์อันตราย",
            category: "agri_food",
            educationLevel: "general_public",
            teamName: "SafeUrlTest",
            abstractTh: "บทคัดย่อ",
            videoUrl: badVideoUrl,
            hasPrototypeConfirmed: true,
            isDraft: false,
          }),
        })
      );
      expect(badRes.status).toBe(400);
      const badJson: any = await badRes.json();
      expect(badJson.success).toBe(false);
    }

    for (const badFieldPayload of [
      { proposalPdfUrl: "javascript:alert(1)" },
      { posterUrl: "data:text/html,<script>" },
      { coverImage: "http://insecure.example.com/img.png" },
      { presentationUrl: "//evil.example.com/slides.pdf" },
    ]) {
      const badDocRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guardToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            titleTh: "ทดสอบลิงก์เอกสารอันตราย",
            category: "agri_food",
            educationLevel: "general_public",
            teamName: "SafeDocUrlTest",
            abstractTh: "บทคัดย่อ",
            hasPrototypeConfirmed: true,
            isDraft: false,
            ...badFieldPayload,
          }),
        })
      );
      expect(badDocRes.status).toBe(400);
    }

    // 2. below_higher final submission without advisorName returns 400 mentioning อาจารย์ที่ปรึกษา
    const missingAdvisorRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guardToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ผลงานระดับมัธยมไม่มีที่ปรึกษา",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "SchoolNoAdvisor",
          advisorName: "   ",
          abstractTh: "บทคัดย่อ",
          videoUrl: "https://youtu.be/dQw4w9WgXcQ",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(missingAdvisorRes.status).toBe(400);
    const missingAdvisorJson: any = await missingAdvisorRes.json();
    expect(missingAdvisorJson.success).toBe(false);
    expect(missingAdvisorJson.message).toContain("อาจารย์ที่ปรึกษา");

    // 3. below_higher draft without advisorName succeeds (200)
    const draftNoAdvisorRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guardToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ฉบับร่างมัธยมไม่มีที่ปรึกษา",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "SchoolDraft",
          advisorName: "",
          abstractTh: "บทคัดย่อ",
          videoUrl: "",
          hasPrototypeConfirmed: false,
          isDraft: true,
        }),
      })
    );
    expect(draftNoAdvisorRes.status).toBe(200);
    const draftNoAdvisorJson: any = await draftNoAdvisorRes.json();
    if (draftNoAdvisorJson.data?.id) {
      cleanupSubmissionIds.push(draftNoAdvisorJson.data.id);
    }

    // 4. Valid advisorName and safe videoUrl variants (/api/uploads/..., /uploads/..., https://...) succeed on draft then finalize
    const createdGuardRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guardToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ผลงานระดับมัธยมพร้อมอาจารย์ที่ปรึกษา",
          category: "agri_food",
          educationLevel: "below_higher",
          teamName: "SchoolValid",
          advisorName: "ครูตัวอย่าง ที่ปรึกษา",
          abstractTh: "บทคัดย่อ",
          videoUrl: "/api/uploads/files/2570/video/demo.mp4",
          hasPrototypeConfirmed: true,
          isDraft: true,
        }),
      })
    );
    expect(createdGuardRes.status).toBe(200);
    const createdGuardJson: any = await createdGuardRes.json();
    const guardId = createdGuardJson.data?.id;
    const guardCode = createdGuardJson.data?.trackingCode;
    if (guardId) cleanupSubmissionIds.push(guardId);

    for (const allowedVideoUrl of [
      "/uploads/demo.mp4",
      "https://youtu.be/dQw4w9WgXcQ",
    ]) {
      const okUpdateRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guardToken}`,
          },
          body: JSON.stringify({
            id: guardId,
            year: 2570,
            titleTh: "ผลงานระดับมัธยมพร้อมอาจารย์ที่ปรึกษา",
            category: "agri_food",
            educationLevel: "below_higher",
            teamName: "SchoolValid",
            advisorName: "ครูตัวอย่าง ที่ปรึกษา",
            abstractTh: "บทคัดย่อ",
            videoUrl: allowedVideoUrl,
            hasPrototypeConfirmed: true,
            isDraft: allowedVideoUrl === "/uploads/demo.mp4",
          }),
        })
      );
      expect(okUpdateRes.status).toBe(200);
    }

    // 5. PATCH /api/submissions/tracking/:trackingCode/artifacts rejects unsafe videoUrl and accepts safe drive URL
    const badPatchRes = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${guardCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guardToken}`,
        },
        body: JSON.stringify({ videoUrl: "javascript:alert(1)" }),
      })
    );
    expect(badPatchRes.status).toBe(400);
    const badPatchJson: any = await badPatchRes.json();
    expect(badPatchJson.success).toBe(false);

    const goodPatchRes = await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${guardCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guardToken}`,
        },
        body: JSON.stringify({ videoUrl: "https://drive.google.com/file/d/abc123/view" }),
      })
    );
    expect(goodPatchRes.status).toBe(200);
    const goodPatchJson: any = await goodPatchRes.json();
    expect(goodPatchJson.data.artifacts.videoUrl).toBe(
      "https://drive.google.com/file/d/abc123/view"
    );
  });

  test("2570 submission form sync: persists screening, memberStatus, advisor PDPA masking, 2-member warning, and clears stale conditional details on update", async () => {
    const regRes = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: syncEmail,
          password: "Contestant2026!",
          fullName: "ผู้สมัคร ซิงค์ 2570",
          educationLevel: "below_higher",
        }),
      })
    );
    expect(regRes.status).toBe(200);
    const syncRegJson: any = await regRes.json();
    const syncToken = syncRegJson.token;

    const adminReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminCatEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Category Tester",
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

    const judgeReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: judgeCatEmail,
          password: "JudgePassword2027!",
          fullName: "Judge Category Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const judgeRegJson: any = await judgeReg.json();
    await prisma.user.update({
      where: { id: judgeRegJson.user.id },
      data: { role: Role.JUDGE },
    });
    const judgeToken = judgeRegJson.token;
    const judgeUserId = judgeRegJson.user.id;

    // 1. Draft save leaves declarationsConfirmedAt null
    const draftRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${syncToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ร่างผลงาน 2570",
          category: "engineering_ai",
          educationLevel: "below_higher",
          teamName: "SyncTeam2570",
          developmentStatus: "EXTENDED",
          developmentNote: "",
          hasPrototypeConfirmed: false,
          ipOriginalityConfirmed: false,
          publicationConsentConfirmed: false,
          isDraft: true,
        }),
      })
    );
    expect(draftRes.status).toBe(200);
    const draftJson: any = await draftRes.json();
    const subId = draftJson.data.id;
    const subTrackingCode = draftJson.data.trackingCode;
    cleanupSubmissionIds.push(subId);
    expect(draftJson.data.declarationsConfirmedAt).toBeNull();

    // 2. Final update with full 2570 payload (2 members => teamSizeWarning: true)
    const submitRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${syncToken}`,
        },
        body: JSON.stringify({
          id: subId,
          year: 2570,
          titleTh: "ผลงาน 2570 ฉบับสมบูรณ์",
          category: "engineering_ai",
          educationLevel: "below_higher",
          teamName: "SyncTeam2570",
          affiliation: "โรงเรียนสาธิต มจพ.",
          advisorName: "อ.ที่ปรึกษา ตัวอย่าง",
          advisorAffiliation: "สาขาอิเล็กทรอนิกส์",
          advisorPhone: "089-111-2222",
          advisorEmail: "advisor-2570@kmutnb.ac.th",
          abstractTh: "สรุปผลงาน 3-5 บรรทัด",
          developmentStatus: "EXTENDED",
          developmentNote: "ต่อยอดจากโครงงานเดิมปี 2569",
          priorAwardStatus: "AWARDED",
          priorAwardDetail: "รางวัลชมเชย ระดับภาค 2569",
          prototypeStage: "FIELD_TESTED",
          targetUsers: ["GOVERNMENT", "EDUCATION_OTHER", "GOVERNMENT"],
          targetUsersOther: "โรงเรียนอาชีวะ",
          ipStatus: "PENDING",
          ipType: "PETTY_PATENT",
          ipApplicationNo: "2503009999",
          ipFilingDate: "01/11/2569",
          members: [
            { fullName: "นาย ก หนึ่ง", role: "หัวหน้าทีม", memberStatus: "STUDENT" },
            { fullName: "น.ส. ข สอง", role: "สมาชิก", memberStatus: "นักเรียน/นักศึกษา" },
          ],
          primaryCoordinator: {
            name: "นาย ก หนึ่ง",
            phone: "081-999-8888",
            email: "lead2570@kmutnb.ac.th",
          },
          hasPrototypeConfirmed: true,
          ipOriginalityConfirmed: true,
          publicationConsentConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(submitRes.status).toBe(200);
    const submitJson: any = await submitRes.json();
    expect(submitJson.data.teamSizeWarning).toBe(true);
    expect(submitJson.data.memberDetails[0].memberStatus).toBe("STUDENT");
    expect(submitJson.data.memberDetails[1].memberStatus).toBe("STUDENT");
    expect(submitJson.data.advisor.name).toBe("อ.ที่ปรึกษา ตัวอย่าง");
    expect(submitJson.data.advisor.affiliation).toBe("สาขาอิเล็กทรอนิกส์");
    expect(submitJson.data.advisor.phone).toBe("089-111-2222");
    expect(submitJson.data.advisor.email).toBe("advisor-2570@kmutnb.ac.th");
    expect(submitJson.data.screening.targetUsers).toEqual(["GOVERNMENT", "EDUCATION_OTHER"]);
    expect(submitJson.data.screening.targetUsersOther).toBe("โรงเรียนอาชีวะ");
    expect(submitJson.data.declarations.hasPrototypeConfirmed).toBe(true);
    expect(submitJson.data.declarations.ipOriginalityConfirmed).toBe(true);
    expect(submitJson.data.declarations.publicationConsentConfirmed).toBe(true);
    expect(submitJson.data.declarationsConfirmedAt).toBeTruthy();

    // 3. Public lookup redacts advisor & PII while owner/ADMIN/assigned-JUDGE see full values (F-03, F-08, F-12)
    const pubStatusRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${subTrackingCode}`)
    );
    expect(pubStatusRes.status).toBe(200);
    const pubStatusJson: any = await pubStatusRes.json();
    expect(pubStatusJson.data.advisorPhone).toBe("");
    expect(pubStatusJson.data.advisorEmail).toBe("");
    expect(pubStatusJson.data.advisor.phone).toBe("");
    expect(pubStatusJson.data.advisor.email).toBe("");

    // Unassigned JUDGE also gets redacted public view & 403 on PATCH /:id/status (F-03, F-08)
    const unassignedJudgeStatusRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${subTrackingCode}`, {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    expect(unassignedJudgeStatusRes.status).toBe(200);
    const unassignedJudgeStatusJson: any = await unassignedJudgeStatusRes.json();
    expect(unassignedJudgeStatusJson.data.advisor.phone).toBe("");

    const unassignedJudgePatchRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({ status: "UNDER_REVIEW" }),
      })
    );
    expect(unassignedJudgePatchRes.status).toBe(403);

    // Assigned JUDGE sees full dossier, can set UNDER_REVIEW, but cannot set AWARDED/FINALIST/awardTier (F-08)
    const year2570Row = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    const engCatRow = await prisma.category.findUnique({ where: { code: "engineering_ai" } });
    if (year2570Row && engCatRow) {
      await prisma.judgeCategoryAssignment.create({
        data: {
          competitionYearId: year2570Row.id,
          judgeId: judgeUserId,
          categoryId: engCatRow.id,
        },
      });
      const assignedJudgeStatusRes = await app.handle(
        new Request(`http://localhost/api/submissions/status/${subTrackingCode}`, {
          headers: { Authorization: `Bearer ${judgeToken}` },
        })
      );
      const assignedJudgeStatusJson: any = await assignedJudgeStatusRes.json();
      expect(assignedJudgeStatusJson.data.advisor.phone).toBe("089-111-2222");

      const judgeFinalistRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judgeToken}`,
          },
          body: JSON.stringify({ status: "AWARDED", awardTier: "GRAND_WINNER" }),
        })
      );
      expect(judgeFinalistRes.status).toBe(403);

      const judgeReviewRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judgeToken}`,
          },
          body: JSON.stringify({ status: "UNDER_REVIEW" }),
        })
      );
      expect(judgeReviewRes.status).toBe(200);
    }

    const pubByIdRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}`)
    );
    expect(pubByIdRes.status).toBe(200);
    const pubByIdJson: any = await pubByIdRes.json();
    expect(pubByIdJson.data.advisor.phone).toBe("");
    expect(pubByIdJson.data.advisor.email).toBe("");

    const adminStatusRes = await app.handle(
      new Request(`http://localhost/api/submissions/status/${subTrackingCode}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    const adminStatusJson: any = await adminStatusRes.json();
    expect(adminStatusJson.data.advisor.phone).toBe("089-111-2222");
    expect(adminStatusJson.data.advisor.email).toBe("advisor-2570@kmutnb.ac.th");

    // 4. Review Focus #1: Switching EXTENDED -> NEW, AWARDED -> NONE, PENDING -> NONE, and unchecking EDUCATION_OTHER clears stale DB fields on draft update
    const clearSeedRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${syncToken}`,
        },
        body: JSON.stringify({
          year: 2570,
          titleTh: "ร่างสำหรับทดสอบล้างค่าเงื่อนไข",
          category: "engineering_ai",
          educationLevel: "below_higher",
          teamName: "ClearDraftTeam",
          developmentStatus: "EXTENDED",
          developmentNote: "ข้อความเก่าที่ต้องถูกล้าง",
          priorAwardStatus: "AWARDED",
          priorAwardDetail: "รางวัลเก่าที่ต้องถูกล้าง",
          targetUsers: ["EDUCATION_OTHER"],
          targetUsersOther: "ข้อความอื่นที่ต้องถูกล้าง",
          ipStatus: "PENDING",
          ipType: "PATENT",
          ipApplicationNo: "999999",
          ipFilingDate: "01/01/2570",
          isDraft: true,
        }),
      })
    );
    expect(clearSeedRes.status).toBe(200);
    const clearDraftId = ((await clearSeedRes.json()) as any).data.id;
    cleanupSubmissionIds.push(clearDraftId);

    const clearUpdateRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${syncToken}`,
        },
        body: JSON.stringify({
          id: clearDraftId,
          year: 2570,
          titleTh: "ผลงาน 2570 ฉบับสมบูรณ์ (ล้างค่าเงื่อนไข)",
          category: "engineering_ai",
          educationLevel: "below_higher",
          teamName: "ClearDraftTeam",
          advisorName: "อ.ที่ปรึกษา ตัวอย่าง",
          advisorAffiliation: "สาขาอิเล็กทรอนิกส์",
          advisorPhone: "089-111-2222",
          advisorEmail: "advisor-2570@kmutnb.ac.th",
          abstractTh: "สรุปผลงาน",
          developmentStatus: "NEW",
          developmentNote: "ข้อความเก่าที่ต้องถูกล้าง",
          priorAwardStatus: "NONE",
          priorAwardDetail: "รางวัลเก่าที่ต้องถูกล้าง",
          prototypeStage: "READY_COMMERCIAL",
          targetUsers: ["PRIVATE_INDUSTRY"],
          targetUsersOther: "ข้อความอื่นที่ต้องถูกล้าง",
          ipStatus: "NONE",
          ipType: "PATENT",
          ipApplicationNo: "999999",
          ipFilingDate: "01/01/2570",
          members: [
            { fullName: "นาย ก หนึ่ง", role: "หัวหน้าทีม", memberStatus: "STUDENT" },
            { fullName: "น.ส. ข สอง", role: "สมาชิก", memberStatus: "STUDENT" },
            { fullName: "นาย ค สาม", role: "สมาชิก", memberStatus: "STUDENT" },
          ],
          hasPrototypeConfirmed: true,
          ipOriginalityConfirmed: true,
          publicationConsentConfirmed: true,
          isDraft: false,
        }),
      })
    );
    expect(clearUpdateRes.status).toBe(200);
    const clearUpdateJson: any = await clearUpdateRes.json();
    expect(clearUpdateJson.data.teamSizeWarning).toBe(false);
    expect(clearUpdateJson.data.screening).toEqual({
      developmentStatus: "NEW",
      developmentNote: "",
      priorAwardStatus: "NONE",
      priorAwardDetail: "",
      prototypeStage: "READY_COMMERCIAL",
      targetUsers: ["PRIVATE_INDUSTRY"],
      targetUsersOther: "",
      ipStatus: "NONE",
      ipType: "",
      ipApplicationNo: "",
      ipFilingDate: "",
    });

    // 5. Validation rejections (400)
    const baseValid = {
      year: 2570,
      titleTh: "ทดสอบ Validation",
      category: "agri_food",
      educationLevel: "below_higher",
      teamName: "ValTeam",
      advisorName: "อ.ทดสอบ",
      advisorAffiliation: "สาขาวิชา",
      advisorPhone: "081-111-1111",
      advisorEmail: "val@kmutnb.ac.th",
      abstractTh: "บทคัดย่อ",
      developmentStatus: "NEW",
      priorAwardStatus: "NONE",
      prototypeStage: "LAB_SIMULATED",
      targetUsers: ["GOVERNMENT"],
      ipStatus: "NONE",
      hasPrototypeConfirmed: true,
      ipOriginalityConfirmed: true,
      publicationConsentConfirmed: true,
      isDraft: false,
    };

    const rejectCases = [
      {
        ...baseValid,
        members: ["คนที่ 1", "คนที่ 2", "คนที่ 3", "คนที่ 4", "คนที่ 5", "คนที่ 6"],
      },
      { ...baseValid, developmentStatus: "EXTENDED", developmentNote: "" },
      { ...baseValid, priorAwardStatus: "AWARDED", priorAwardDetail: "" },
      { ...baseValid, ipStatus: "PENDING", ipType: "" },
      { ...baseValid, members: [{ fullName: "คนที่ 1", memberStatus: "ALIEN" }] },
      { ...baseValid, advisorAffiliation: "" }, // 4-field advisor rule when contact key is present
      { ...baseValid, advisorPhone: "  " },
      { ...baseValid, ipOriginalityConfirmed: false },
      { ...baseValid, publicationConsentConfirmed: false },
    ];

    for (const badBody of rejectCases) {
      const badRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${syncToken}`,
          },
          body: JSON.stringify(badBody),
        })
      );
      expect(badRes.status).toBe(400);
    }

    // 6. PATCH /api/submissions/:id/category (Review Focus #5)
    // 401 unauthenticated
    const unauthCatRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/category`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "agri_food" }),
      })
    );
    expect(unauthCatRes.status).toBe(401);

    // 403 contestant & judge
    for (const token of [syncToken, judgeToken]) {
      const forbiddenRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/category`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ category: "agri_food" }),
        })
      );
      expect(forbiddenRes.status).toBe(403);
    }

    // 404 missing submission
    const missingSubRes = await app.handle(
      new Request("http://localhost/api/submissions/non-existent-sub-id/category", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ category: "agri_food" }),
      })
    );
    expect(missingSubRes.status).toBe(404);

    // 400 inactive or non-existent category
    for (const badCat of ["medical_device", "unknown_category_xyz"]) {
      const badCatRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/category`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ category: badCat }),
        })
      );
      expect(badCatRes.status).toBe(400);
    }

    // Create a SubmissionEvaluation row to test same-category no-op preservation & 409 -> 200 atomic clear
    await prisma.submissionEvaluation.create({
      data: {
        submissionId: subId,
        judgeId: judgeUserId,
        round: EvaluationRound.ROUND_1,
        scores: { C1: 80 },
        weightedTotal: 80,
        comment: "คะแนนรอบ 1 เดิม",
      },
    });

    // 200 same-category no-op preserves existing evaluation
    const sameCatRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/category`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ category: "engineering_ai" }),
      })
    );
    expect(sameCatRes.status).toBe(200);
    const sameCatJson: any = await sameCatRes.json();
    expect(sameCatJson.unchanged).toBe(true);
    expect(sameCatJson.clearedEvaluationsCount).toBe(0);
    expect(
      await prisma.submissionEvaluation.count({ where: { submissionId: subId } })
    ).toBe(1);

    // 409 Conflict when evaluations exist and forceClearEvaluations is omitted
    const conflictRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/category`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ category: "agri_food" }),
      })
    );
    expect(conflictRes.status).toBe(409);
    const conflictJson: any = await conflictRes.json();
    expect(conflictJson.success).toBe(false);
    expect(conflictJson.requiresConfirmation).toBe(true);
    expect(conflictJson.evaluationsCount).toBe(1);
    expect(
      await prisma.submissionEvaluation.count({ where: { submissionId: subId } })
    ).toBe(1);

    // 200 with forceClearEvaluations: true atomically clears evaluations and updates categoryId & competitionYearCategoryId
    const forceRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/category`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ category: "agri_food", forceClearEvaluations: true }),
      })
    );
    expect(forceRes.status).toBe(200);
    const forceJson: any = await forceRes.json();
    expect(forceJson.success).toBe(true);
    expect(forceJson.clearedEvaluationsCount).toBe(1);
    expect(forceJson.data.category).toBe("agri_food");

    expect(
      await prisma.submissionEvaluation.count({ where: { submissionId: subId } })
    ).toBe(0);
    const updatedDbSub = await prisma.submission.findUnique({
      where: { id: subId },
      include: { category: true, competitionYearCategory: true },
    });
    expect(updatedDbSub?.category.code).toBe("agri_food");
    expect(updatedDbSub?.competitionYearCategory?.categoryId).toBe(updatedDbSub?.categoryId);

    // Admin returning submission to DRAFT queues a notification email with feedback
    clearTestEmailOutbox();
    const returnDraftRes = await app.handle(
      new Request(`http://localhost/api/submissions/${subId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: "DRAFT",
          feedback: "กรุณาอัปโหลดไฟล์ PDF แบบฟอร์มเวอร์ชันล่าสุด",
        }),
      })
    );
    expect(returnDraftRes.status).toBe(200);
    const returnMail = testEmailOutbox.find((m) => m.kind === "submission_returned_draft");
    expect(returnMail).toBeDefined();
    expect(returnMail?.text).toContain("กรุณาอัปโหลดไฟล์ PDF แบบฟอร์มเวอร์ชันล่าสุด");
  });
});
