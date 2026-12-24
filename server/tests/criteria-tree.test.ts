import { afterAll, describe, expect, test } from "bun:test";
import { app } from "../src/index";
import { prisma } from "../src/lib/prisma";
import { CompetitionStatus, Role } from "@prisma/client";
import {
  CRITERIA_2570_DEFAULT_TREES,
  getDefaultCriteriaTree2570,
} from "../src/modules/config/criteria-2570-defaults";
import {
  calculateAggregateMetrics,
  calculateCompetitionRankings,
  computeCriteriaTreeScore,
  getActiveLeavesForRound,
  validateCriteriaTreeInput,
} from "../src/modules/judging/criteria-tree-utils";

const FORBIDDEN_ROYAL_OR_PLAQUE = [
  "ถ้วยพระราชทาน",
  "พระเทพ",
  "สมเด็จพระกนิษฐา",
  "กรมสมเด็จ",
  "สยามบรมราชกุมารี",
  "Royal Trophy",
  "โล่",
];

describe("Category Criteria Tree (EAS Leaf Weighting V1) & Leaderboard", () => {
  const ts = Date.now();
  const adminEmail = `admin-eas-${ts}@kmutnb.ac.th`;
  const judge1Email = `judge1-eas-${ts}@kmutnb.ac.th`;
  const judge2Email = `judge2-eas-${ts}@kmutnb.ac.th`;
  const judge3Email = `judge3-eas-${ts}@kmutnb.ac.th`;
  const contestantEmail = `contestant-eas-${ts}@kmutnb.ac.th`;

  const createdSubmissionIds: string[] = [];

  afterAll(async () => {
    if (createdSubmissionIds.length > 0) {
      await prisma.submission.deleteMany({
        where: { id: { in: createdSubmissionIds } },
      });
    }
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [adminEmail, judge1Email, judge2Email, judge3Email, contestantEmail],
        },
      },
    });
  });

  test("2570 EAS default trees have 5 categories, 49 leaves (44 active R1-R2, 49 active R3), 100% sums per round, and zero forbidden terms", () => {
    const codes = Object.keys(CRITERIA_2570_DEFAULT_TREES);
    expect(codes.sort()).toEqual([
      "agri_food",
      "energy_env_material_bcg",
      "engineering_ai",
      "health_medtech",
      "quality_of_life_soft_power",
    ]);

    let totalLeaves = 0;
    let totalActiveR1 = 0;
    let totalActiveR2 = 0;
    let totalActiveR3 = 0;

    for (const code of codes) {
      const tree = CRITERIA_2570_DEFAULT_TREES[code]!;
      expect(tree.version).toBe("EAS_LEAF_WEIGHTING_V1");
      expect(tree.scaleMin).toBe(0);
      expect(tree.scaleMax).toBe(5);
      expect(tree.sections.length).toBe(5);

      const validation = validateCriteriaTreeInput(tree);
      expect(validation.valid).toBe(true);

      totalLeaves += tree.leaves.length;
      totalActiveR1 += getActiveLeavesForRound(tree, "ROUND_1").length;
      totalActiveR2 += getActiveLeavesForRound(tree, "ROUND_2").length;
      totalActiveR3 += getActiveLeavesForRound(tree, "ROUND_3").length;

      const leaf52 = tree.leaves.find((l) => l.code === "5.2");
      expect(leaf52).toBeDefined();
      expect(leaf52?.roundWeights).toEqual({
        ROUND_1: 0,
        ROUND_2: 0,
        ROUND_3: 15,
      });

      const serialized = JSON.stringify(tree);
      for (const forbidden of FORBIDDEN_ROYAL_OR_PLAQUE) {
        expect(serialized).not.toContain(forbidden);
      }
    }

    expect(totalLeaves).toBe(49);
    expect(totalActiveR1).toBe(44);
    expect(totalActiveR2).toBe(44);
    expect(totalActiveR3).toBe(49);
  });

  test("validateCriteriaTreeInput rejects non-zero section weight, invalid parentCode, missing rubricGuide, and non-100 round sums", () => {
    const base = getDefaultCriteriaTree2570("agri_food")!;

    // Section weight != 0
    const badSec = structuredClone(base);
    (badSec.sections[0] as any).weight = 10;
    expect(validateCriteriaTreeInput(badSec).valid).toBe(false);

    // Section isLeaf != false
    const badSecLeaf = structuredClone(base);
    (badSecLeaf.sections[0] as any).isLeaf = true;
    expect(validateCriteriaTreeInput(badSecLeaf).valid).toBe(false);

    // Leaf parentCode missing
    const badParent = structuredClone(base);
    badParent.leaves[0]!.parentCode = "99";
    expect(validateCriteriaTreeInput(badParent).valid).toBe(false);

    // Round sum != 100
    const badSum = structuredClone(base);
    badSum.leaves[0]!.roundWeights.ROUND_2 = 15; // sum becomes 105
    expect(validateCriteriaTreeInput(badSum).valid).toBe(false);

    // Missing rubricGuide level 0
    const badGuide = structuredClone(base);
    badGuide.leaves[0]!.rubricGuide["0"] = "   ";
    expect(validateCriteriaTreeInput(badGuide).valid).toBe(false);
  });

  test("computeCriteriaTreeScore validates integer 0..5 on active leaves, ignores inactive 5.2 in ROUND_1, and calculates exact EAS percentage score", () => {
    const tree = getDefaultCriteriaTree2570("agri_food")!;

    // Active R1 leaves = 9 (all except 5.2)
    const r1Scores: Record<string, number> = {
      "1.1": 5, // 10
      "1.2": 4, // 8
      "2.1": 3, // 9
      "2.2": 4, // 8
      "3.1": 5, // 15
      "3.2": 2, // 4
      "4.1": 3, // 6
      "4.2": 4, // 8
      "5.1": 5, // 10
      // Total = 10+8+9+8+15+4+6+8+10 = 78
    };
    const r1Calc = computeCriteriaTreeScore(r1Scores, tree, "ROUND_1");
    expect(r1Calc.valid).toBe(true);
    expect(r1Calc.weightedTotal).toBe(78);

    // Zero score (0..5 scale) is valid
    const allZero: Record<string, number> = Object.fromEntries(
      Object.keys(r1Scores).map((k) => [k, 0])
    );
    const zeroCalc = computeCriteriaTreeScore(allZero, tree, "ROUND_1");
    expect(zeroCalc.valid).toBe(true);
    expect(zeroCalc.weightedTotal).toBe(0);

    // Rejects out-of-range (6) or non-integer (4.5)
    expect(
      computeCriteriaTreeScore({ ...r1Scores, "1.1": 6 }, tree, "ROUND_1").valid
    ).toBe(false);
    expect(
      computeCriteriaTreeScore({ ...r1Scores, "1.1": 4.5 }, tree, "ROUND_1").valid
    ).toBe(false);

    // ROUND_3 requires 5.2 (weight 15)
    expect(computeCriteriaTreeScore(r1Scores, tree, "ROUND_3").valid).toBe(false);
    const r3Scores: Record<string, number> = {
      "1.1": 4, // 8
      "1.2": 4, // 8
      "2.1": 4, // 8
      "2.2": 4, // 8
      "3.1": 4, // 12
      "3.2": 4, // 8
      "4.1": 4, // 8
      "4.2": 4, // 4
      "5.1": 4, // 4
      "5.2": 5, // 15
    }; // Total = 8+8+8+8+12+8+8+4+4+15 = 83
    const r3Calc = computeCriteriaTreeScore(r3Scores, tree, "ROUND_3");
    expect(r3Calc.valid).toBe(true);
    expect(r3Calc.weightedTotal).toBe(83);
  });

  test("calculateAggregateMetrics and calculateCompetitionRankings match EAS calculation.ts semantics", () => {
    expect(calculateAggregateMetrics([])).toEqual({
      mean: null,
      sd: null,
      trimmedMean: null,
      minScore: null,
      maxScore: null,
      count: 0,
    });

    expect(calculateAggregateMetrics([80])).toEqual({
      mean: 80,
      sd: 0,
      trimmedMean: null,
      minScore: 80,
      maxScore: 80,
      count: 1,
    });

    // count = 2 -> sample SD (N-1), trimmedMean = null
    const two = calculateAggregateMetrics([80, 90]);
    expect(two.mean).toBe(85);
    expect(two.sd).toBe(7.07);
    expect(two.trimmedMean).toBeNull();
    expect(two.minScore).toBe(80);
    expect(two.maxScore).toBe(90);

    // count = 4 -> sample SD (N-1), trimmedMean drops 1 min and 1 max
    // [60, 80, 84, 96]: sum=320, mean=80, diffs=(-20,0,4,16), sq=400+0+16+256=672, var=672/3=224, sd=14.97
    // trimmed=[80, 84] => 82
    const four = calculateAggregateMetrics([96, 60, 84, 80]);
    expect(four.mean).toBe(80);
    expect(four.sd).toBe(14.97);
    expect(four.trimmedMean).toBe(82);
    expect(four.minScore).toBe(60);
    expect(four.maxScore).toBe(96);
    expect(four.count).toBe(4);

    // Competition ranking: 1, 1, 3, 4
    const ranked = calculateCompetitionRankings([
      { id: "c", score: 75 },
      { id: "a", score: 90 },
      { id: "b", score: 90 },
      { id: "d", score: 70 },
    ]);
    expect(ranked.map((r) => [r.id, r.rank, r.isTied])).toEqual([
      ["a", 1, true],
      ["b", 1, true],
      ["c", 3, false],
      ["d", 4, false],
    ]);
  });

  test("GET /api/config?year=2570 and ?year=2569 return criteriaTree cleanly with royal trophy guard", async () => {
    const res2570 = await app.handle(new Request("http://localhost/api/config?year=2570"));
    expect(res2570.status).toBe(200);
    const json2570: any = await res2570.json();
    expect(json2570.categories.length).toBe(5);
    for (const cat of json2570.categories) {
      expect(cat.criteriaTree).toBeDefined();
      expect(cat.criteriaTree.version).toBe("EAS_LEAF_WEIGHTING_V1");
      expect(cat.criteriaTree.sections.length).toBe(5);
    }
    const serialized2570 = JSON.stringify(json2570);
    for (const forbidden of FORBIDDEN_ROYAL_OR_PLAQUE) {
      expect(serialized2570).not.toContain(forbidden);
    }

    const res2569 = await app.handle(new Request("http://localhost/api/config?year=2569"));
    expect(res2569.status).toBe(200);
    const json2569: any = await res2569.json();
    expect(json2569.categories.length).toBe(5);
    expect(json2569.categories.every((c: any) => c.criteriaTree === null)).toBe(true);
  });

  test("GET/PUT/POST reset /api/config/categories/:code/criteria-tree, judge 0..5 evaluation, multi-judge stats, and leaderboard", async () => {
    // Register Admin, 3 Judges, and Contestant
    const registerUser = async (email: string, fullName: string, role?: Role) => {
      const reg = await app.handle(
        new Request("http://localhost/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password: "TestPassword2027!",
            fullName,
            educationLevel: "general_public",
          }),
        })
      );
      const regJson: any = await reg.json();
      if (role && role !== Role.CONTESTANT) {
        await prisma.user.update({
          where: { id: regJson.user.id },
          data: { role },
        });
      }
      return regJson;
    };

    const adminUser = await registerUser(adminEmail, "Admin EAS", Role.ADMIN);
    const contUser = await registerUser(contestantEmail, "Contestant EAS");
    const adminToken = adminUser.token as string;
    const contestantToken = contUser.token as string;

    // Create 3 judges: judge1 & judge2 assigned to [agri_food, engineering_ai], judge3 assigned to [agri_food] only
    const createJudge = async (email: string, name: string, categories: string[]) => {
      const res = await app.handle(
        new Request("http://localhost/api/judging/judges", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            email,
            password: "JudgePassword2027!",
            fullName: name,
            categories,
            year: 2570,
          }),
        })
      );
      expect(res.status).toBe(200);
      const loginRes = await app.handle(
        new Request("http://localhost/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: "JudgePassword2027!" }),
        })
      );
      const loginJson: any = await loginRes.json();

      // This scenario scores ROUND_3 too, which needs its own round assignment
      const roundRes = await app.handle(
        new Request(`http://localhost/api/judging/judges/${loginJson.user.id}/categories`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ categories, round: "ROUND_3", year: 2570 }),
        })
      );
      expect(roundRes.status).toBe(200);
      return loginJson.token as string;
    };

    const judge1Token = await createJudge(judge1Email, "Judge One", [
      "agri_food",
      "engineering_ai",
    ]);
    const judge2Token = await createJudge(judge2Email, "Judge Two", [
      "agri_food",
      "engineering_ai",
    ]);
    const judge3Token = await createJudge(judge3Email, "Judge Three", ["agri_food"]);

    // 1. Test GET/PUT/RESET criteria-tree endpoints
    const getInitial = await app.handle(
      new Request("http://localhost/api/config/categories/agri_food/criteria-tree?year=2570")
    );
    expect(getInitial.status).toBe(200);
    const getInitialJson: any = await getInitial.json();
    expect(getInitialJson.success).toBe(true);
    expect(getInitialJson.isCustom).toBe(false);
    expect(getInitialJson.criteriaTree.leaves.length).toBe(10);

    // Non-admin rejected from PUT
    const forbiddenPut = await app.handle(
      new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({ year: 2570, criteriaTree: getInitialJson.criteriaTree }),
      })
    );
    expect(forbiddenPut.status).toBe(403);

    // Invalid weights sum (not 100) rejected with 400
    const badTree = structuredClone(getInitialJson.criteriaTree);
    badTree.leaves[0].roundWeights.ROUND_1 = 50;
    const badPut = await app.handle(
      new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ year: 2570, criteriaTree: badTree }),
      })
    );
    expect(badPut.status).toBe(400);

    // Valid custom tree PUT (shift 5% from 1.1 to 1.2 in ROUND_1)
    const customTree = structuredClone(getInitialJson.criteriaTree);
    customTree.leaves.find((l: any) => l.code === "1.1").roundWeights.ROUND_1 = 5;
    customTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_1 = 15;
    try {
      const okPut = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, criteriaTree: customTree }),
        })
      );
      expect(okPut.status).toBe(200);
      const okPutJson: any = await okPut.json();
      expect(okPutJson.success).toBe(true);

      const getAfterPut: any = await (
        await app.handle(
          new Request("http://localhost/api/config/categories/agri_food/criteria-tree?year=2570")
        )
      ).json();
      expect(getAfterPut.isCustom).toBe(true);
      expect(
        getAfterPut.criteriaTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_1
      ).toBe(15);
    } finally {
      // Reset back to 2570 default
      const resetRes = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree/reset", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570 }),
        })
      );
      expect(resetRes.status).toBe(200);
      const getAfterReset: any = await (
        await app.handle(
          new Request("http://localhost/api/config/categories/agri_food/criteria-tree?year=2570")
        )
      ).json();
      expect(getAfterReset.isCustom).toBe(false);
    }

    // 2. Create 3 submissions (2 in general_public, 1 in higher_education)
    const createSub = async (
      category: string,
      educationLevel: string,
      titleTh: string,
      teamName: string
    ) => {
      const res = await app.handle(
        new Request("http://localhost/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${contestantToken}`,
          },
          body: JSON.stringify({
            titleTh,
            category,
            educationLevel,
            teamName,
            abstractTh: "บทคัดย่อทดสอบระบบประเมินคะแนน EAS",
            proposalPdfUrl: "https://drive.google.com/eas-test.pdf",
            videoUrl: "https://youtube.com/watch?v=eas123",
            hasPrototypeConfirmed: true,
            isDraft: false,
          }),
        })
      );
      const json: any = await res.json();
      let subId = json.data?.id;
      if (!res.ok) {
        // Account limit is max 2 per contestant; insert directly via prisma for 3rd
        const year2570 = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
        const cat = await prisma.category.findUnique({ where: { code: category } });
        const lvl = await prisma.educationLevel.findUnique({ where: { code: educationLevel } });
        const yc = await prisma.competitionYearCategory.findUnique({
          where: {
            competitionYearId_categoryId: {
              competitionYearId: year2570!.id,
              categoryId: cat!.id,
            },
          },
        });
        const yl = await prisma.competitionYearLevel.findUnique({
          where: {
            competitionYearId_educationLevelId: {
              competitionYearId: year2570!.id,
              educationLevelId: lvl!.id,
            },
          },
        });
        const direct = await prisma.submission.create({
          data: {
            trackingCode: `KMUTNB-2570-${Math.floor(1000 + Math.random() * 8999)}`,
            userId: contUser.user.id,
            competitionYearId: year2570!.id,
            categoryId: cat!.id,
            competitionYearCategoryId: yc?.id,
            educationLevelId: lvl!.id,
            competitionYearLevelId: yl?.id,
            titleTh,
            teamName,
            abstractTh: "บทคัดย่อทดสอบระบบประเมินคะแนน EAS",
            status: "UNDER_REVIEW",
          },
        });
        subId = direct.id;
      } else {
        await prisma.submission.update({
          where: { id: subId },
          data: { status: "UNDER_REVIEW" },
        });
      }
      createdSubmissionIds.push(subId);
      return subId as string;
    };

    const agriSubId = await createSub(
      "agri_food",
      "general_public",
      "Agri EAS Prototype",
      "Team Agri"
    );
    const engSubId = await createSub(
      "engineering_ai",
      "general_public",
      "Eng AI EAS Prototype",
      "Team Eng"
    );
    const agriHigherId = await createSub(
      "agri_food",
      "higher_education",
      "Agri Higher EAS",
      "Team Higher"
    );

    // 3. Evaluate agriSubId in ROUND_1 with 3 judges (scores 60, 80, 100 -> mean=80, sd=20, trimmedMean=80)
    const buildUniformScores = (treeCode: string, round: "ROUND_1" | "ROUND_3", val: number) => {
      const tree = getDefaultCriteriaTree2570(treeCode)!;
      const leaves = getActiveLeavesForRound(tree, round);
      return Object.fromEntries(leaves.map((l) => [l.code, val]));
    };

    // Out-of-range score (6) rejected with 400
    const badEvalRes = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${agriSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: { ...buildUniformScores("agri_food", "ROUND_1", 4), "1.1": 6 },
        }),
      })
    );
    expect(badEvalRes.status).toBe(400);

    // 3 judges score agriSubId in ROUND_1: all 3s (60), all 4s (80), all 5s (100)
    const evalRequests = [
      { token: judge1Token, scoreVal: 3, expected: 60 },
      { token: judge2Token, scoreVal: 4, expected: 80 },
      { token: judge3Token, scoreVal: 5, expected: 100 },
    ];
    for (const req of evalRequests) {
      const res = await app.handle(
        new Request(`http://localhost/api/judging/submissions/${agriSubId}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${req.token}`,
          },
          body: JSON.stringify({
            round: "ROUND_1",
            scores: buildUniformScores("agri_food", "ROUND_1", req.scoreVal),
            comment: "EAS leaf test",
          }),
        })
      );
      expect(res.status).toBe(200);
      const j: any = await res.json();
      expect(j.data.weightedTotal).toBe(req.expected);
    }

    // Score engSubId in ROUND_1 by judge1 and judge2 with all 4s (80) -> ties agriSubId at 80!
    for (const token of [judge1Token, judge2Token]) {
      const res = await app.handle(
        new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            round: "ROUND_1",
            scores: buildUniformScores("engineering_ai", "ROUND_1", 4),
          }),
        })
      );
      expect(res.status).toBe(200);
    }

    // Score agriHigherId in ROUND_1 by judge1 with all 2s (40)
    await app.handle(
      new Request(`http://localhost/api/judging/submissions/${agriHigherId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({
          round: "ROUND_1",
          scores: buildUniformScores("agri_food", "ROUND_1", 2),
        }),
      })
    );

    // 4. Verify GET /api/judging/submissions returns categoryCriteriaTrees & enriched roundSummaries
    const subsRes = await app.handle(
      new Request("http://localhost/api/judging/submissions?year=2570", {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(subsRes.status).toBe(200);
    const subsJson: any = await subsRes.json();
    expect(subsJson.categoryCriteriaTrees).toBeDefined();
    expect(Object.keys(subsJson.categoryCriteriaTrees).length).toBe(5);
    const agriRow = subsJson.data.find((s: any) => s.id === agriSubId);
    expect(agriRow.roundSummaries.ROUND_1.avgScore).toBe(80);
    expect(agriRow.roundSummaries.ROUND_1.sd).toBe(20);
    expect(agriRow.roundSummaries.ROUND_1.trimmedMean).toBe(80);
    expect(agriRow.roundSummaries.ROUND_1.minScore).toBe(60);
    expect(agriRow.roundSummaries.ROUND_1.maxScore).toBe(100);
    expect(agriRow.roundSummaries.ROUND_1.count).toBe(3);

    // 5. Verify GET /api/judging/leaderboard tied ranking (1, 1, 3) & judge scoping
    const lbAdminRes = await app.handle(
      new Request(
        "http://localhost/api/judging/leaderboard?year=2570&round=ROUND_1&educationLevel=all&category=all",
        { headers: { Authorization: `Bearer ${adminToken}` } }
      )
    );
    expect(lbAdminRes.status).toBe(200);
    const lbAdminJson: any = await lbAdminRes.json();
    expect(lbAdminJson.success).toBe(true);
    expect(lbAdminJson.round).toBe("ROUND_1");
    expect(lbAdminJson.roundRuleTh.length).toBeGreaterThan(0);

    const ourEntries = lbAdminJson.entries.filter((e: any) =>
      createdSubmissionIds.includes(e.submissionId)
    );
    const agriEntry = ourEntries.find((e: any) => e.submissionId === agriSubId);
    const engEntry = ourEntries.find((e: any) => e.submissionId === engSubId);
    const higherEntry = ourEntries.find((e: any) => e.submissionId === agriHigherId);

    expect(agriEntry.rank).toBe(1);
    expect(agriEntry.isTied).toBe(true);
    expect(agriEntry.avgScore).toBe(80);
    expect(agriEntry.sd).toBe(20);
    expect(agriEntry.trimmedMean).toBe(80);
    expect(agriEntry.judgeCount).toBe(3);

    expect(engEntry.rank).toBe(1);
    expect(engEntry.isTied).toBe(true);
    expect(engEntry.avgScore).toBe(80);
    expect(engEntry.trimmedMean).toBeNull();
    expect(engEntry.judgeCount).toBe(2);

    expect(higherEntry.rank).toBe(3);
    expect(higherEntry.isTied).toBe(false);
    expect(higherEntry.avgScore).toBe(40);

    // Judge 3 cannot access leaderboard (Option A: ADMIN only)
    const lbJudge3Res = await app.handle(
      new Request(
        "http://localhost/api/judging/leaderboard?year=2570&round=ROUND_1&educationLevel=all&category=all",
        { headers: { Authorization: `Bearer ${judge3Token}` } }
      )
    );
    expect(lbJudge3Res.status).toBe(403);

    // 5b. Criteria tree weight edit auto-recalculates weightedTotal, and removing a scored leaf triggers 409 guard
    const origAgriTree = structuredClone(getInitialJson.criteriaTree);
    try {
      // Create a temporary asymmetric score on agriHigherId (1.1=5, 1.2=0, others=0) => original weight 1.1=10 -> 10.00
      const asymScores = Object.fromEntries(
        getActiveLeavesForRound(origAgriTree, "ROUND_1").map((l) => [l.code, 0])
      );
      asymScores["1.1"] = 5;
      await app.handle(
        new Request(`http://localhost/api/judging/submissions/${agriHigherId}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judge1Token}`,
          },
          body: JSON.stringify({
            round: "ROUND_1",
            scores: asymScores,
          }),
        })
      );

      // Shift 5% from 1.1 (10->5) to 1.2 (10->15) in ROUND_1 -> agriHigherId recalculates from 10 to 5
      const reweightedTree = structuredClone(origAgriTree);
      reweightedTree.leaves.find((l: any) => l.code === "1.1").roundWeights.ROUND_1 = 5;
      reweightedTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_1 = 15;
      const reweightRes = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, criteriaTree: reweightedTree }),
        })
      );
      expect(reweightRes.status).toBe(200);
      const reweightJson: any = await reweightRes.json();
      expect(reweightJson.recalculatedEvaluationsCount).toBeGreaterThanOrEqual(4);
      expect(reweightJson.incompatibleEvaluationsCount).toBe(0);

      const recalcEval = await prisma.submissionEvaluation.findFirst({
        where: {
          submissionId: agriHigherId,
          round: "ROUND_1",
        },
      });
      expect(recalcEval?.weightedTotal).toBe(5);

      // Removing a scored leaf (1.1) and moving its 10% to 1.2 triggers 409 confirmation guard
      const removedLeafTree = structuredClone(origAgriTree);
      removedLeafTree.leaves = removedLeafTree.leaves.filter((l: any) => l.code !== "1.1");
      removedLeafTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_1 = 20;
      removedLeafTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_2 = 20;
      removedLeafTree.leaves.find((l: any) => l.code === "1.2").roundWeights.ROUND_3 = 20;

      const conflictRes = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, criteriaTree: removedLeafTree }),
        })
      );
      expect(conflictRes.status).toBe(409);
      const conflictJson: any = await conflictRes.json();
      expect(conflictJson.requiresConfirmation).toBe(true);
      expect(conflictJson.incompatibleCount).toBeGreaterThanOrEqual(4);

      // With force=true, structural edit proceeds (200)
      const forcedRes = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, criteriaTree: removedLeafTree, force: true }),
        })
      );
      expect(forcedRes.status).toBe(200);
    } finally {
      // Reset back to 2570 default tree (force:true in case structural edit was applied)
      const resetBack = await app.handle(
        new Request("http://localhost/api/config/categories/agri_food/criteria-tree/reset", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, force: true }),
        })
      );
      expect(resetBack.status).toBe(200);
    }

    // 6. Verify ROUND_3 cross-category comparison resets scores (ROUND_3 scores alone)
    // Option 1: Advance engSubId and agriSubId to FINALIST (round2Status=PASSED) first
    await prisma.submission.updateMany({
      where: { id: { in: [engSubId, agriSubId] } },
      data: {
        status: "FINALIST",
        round1Status: "PASSED",
        round2Status: "PASSED",
      },
    });

    // In ROUND_3, leaf 5.2 is required (weight 15). Omitting 5.2 returns 400.
    const r3Missing52 = await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({
          round: "ROUND_3",
          scores: buildUniformScores("engineering_ai", "ROUND_1", 5),
        }),
      })
    );
    expect(r3Missing52.status).toBe(400);

    // Score engSubId = 100 and agriSubId = 60 in ROUND_3
    await app.handle(
      new Request(`http://localhost/api/judging/submissions/${engSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({
          round: "ROUND_3",
          scores: buildUniformScores("engineering_ai", "ROUND_3", 5),
        }),
      })
    );
    await app.handle(
      new Request(`http://localhost/api/judging/submissions/${agriSubId}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${judge1Token}`,
        },
        body: JSON.stringify({
          round: "ROUND_3",
          scores: buildUniformScores("agri_food", "ROUND_3", 3),
        }),
      })
    );

    const lbR3Res = await app.handle(
      new Request(
        "http://localhost/api/judging/leaderboard?year=2570&round=ROUND_3&educationLevel=general_public&category=all",
        { headers: { Authorization: `Bearer ${adminToken}` } }
      )
    );
    expect(lbR3Res.status).toBe(200);
    const lbR3Json: any = await lbR3Res.json();
    const r3Eng = lbR3Json.entries.find((e: any) => e.submissionId === engSubId);
    const r3Agri = lbR3Json.entries.find((e: any) => e.submissionId === agriSubId);
    expect(r3Eng.avgScore).toBe(100);
    expect(r3Eng.rank).toBe(1);
    expect(r3Agri.avgScore).toBe(60);
    expect(r3Agri.rank).toBe(2);

    // 7. Verify legacy year < 2570 fallback to rubricConfig (1..5 scale)
    const year2569 = await prisma.competitionYear.findUnique({ where: { year: 2569 } });
    const legacyCat = await prisma.category.findUnique({ where: { code: "medical_device" } });
    const legacyLvl = await prisma.educationLevel.findUnique({
      where: { code: "higher_and_above" },
    });
    if (year2569 && legacyCat && legacyLvl) {
      const legacySub = await prisma.submission.create({
        data: {
          trackingCode: `KMUTNB-2569-${Math.floor(1000 + Math.random() * 8999)}`,
          userId: contUser.user.id,
          competitionYearId: year2569.id,
          categoryId: legacyCat.id,
          educationLevelId: legacyLvl.id,
          titleTh: "Legacy 2569 Device",
          teamName: "Team Legacy",
          abstractTh: "ทดสอบย้อนหลังปี 2569",
          status: "UNDER_REVIEW",
        },
      });
      createdSubmissionIds.push(legacySub.id);

      // Assign a real JUDGE (judge1) to medical_device in year 2569 (Option A: only JUDGE evaluates)
      const judge1Record = await prisma.user.findUnique({ where: { email: judge1Email } });
      await prisma.judgeCategoryAssignment.upsert({
        where: {
          competitionYearId_judgeId_categoryId_round: {
            competitionYearId: year2569.id,
            judgeId: judge1Record!.id,
            categoryId: legacyCat.id,
            round: "ROUND_1",
          },
        },
        update: {},
        create: {
          competitionYearId: year2569.id,
          judgeId: judge1Record!.id,
          categoryId: legacyCat.id,
          round: "ROUND_1",
        },
      });

      // F-13: Evaluating a COMPLETED competition year is rejected with 400
      const completedEvalRes = await app.handle(
        new Request(`http://localhost/api/judging/submissions/${legacySub.id}/evaluate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${judge1Token}`,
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
          }),
        })
      );
      expect(completedEvalRes.status).toBe(400);

      // Assigned judge evaluates 2569 submission using legacy 1..5 rubric keys while year is active (REVIEWING)
      try {
        await prisma.competitionYear.update({
          where: { id: year2569.id },
          data: { status: CompetitionStatus.REVIEWING },
        });
        const legacyEvalRes = await app.handle(
          new Request(`http://localhost/api/judging/submissions/${legacySub.id}/evaluate`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${judge1Token}`,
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
            }),
          })
        );
        expect(legacyEvalRes.status).toBe(200);
        const legacyEvalJson: any = await legacyEvalRes.json();
        expect(legacyEvalJson.data.weightedTotal).toBe(88);
      } finally {
        await prisma.judgeCategoryAssignment.deleteMany({
          where: {
            competitionYearId: year2569.id,
            judgeId: judge1Record!.id,
            categoryId: legacyCat.id,
          },
        });
        await prisma.competitionYear.update({
          where: { id: year2569.id },
          data: { status: year2569.status },
        });
      }
    }

    // 8. Verify POST /api/judging/publish-results masks title/abstract in HTTP response when royalTrophyPublished=false
    const year2570Before = await prisma.competitionYear.findUnique({ where: { year: 2570 } });
    let pubAnnId = "";
    try {
      const pubRes = await app.handle(
        new Request("http://localhost/api/judging/publish-results", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ year: 2570, stage: "ROUND_3" }),
        })
      );
      expect(pubRes.status).toBe(200);
      const pubJson: any = await pubRes.json();
      pubAnnId = pubJson.data.announcementId;
      expect(pubJson.data.title).toContain("ถ้วยรางวัลเกียรติยศ");
      expect(pubJson.data.title).not.toContain("ถ้วยพระราชทาน");
      expect(pubJson.data.abstract).not.toContain("ถ้วยพระราชทาน");
      expect(JSON.stringify(pubJson)).not.toContain("โล่");
    } finally {
      if (pubAnnId) {
        await prisma.announcement.deleteMany({ where: { id: pubAnnId } });
      }
      if (year2570Before) {
        await prisma.competitionYear.update({
          where: { id: year2570Before.id },
          data: { status: year2570Before.status },
        });
      }
    }
  });
});
