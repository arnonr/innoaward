import { afterAll, describe, expect, test } from "bun:test";
import { app } from "../src/index";
import { prisma } from "../src/lib/prisma";
import { CompetitionStatus, Role, RoundStatus } from "@prisma/client";
import { getDefaultCriteriaTree2570 } from "../src/modules/config/criteria-2570-defaults";
import { getActiveLeavesForRound } from "../src/modules/judging/criteria-tree-utils";
import { clearTestEmailOutbox, testEmailOutbox } from "../src/lib/mailer";

function buildEngScores(round: "ROUND_1" | "ROUND_2", val: number): Record<string, number> {
  const tree = getDefaultCriteriaTree2570("engineering_ai")!;
  const leaves = getActiveLeavesForRound(tree, round);
  return Object.fromEntries(leaves.map((l) => [l.code, val]));
}

describe("Judging, Weighted Rubric Evaluation & Result Publishing (/api/judging)", () => {
  const ts = Date.now();
  const adminEmail = `admin-judge-${ts}@kmutnb.ac.th`;
  const judgeEmail = `judge-eng-${ts}@kmutnb.ac.th`;
  const tempJudgeEmail = `judge-temp-${ts}@kmutnb.ac.th`;
  const deleteJudgeEmail = `judge-del-${ts}@kmutnb.ac.th`;
  const contestantEmail = `contestant-judge-${ts}@kmutnb.ac.th`;

  let adminToken = "";
  let judgeToken = "";
  let judgeId = "";
  let tempJudgeToken = "";
  let tempJudgeId = "";
  let contestantToken = "";
  let engSubId = "";
  let engTrackingCode = "";
  let agriSubId = "";
  let agriTrackingCode = "";

  afterAll(async () => {
    await prisma.submission.deleteMany({
      where: { id: { in: [engSubId, agriSubId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [adminEmail, judgeEmail, tempJudgeEmail, deleteJudgeEmail, contestantEmail],
        },
      },
    });
  });

  test("Setup ADMIN and CONTESTANT and create 2 submissions in active 2570 categories and tiers", async () => {
    const adminReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          password: "AdminPassword2027!",
          fullName: "Admin Judging Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const adminJson: any = await adminReg.json();
    await prisma.user.update({
      where: { id: adminJson.user.id },
      data: { role: Role.ADMIN },
    });
    adminToken = adminJson.token;

    const contReg = await app.handle(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contestantEmail,
          password: "ContestantPassword2027!",
          fullName: "Contestant Judging Tester",
          educationLevel: "general_public",
        }),
      })
    );
    const contJson: any = await contReg.json();
    contestantToken = contJson.token;

    // Submission 1: engineering_ai + general_public (Royal Trophy tier)
    const sub1Res = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "ระบบหุ่นยนต์ปัญญาประดิษฐ์ตรวจสอบโครงสร้างอุตสาหกรรม",
          titleEn: "Autonomous Industrial Structure Inspection Robot",
          category: "engineering_ai",
          educationLevel: "general_public",
          teamName: "RoboInspect AI",
          abstractTh: "หุ่นยนต์อัตโนมัติพร้อมต้นแบบใช้งานจริงในโรงงาน",
          proposalPdfUrl: "https://drive.google.com/robo-proposal.pdf",
          videoUrl: "https://youtube.com/watch?v=robo123",
          coverImage: "/winner-robo.jpg",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    const sub1Json: any = await sub1Res.json();
    expect(sub1Res.status).toBe(200);
    engSubId = sub1Json.data.id;
    engTrackingCode = sub1Json.data.trackingCode;

    // Submission 2: agri_food + higher_education (KMUTNB Trophy tier)
    const sub2Res = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "เครื่องคัดแยกคุณภาพผลไม้ด้วยสเปกตรัม",
          titleEn: "Spectral Fruit Sorter",
          category: "agri_food",
          educationLevel: "higher_education",
          teamName: "AgriSort",
          abstractTh: "เครื่องตรวจความหวานของผลไม้แบบไม่ทำลายพร้อมชิ้นงานต้นแบบ",
          proposalPdfUrl: "https://drive.google.com/agri-proposal.pdf",
          videoUrl: "https://youtube.com/watch?v=agri123",
          coverImage: "/winner-agri.jpg",
          hasPrototypeConfirmed: true,
          isDraft: false,
        }),
      })
    );
    const sub2Json: any = await sub2Res.json();
    expect(sub2Res.status).toBe(200);
    agriSubId = sub2Json.data.id;
    agriTrackingCode = sub2Json.data.trackingCode;

    // Admin passes Stage 0 screening (UNDER_REVIEW) for both
    await app.handle(
      new Request(`http://localhost/api/submissions/${engSubId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: "UNDER_REVIEW" }),
      })
    );
    await app.handle(
      new Request(`http://localhost/api/submissions/${agriSubId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: "UNDER_REVIEW" }),
      })
    );
  });

  test("POST /api/judging/judges creates a judge defaulting to general_public assigned to engineering_ai for year 2570", async () => {
    const createJudgeRes = await app.handle(
      new Request("http://localhost/api/judging/judges", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          email: judgeEmail,
          password: "JudgePassword2027!",
          fullName: "รศ.ดร. กรรมการ วิศวกรรมและ AI",
          institution: "คณะวิศวกรรมศาสตร์ มจพ.",
          categories: ["engineering_ai"],
          year: 2570,
        }),
      })
    );
    expect(createJudgeRes.status).toBe(200);
    const createJudgeJson: any = await createJudgeRes.json();
    expect(createJudgeJson.success).toBe(true);
    expect(createJudgeJson.data.assignedCategories).toEqual(["engineering_ai"]);
    judgeId = createJudgeJson.data.id;

    const judgeUserDb = await prisma.user.findUnique({
      where: { id: judgeId },
      include: { educationLevel: true },
    });
    expect(judgeUserDb?.educationLevel.code).toBe("general_public");

    const listRes = await app.handle(
      new Request("http://localhost/api/judging/judges?year=2570", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson: any = await listRes.json();
    const found = listJson.data.find((j: any) => j.email === judgeEmail);
    expect(found).toBeDefined();
    expect(found.assignedCategories).toEqual(["engineering_ai"]);

    // Login as the newly created judge
    const loginRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: judgeEmail,
          password: "JudgePassword2027!",
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginJson: any = await loginRes.json();
    judgeToken = loginJson.token;

    // A ROUND_1-only judge cannot score a later round of the same category
    const crossRoundRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${judgeToken}` },
        body: JSON.stringify({ round: "ROUND_2", scores: buildEngScores("ROUND_2", 5) }),
      })
    );
    expect(crossRoundRes.status).toBe(403);

    // The same judge may hold the same category in several rounds, added explicitly
    for (const round of ["ROUND_2", "ROUND_3"]) {
      const assignRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${judgeId}/categories`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ categories: ["engineering_ai"], round, year: 2570 }),
        })
      );
      expect(assignRes.status).toBe(200);
    }
    expect(
      await prisma.judgeCategoryAssignment.count({ where: { judgeId } })
    ).toBe(3);

    const queueRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570&round=ROUND_1", {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    const queueJson: any = await queueRes.json();
    expect(queueJson.assignedCategoriesByRound).toEqual({
      ROUND_1: ["engineering_ai"],
      ROUND_2: ["engineering_ai"],
      ROUND_3: ["engineering_ai"],
    });

    // F-04: Omitting password on new judge generates a 16-char CSPRNG temporaryPassword
    const tempJudgeRes = await app.handle(
      new Request("http://localhost/api/judging/judges", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          email: tempJudgeEmail,
          fullName: "Temp Pass Judge",
          categories: ["engineering_ai"],
          year: 2570,
        }),
      })
    );
    expect(tempJudgeRes.status).toBe(200);
    const tempJudgeJson: any = await tempJudgeRes.json();
    expect(typeof tempJudgeJson.data.temporaryPassword).toBe("string");
    expect(tempJudgeJson.data.temporaryPassword.length).toBe(16);
    tempJudgeId = tempJudgeJson.data.id;

    // Login as tempJudge (judge2) for Blind Scoring verification
    const tempLoginRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: tempJudgeEmail,
          password: tempJudgeJson.data.temporaryPassword,
        }),
      })
    );
    expect(tempLoginRes.status).toBe(200);
    const tempLoginJson: any = await tempLoginRes.json();
    tempJudgeToken = tempLoginJson.token;

    // F-04: Overwriting an existing ADMIN user via POST /judging/judges returns 409 Conflict
    const adminOverwriteRes = await app.handle(
      new Request("http://localhost/api/judging/judges", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          email: adminEmail,
          fullName: "Attempt Demote Admin",
          categories: ["engineering_ai"],
          year: 2570,
        }),
      })
    );
    expect(adminOverwriteRes.status).toBe(409);
  });

  test("GET /api/judging/submissions exposes trophy metadata, filters by judge's assigned categories, and evaluates weighted rubric", async () => {
    const judgeListRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570", {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    expect(judgeListRes.status).toBe(200);
    const judgeListJson: any = await judgeListRes.json();
    const judgeEngSub = judgeListJson.data.find((s: any) => s.id === engSubId);
    expect(judgeEngSub).toBeDefined();
    expect(judgeEngSub.isRoyalTrophy).toBe(true);
    expect(judgeEngSub.trophyShortTh).toBe("ถ้วยรางวัลเกียรติยศ");
    expect(judgeListJson.data.some((s: any) => s.id === agriSubId)).toBe(false);

    // Admin sees both tiers with distinct trophy metadata
    const adminListRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(adminListRes.status).toBe(200);
    const adminListJson: any = await adminListRes.json();
    const adminAgriSub = adminListJson.data.find((s: any) => s.id === agriSubId);
    expect(adminAgriSub).toBeDefined();
    expect(adminAgriSub.isRoyalTrophy).toBe(false);
    expect(adminAgriSub.trophyShortTh).toBe("ถ้วยรางวัล มจพ.");

    // Attempting to evaluate unassigned category (agri_food) returns 403
    const forbiddenEvalRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${agriSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: buildEngScores("ROUND_1", 4),
          comment: "พยายามประเมินข้ามหมวด",
        }),
      })
    );
    expect(forbiddenEvalRes.status).toBe(403);

    // F-13: Legacy rubric keys CANNOT bypass 2570 CategoryCriteriaTree (rejected with 400)
    const legacyBypassRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: {
            creativity: 5,
            prototype: 4,
            impact: 4,
            sustainability: 4,
            presentation: 5,
          },
          comment: "พยายามข้ามเกณฑ์ปี 2570",
        }),
      })
    );
    expect(legacyBypassRes.status).toBe(400);

    // Evaluating assigned category (engineering_ai) in ROUND_1 with 2570 criteriaTree (all 4s => 80)
    const r1EvalRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: buildEngScores("ROUND_1", 4),
          comment: "ผลงานโดดเด่น ผ่านเกณฑ์รอบที่ 1",
        }),
      })
    );
    expect(r1EvalRes.status).toBe(200);
    const r1EvalJson: any = await r1EvalRes.json();
    expect(r1EvalJson.data.weightedTotal).toBe(80);

    // Option A: ADMIN CANNOT submit evaluations (returns 403)
    const adminEvalForbiddenRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: buildEngScores("ROUND_1", 5),
          comment: "Admin attempt evaluate",
        }),
      })
    );
    expect(adminEvalForbiddenRes.status).toBe(403);

    // Option A: JUDGE CANNOT access leaderboard (returns 403)
    const judgeLeaderboardForbiddenRes = await app.handle(
      new Request("http://localhost/api/judging/leaderboard?year=2570&round=ROUND_1", {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    expect(judgeLeaderboardForbiddenRes.status).toBe(403);

    // Second real judge (tempJudge) adds a peer evaluation on engSubId in ROUND_1 (all 5s => 100) to test Blind Scoring
    const peerR1EvalRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tempJudgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: buildEngScores("ROUND_1", 5),
          comment: "Peer confidential comment",
        }),
      })
    );
    expect(peerR1EvalRes.status).toBe(200);
    const peerR1EvalJson: any = await peerR1EvalRes.json();
    const peerEvalId = peerR1EvalJson.data.id as string;

    // Contestant attaches POSTER for Round 2
    await app.handle(
      new Request(`http://localhost/api/submissions/tracking/${engTrackingCode}/artifacts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          posterUrl: "https://drive.google.com/robo-poster.pdf",
        }),
      })
    );

    // Option 1: Cannot score ROUND_2 when round1Status === PENDING or FAILED
    const pendingR1Res = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_2",
          scores: buildEngScores("ROUND_2", 5),
        }),
      })
    );
    expect(pendingR1Res.status).toBe(400);

    await prisma.submission.update({
      where: { id: engSubId },
      data: { round1Status: RoundStatus.FAILED },
    });
    const failedR1Res = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_2",
          scores: buildEngScores("ROUND_2", 5),
        }),
      })
    );
    expect(failedR1Res.status).toBe(400);

    // ROUND_2 leaderboard excludes submission that has not passed ROUND_1
    const lbR2ExcludedRes = await app.handle(
      new Request("http://localhost/api/judging/leaderboard?year=2570&round=ROUND_2", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(lbR2ExcludedRes.status).toBe(200);
    const lbR2ExcludedJson: any = await lbR2ExcludedRes.json();
    expect(lbR2ExcludedJson.entries.some((e: any) => e.submissionId === engSubId)).toBe(false);

    // Pass ROUND_1 so ROUND_2 evaluation is allowed
    await prisma.submission.update({
      where: { id: engSubId },
      data: { round1Status: RoundStatus.PASSED, status: "PASSED_FIRST_ROUND" },
    });

    // Evaluate ROUND_2 independently without overwriting ROUND_1 (all 5s => 100)
    const r2EvalRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_2",
          scores: buildEngScores("ROUND_2", 5),
          comment: "โปสเตอร์และการนำเสนอออนไลน์ยอดเยี่ยม",
        }),
      })
    );
    expect(r2EvalRes.status).toBe(200);
    const r2EvalJson: any = await r2EvalRes.json();
    expect(r2EvalJson.data.weightedTotal).toBe(100);

    // Option 1: Cannot score ROUND_3 when round2Status === PENDING
    const engR3Scores = Object.fromEntries(
      getActiveLeavesForRound(getDefaultCriteriaTree2570("engineering_ai")!, "ROUND_3").map((l) => [
        l.code,
        4,
      ])
    );
    const pendingR2ForR3Res = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judgeToken}`,
        },
        body: JSON.stringify({
          round: "ROUND_3",
          scores: engR3Scores,
        }),
      })
    );
    expect(pendingR2ForR3Res.status).toBe(400);

    // ROUND_3 leaderboard excludes submission that has not passed ROUND_2
    const lbR3ExcludedRes = await app.handle(
      new Request("http://localhost/api/judging/leaderboard?year=2570&round=ROUND_3", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(lbR3ExcludedRes.status).toBe(200);
    const lbR3ExcludedJson: any = await lbR3ExcludedRes.json();
    expect(lbR3ExcludedJson.entries.some((e: any) => e.submissionId === engSubId)).toBe(false);

    // Blind Scoring: judge1 sees ONLY their own evaluation and NO peer aggregate metrics
    const afterEvalRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570", {
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    const afterEvalJson: any = await afterEvalRes.json();
    const targetSub = afterEvalJson.data.find((s: any) => s.id === engSubId);
    expect(targetSub.hasPoster).toBe(true);
    expect(targetSub.roundSummaries.ROUND_1.avgScore).toBe(80);
    expect(targetSub.roundSummaries.ROUND_1.sd).toBeNull();
    expect(targetSub.roundSummaries.ROUND_1.trimmedMean).toBeNull();
    expect(targetSub.roundSummaries.ROUND_1.minScore).toBeNull();
    expect(targetSub.roundSummaries.ROUND_1.maxScore).toBeNull();
    expect(targetSub.roundSummaries.ROUND_1.count).toBe(1);
    expect(targetSub.roundSummaries.ROUND_1.evaluations.length).toBe(1);
    expect(targetSub.roundSummaries.ROUND_1.evaluations[0].judgeId).toBe(judgeId);
    expect(JSON.stringify(targetSub.roundSummaries.ROUND_1.evaluations)).not.toContain(
      "Peer confidential comment"
    );
    expect(targetSub.roundSummaries.ROUND_2.avgScore).toBe(100);
    expect(targetSub.roundSummaries.ROUND_2.sd).toBeNull();

    // Admin sees full metrics, both judge evaluations, and judgeEmail
    const adminAfterEvalRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    const adminAfterEvalJson: any = await adminAfterEvalRes.json();
    const adminTargetSub = adminAfterEvalJson.data.find((s: any) => s.id === engSubId);
    expect(adminTargetSub.roundSummaries.ROUND_1.avgScore).toBe(90);
    expect(adminTargetSub.roundSummaries.ROUND_1.count).toBe(2);
    expect(adminTargetSub.roundSummaries.ROUND_1.evaluations.length).toBe(2);
    expect(
      adminTargetSub.roundSummaries.ROUND_1.evaluations.some(
        (ev: any) => ev.judgeEmail === tempJudgeEmail
      )
    ).toBe(true);

    // GET /api/judging/judges returns evaluationsByRound & eligibleSubmissionsCount
    const judgesMetaRes = await app.handle(
      new Request("http://localhost/api/judging/judges?year=2570", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(judgesMetaRes.status).toBe(200);
    const judgesMetaJson: any = await judgesMetaRes.json();
    const judge1Meta = judgesMetaJson.data.find((j: any) => j.id === judgeId);
    expect(judge1Meta.evaluationsByRound).toEqual({
      ROUND_1: 1,
      ROUND_2: 1,
      ROUND_3: 0,
    });
    expect(judge1Meta.eligibleSubmissionsCount).toBeGreaterThanOrEqual(1);

    // Admin deletes peer evaluation (judge gets 403)
    const judgeDelEvalRes = await app.handle(
      new Request(`http://localhost/api/judging/evaluations/${peerEvalId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${judgeToken}` },
      })
    );
    expect(judgeDelEvalRes.status).toBe(403);

    const adminDelEvalRes = await app.handle(
      new Request(`http://localhost/api/judging/evaluations/${peerEvalId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(adminDelEvalRes.status).toBe(200);
    const adminDelEvalJson: any = await adminDelEvalRes.json();
    expect(adminDelEvalJson.deletedId).toBe(peerEvalId);
    expect(adminDelEvalJson.submissionId).toBe(engSubId);
    expect(adminDelEvalJson.round).toBe("ROUND_1");

    const delMissingRes = await app.handle(
      new Request("http://localhost/api/judging/evaluations/non-existent-id", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(delMissingRes.status).toBe(404);
  });

  test("PATCH /api/submissions/:id/status auto-resolves Royal vs KMUTNB Trophy for GRAND_WINNER and POST /api/judging/publish-results mentions both trophies in ROUND_3", async () => {
    let r2AnnId = "";
    let r3AnnId = "";
    const year2570Before = await prisma.competitionYear.findUnique({
      where: { year: 2570 },
    });

    try {
      // Admin advances both submissions to FINALIST
      for (const subId of [engSubId, agriSubId]) {
        await app.handle(
          new Request(`http://localhost/api/submissions/${subId}/status`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
              status: "FINALIST",
              round1Status: "PASSED",
              round2Status: "PASSED",
            }),
          })
        );
      }

      const pubRound2Res = await app.handle(
        new Request("http://localhost/api/judging/publish-results", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            stage: "ROUND_2",
          }),
        })
      );
      expect(pubRound2Res.status).toBe(200);
      const pubRound2Json: any = await pubRound2Res.json();
      expect(pubRound2Json.success).toBe(true);
      expect(pubRound2Json.data.rosterCount).toBeGreaterThanOrEqual(2);
      r2AnnId = pubRound2Json.data.announcementId;

      // Manual round3Result override is respected when explicitly supplied
      const manualAwardRes = await app.handle(
        new Request(`http://localhost/api/submissions/${agriSubId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "AWARDED",
            round3Status: "PASSED",
            awardTier: "GRAND_WINNER",
            round3Result: "รางวัลชนะเลิศกิตติมศักดิ์ (ถ้วยรางวัล มจพ.)",
          }),
        })
      );
      expect(manualAwardRes.status).toBe(200);
      const manualAwardJson: any = await manualAwardRes.json();
      expect(manualAwardJson.data.round3Result).toBe("รางวัลชนะเลิศกิตติมศักดิ์ (ถ้วยรางวัล มจพ.)");

      // Review Focus #5: Award GRAND_WINNER without manual round3Result / awardNameTh override
      // Canonical DB stores ถ้วยพระราชทานฯ while read-time response masks to ถ้วยรางวัลเกียรติยศ when royalTrophyPublished=false
      const engAwardRes = await app.handle(
        new Request(`http://localhost/api/submissions/${engSubId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "AWARDED",
            round3Status: "PASSED",
            awardTier: "GRAND_WINNER",
          }),
        })
      );
      expect(engAwardRes.status).toBe(200);
      const engAwardJson: any = await engAwardRes.json();
      expect(engAwardJson.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
      const engAwardDb = await prisma.submission.findUnique({ where: { id: engSubId } });
      expect(engAwardDb?.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)");

      // 2) higher_education -> รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)
      const agriAwardRes = await app.handle(
        new Request(`http://localhost/api/submissions/${agriSubId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "AWARDED",
            round3Status: "PASSED",
            awardTier: "GRAND_WINNER",
          }),
        })
      );
      expect(agriAwardRes.status).toBe(200);
      const agriAwardJson: any = await agriAwardRes.json();
      expect(agriAwardJson.data.round3Result).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");
      const agriAwardDb = await prisma.submission.findUnique({ where: { id: agriSubId } });
      expect(agriAwardDb?.awardNameTh).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");

      // Publish ROUND_3 without custom title/abstract
      const pubRound3Res = await app.handle(
        new Request("http://localhost/api/judging/publish-results", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            year: 2570,
            stage: "ROUND_3",
          }),
        })
      );
      expect(pubRound3Res.status).toBe(200);
      const pubRound3Json: any = await pubRound3Res.json();
      expect(pubRound3Json.success).toBe(true);
      expect(pubRound3Json.data.rosterCount).toBeGreaterThanOrEqual(2);
      r3AnnId = pubRound3Json.data.announcementId;

      const annCheckRes = await app.handle(
        new Request("http://localhost/api/announcements?year=2570")
      );
      const annCheckJson: any = await annCheckRes.json();
      expect(annCheckJson.data.some((a: any) => a.id === r2AnnId)).toBe(true);

      const r3Ann = annCheckJson.data.find((a: any) => a.id === r3AnnId);
      expect(r3Ann).toBeDefined();
      expect(r3Ann.title).toContain("ถ้วยรางวัลเกียรติยศ");
      expect(r3Ann.title).toContain("ถ้วยรางวัล มจพ.");
      expect(r3Ann.title).not.toContain("ถ้วยพระราชทาน");
      expect(r3Ann.title).not.toContain("โล่");
      expect(r3Ann.abstract).toContain("ถ้วยรางวัลเกียรติยศ");
      expect(r3Ann.abstract).toContain("ถ้วยรางวัล มจพ.");
      expect(r3Ann.abstract).not.toContain("ถ้วยพระราชทาน");
      expect(r3Ann.abstract).not.toContain("โล่");

      const engRoster = r3Ann.roster.find((r: any) => r.code === engTrackingCode);
      const agriRoster = r3Ann.roster.find((r: any) => r.code === agriTrackingCode);
      expect(engRoster?.awardTierText).toBe("รางวัลชนะเลิศ (ถ้วยรางวัลเกียรติยศ)");
      expect(agriRoster?.awardTierText).toBe("รางวัลชนะเลิศ (ถ้วยรางวัล มจพ.)");
    } finally {
      if (r2AnnId) await prisma.announcement.deleteMany({ where: { id: r2AnnId } });
      if (r3AnnId) await prisma.announcement.deleteMany({ where: { id: r3AnnId } });
      await prisma.announcement.deleteMany({
        where: {
          badgeText: {
            in: ["ประกาศผู้เข้ารอบชิงชนะเลิศ • 2570", "ประกาศผลผู้ชนะเลิศ • 2570"],
          },
        },
      });
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: { status: year2570Before.status },
        });
      }
      await prisma.submission.deleteMany({
        where: { id: { in: [engSubId, agriSubId].filter(Boolean) } },
      });
    }
  });

  test("Status demotion resets round/award fields, publish/leaderboard exclude REJECTED/DRAFT, and unknown explicit year returns 404", async () => {
    // 1) Unknown explicit year must return 404 instead of falling back to current year 2570
    const unknownYearJudgesRes = await app.handle(
      new Request("http://localhost/api/judging/judges?year=9999", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(unknownYearJudgesRes.status).toBe(404);

    const unknownYearPubRes = await app.handle(
      new Request("http://localhost/api/judging/publish-results", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 9999, stage: "ROUND_1" }),
      })
    );
    expect(unknownYearPubRes.status).toBe(404);

    // 2) Create dedicated submission -> advance to AWARDED -> demote to REJECTED / DRAFT / UNDER_REVIEW
    const year2570Before = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    const createRes = await app.handle(
      new Request("http://localhost/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${contestantToken}`,
        },
        body: JSON.stringify({
          titleTh: "นวัตกรรมทดสอบการปรับสถานะถอยหลัง",
          titleEn: "Status Demotion Regression Project",
          category: "engineering_ai",
          educationLevel: "higher_education",
          teamName: "DemoteGuard Team",
          abstractTh: "ทดสอบการล้างสถานะรอบและรางวัลเมื่อปรับสถานะถอยหลัง",
          proposalPdfUrl: "https://drive.google.com/demote-test.pdf",
          videoUrl: "https://youtube.com/watch?v=demote123",
          hasPrototypeConfirmed: true,
          ipOriginalityConfirmed: true,
          publicationConsentConfirmed: true,
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const createdJson: any = await createRes.json();
    const subId = createdJson.data.id;
    let r1AnnId = "";

    try {
      // Promote to AWARDED
      const awardRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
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
            prizeDetails: "เงินรางวัล 20,000 บาท",
            feedback: "ยอดเยี่ยม",
          }),
        })
      );
      expect(awardRes.status).toBe(200);

      // Demote to REJECTED -> rounds must not stay PASSED and award fields must clear
      const rejectRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: "REJECTED",
            feedback: "ข้อมูลไม่ตรงตามคุณสมบัติ",
          }),
        })
      );
      expect(rejectRes.status).toBe(200);
      const rejectDb = await prisma.submission.findUnique({ where: { id: subId } });
      expect(rejectDb?.status).toBe("REJECTED");
      expect(rejectDb?.round1Status).toBe(RoundStatus.FAILED);
      expect(rejectDb?.round2Status).toBe(RoundStatus.FAILED);
      expect(rejectDb?.round3Status).toBe(RoundStatus.FAILED);
      expect(rejectDb?.awardTier).toBeNull();
      expect(rejectDb?.awardNameTh).toBe("");
      expect(rejectDb?.round3Result).toBe("");
      expect(rejectDb?.prizeDetails).toBe("");
      expect(rejectDb?.feedback).toBe("ข้อมูลไม่ตรงตามคุณสมบัติ");

      // REJECTED submission must NOT appear in leaderboard or ROUND_1 publish roster
      const lbRes = await app.handle(
        new Request("http://localhost/api/judging/leaderboard?year=2570&round=ROUND_1", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      const lbJson: any = await lbRes.json();
      expect(lbJson.entries.some((e: any) => e.submissionId === subId)).toBe(false);

      // Round-1 quota base: a team rejected after round-1 scoring still counts as having passed screening
      const countInGroup = (json: any) =>
        json.rejectedAfterScoring.filter(
          (r: any) => r.categoryCode === "engineering_ai" && r.educationLevelCode === "higher_education"
        ).length;
      const unscoredCount = countInGroup(lbJson);
      await prisma.submissionEvaluation.create({
        data: {
          submissionId: subId,
          judgeId,
          round: "ROUND_1",
          scores: {},
          weightedTotal: 50,
        },
      });
      const scoredRejectedRes = await app.handle(
        new Request("http://localhost/api/judging/leaderboard?year=2570&round=ROUND_1", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      const scoredRejectedJson: any = await scoredRejectedRes.json();
      expect(countInGroup(scoredRejectedJson)).toBe(unscoredCount + 1);
      expect(scoredRejectedJson.entries.some((e: any) => e.submissionId === subId)).toBe(false);

      const pubR1Res = await app.handle(
        new Request("http://localhost/api/judging/publish-results", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, stage: "ROUND_1" }),
        })
      );
      expect(pubR1Res.status).toBe(200);
      const pubR1Json: any = await pubR1Res.json();
      r1AnnId = pubR1Json.data.announcementId;
      const annR1 = await prisma.announcement.findUnique({
        where: { id: r1AnnId },
        include: { roster: true },
      });
      expect(annR1?.roster.some((r) => r.submissionId === subId)).toBe(false);

      // Re-promote to FINALIST then demote to DRAFT -> rounds reset to PENDING, visible to ADMIN queue, hidden from JUDGE queue
      await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: "FINALIST" }),
        })
      );
      const draftRes = await app.handle(
        new Request(`http://localhost/api/submissions/${subId}/status`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: "DRAFT", feedback: "กรุณาแก้ไขไฟล์ PDF" }),
        })
      );
      expect(draftRes.status).toBe(200);
      const draftDb = await prisma.submission.findUnique({ where: { id: subId } });
      expect(draftDb?.status).toBe("DRAFT");
      expect(draftDb?.round1Status).toBe(RoundStatus.PENDING);
      expect(draftDb?.round2Status).toBe(RoundStatus.PENDING);
      expect(draftDb?.round3Status).toBe(RoundStatus.PENDING);

      const adminQueueRes = await app.handle(
        new Request("http://localhost/api/judging/submissions?year=2570", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      const adminQueueJson: any = await adminQueueRes.json();
      expect(adminQueueJson.data.some((s: any) => s.id === subId)).toBe(true);

      const judgeQueueRes = await app.handle(
        new Request("http://localhost/api/judging/submissions?year=2570", {
          headers: { Authorization: `Bearer ${judgeToken}` },
        })
      );
      const judgeQueueJson: any = await judgeQueueRes.json();
      expect(judgeQueueJson.data.some((s: any) => s.id === subId)).toBe(false);
    } finally {
      if (r1AnnId) await prisma.announcement.deleteMany({ where: { id: r1AnnId } });
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: { status: year2570Before.status },
        });
      }
      await prisma.submission.deleteMany({ where: { id: subId } });
    }
  });

  test("Strict SUBMITTED gate for ROUND_1, Judge PATCH/DELETE lifecycle, and PATCH /api/config/year-status", async () => {
    const year2570Before = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    let submittedSubId = "";
    try {
      // 1) SUBMITTED submission cannot be evaluated in ROUND_1 and is hidden from JUDGE queue
      const createSubRes = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            titleTh: "ผลงานยังรอตรวจคัดกรอง",
            category: "engineering_ai",
            educationLevel: "general_public",
            teamName: "PendingScreenTeam",
            abstractTh: "ทดสอบด่าน Stage 0",
            proposalPdfUrl: "https://drive.google.com/screen.pdf",
            videoUrl: "https://youtube.com/watch?v=screen123",
            hasPrototypeConfirmed: true,
            isDraft: false,
          }),
        })
      );
      expect(createSubRes.status).toBe(200);
      submittedSubId = ((await createSubRes.json()) as any).data.id;

      const evalSubmittedRes = await app.handle(
        new Request(`http://localhost/api/judging/submissions/${submittedSubId}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judgeToken}`,
          },
          body: JSON.stringify({
            round: "ROUND_1",
            scores: buildEngScores("ROUND_1", 4),
          }),
        })
      );
      expect(evalSubmittedRes.status).toBe(400);

      const judgeQueueSubmitted = await app.handle(
        new Request("http://localhost/api/judging/submissions?year=2570", {
          headers: { Authorization: `Bearer ${judgeToken}` },
        })
      );
      const judgeQueueJson: any = await judgeQueueSubmitted.json();
      expect(judgeQueueJson.data.some((s: any) => s.id === submittedSubId)).toBe(false);

      // 2) Judge PATCH /api/judging/judges/:judgeId
      const badPwdRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${tempJudgeId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ password: "short" }),
        })
      );
      expect(badPwdRes.status).toBe(400);

      const patchJudgeRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${tempJudgeId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            fullName: "Updated Temp Judge",
            phone: "0812345678",
            institution: "KMUTNB Updated",
            password: "NewJudgePassword2027!",
          }),
        })
      );
      expect(patchJudgeRes.status).toBe(200);
      const patchJudgeJson: any = await patchJudgeRes.json();
      expect(patchJudgeJson.data.fullName).toBe("Updated Temp Judge");
      expect(patchJudgeJson.data.phone).toBe("0812345678");
      expect(patchJudgeJson.data.institution).toBe("KMUTNB Updated");

      // 3) Judge DELETE without evaluations -> hard deleted
      const delNoEvalRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${tempJudgeId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      expect(delNoEvalRes.status).toBe(200);
      const delNoEvalJson: any = await delNoEvalRes.json();
      expect(delNoEvalJson.action).toBe("deleted");

      // 4) Judge DELETE with evaluations -> 409 confirmation, then ?force=true demotes & preserves history
      const evalOwnerRes = await app.handle(
        new Request("http://localhost/api/judging/judges", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            email: deleteJudgeEmail,
            password: "DeleteJudgePass2027!",
            fullName: "Judge To Demote",
            categories: ["engineering_ai"],
            year: 2570,
          }),
        })
      );
      const delJudgeId = ((await evalOwnerRes.json()) as any).data.id as string;
      const delJudgeLogin = await app.handle(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: deleteJudgeEmail,
            password: "DeleteJudgePass2027!",
          }),
        })
      );
      const delJudgeToken = ((await delJudgeLogin.json()) as any).token as string;

      await prisma.submission.update({
        where: { id: submittedSubId },
        data: { status: "UNDER_REVIEW" },
      });
      const evalRes = await app.handle(
        new Request(`http://localhost/api/judging/submissions/${submittedSubId}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${delJudgeToken}`,
          },
          body: JSON.stringify({
            round: "ROUND_1",
            scores: buildEngScores("ROUND_1", 3),
          }),
        })
      );
      expect(evalRes.status).toBe(200);

      const demoteConflictRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${delJudgeId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      expect(demoteConflictRes.status).toBe(409);
      const demoteConflictJson: any = await demoteConflictRes.json();
      expect(demoteConflictJson.requiresConfirmation).toBe(true);
      expect(demoteConflictJson.evaluationsCount).toBe(1);

      const demoteForceRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${delJudgeId}?force=true`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      );
      expect(demoteForceRes.status).toBe(200);
      const demoteForceJson: any = await demoteForceRes.json();
      expect(demoteForceJson.action).toBe("demoted");

      const demotedUser = await prisma.user.findUnique({ where: { id: delJudgeId } });
      expect(demotedUser?.role).toBe(Role.CONTESTANT);
      const remainingEvals = await prisma.submissionEvaluation.count({
        where: { judgeId: delJudgeId },
      });
      expect(remainingEvals).toBe(1);
      const remainingAssigns = await prisma.judgeCategoryAssignment.count({
        where: { judgeId: delJudgeId },
      });
      expect(remainingAssigns).toBe(0);

      // 5) PATCH /api/config/year-status
      const judgeYearStatusRes = await app.handle(
        new Request("http://localhost/api/config/year-status", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judgeToken}`,
          },
          body: JSON.stringify({ year: 2570, status: "REVIEWING" }),
        })
      );
      expect(judgeYearStatusRes.status).toBe(403);

      const unknownYearStatusRes = await app.handle(
        new Request("http://localhost/api/config/year-status", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 9999, status: "REVIEWING" }),
        })
      );
      expect(unknownYearStatusRes.status).toBe(404);

      const okYearStatusRes = await app.handle(
        new Request("http://localhost/api/config/year-status", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, status: "REVIEWING" }),
        })
      );
      expect(okYearStatusRes.status).toBe(200);
      const okYearStatusJson: any = await okYearStatusRes.json();
      expect(okYearStatusJson.year).toBe(2570);
      expect(okYearStatusJson.status).toBe("REVIEWING");
    } finally {
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: { status: year2570Before.status },
        });
      }
      if (submittedSubId) {
        await prisma.submission.deleteMany({ where: { id: submittedSubId } });
      }
    }
  });

  test("POST /api/judging/judges/:judgeId/send-invite enforces ADMIN auth, sends judge_invitation email with 72h setup link, and link works for password setup", async () => {
    clearTestEmailOutbox();
    // 1) 401 unauthenticated
    const unauthRes = await app.handle(
      new Request(`http://localhost/api/judging/judges/${judgeId}/send-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: 2570 }),
      })
    );
    expect(unauthRes.status).toBe(401);

    // 2) 403 for JUDGE and CONTESTANT
    for (const token of [judgeToken, contestantToken]) {
      const forbRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${judgeId}/send-invite`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ year: 2570 }),
        })
      );
      expect(forbRes.status).toBe(403);
    }

    // 3) 404 unknown judge
    const notFoundRes = await app.handle(
      new Request("http://localhost/api/judging/judges/non-existent-judge-id/send-invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 2570 }),
      })
    );
    expect(notFoundRes.status).toBe(404);

    // 4) 400 non-JUDGE user
    const contUser = await prisma.user.findUnique({ where: { email: contestantEmail } });
    const badRoleRes = await app.handle(
      new Request(`http://localhost/api/judging/judges/${contUser!.id}/send-invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 2570 }),
      })
    );
    expect(badRoleRes.status).toBe(400);

    // 5) 200 ADMIN sends invite -> email queued in testEmailOutbox with category name & reset link
    const inviteRes = await app.handle(
      new Request(`http://localhost/api/judging/judges/${judgeId}/send-invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 2570 }),
      })
    );
    expect(inviteRes.status).toBe(200);
    const inviteJson: any = await inviteRes.json();
    expect(inviteJson.success).toBe(true);
    expect(inviteJson.data.email).toBe(judgeEmail);
    expect(inviteJson.data.expiresHours).toBe(72);

    const inviteMail = testEmailOutbox.find(
      (m) => m.kind === "judge_invitation" && m.to === judgeEmail
    );
    expect(inviteMail).toBeDefined();
    expect(inviteMail!.text).toContain("วิศวกรรมศาสตร์");
    expect(inviteMail!.html).toContain("/#/reset-password?token=");

    const tokenMatch = inviteMail!.text.match(/#\/reset-password\?token=([A-Za-z0-9%]+)/);
    expect(tokenMatch).not.toBeNull();
    const rawToken = decodeURIComponent(tokenMatch![1]!);

    // 6) Existing password still works before judge uses the link
    const oldLoginRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: judgeEmail, password: "JudgePassword2027!" }),
      })
    );
    expect(oldLoginRes.status).toBe(200);

    // 7) Using the invite token sets a new password and lets the judge log in
    const newPassword = "JudgeNewPassword2027!";
    const resetRes = await app.handle(
      new Request("http://localhost/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: rawToken, newPassword }),
      })
    );
    expect(resetRes.status).toBe(200);

    const newLoginRes = await app.handle(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: judgeEmail, password: newPassword }),
      })
    );
    expect(newLoginRes.status).toBe(200);
  });
});
