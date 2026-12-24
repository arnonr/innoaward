import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORY_META_2570,
  DEFAULT_CRITERIA_TREES_2570,
  EVAL_ROUNDS,
  getDefaultCriteriaTree2570,
  getAllDefaultCriteriaTrees2570,
  resolveCategoryCriteriaTree,
  getActiveLeavesForRound,
  getInactiveLeavesForRound,
  getRoundWeightSums,
  getSectionRollups,
  validateCriteriaTree,
  calculateCriteriaTreeScore,
  validateLeafScores,
  getInitialLeafScoresForRound,
  calculateAggregateStats,
  assignTiedRanks,
  createNewSectionTemplate,
  createNewLeafTemplate,
  findForbiddenRoyalTrophyTerms,
} from './criteriaTreeUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('all 5 official 2570 default trees pass validation with exact 44 active R1-2 / 49 active R3 leaves', () => {
  assert.equal(CATEGORY_META_2570.length, 5);
  const allTrees = getAllDefaultCriteriaTrees2570();
  assert.equal(Object.keys(allTrees).length, 5);

  let totalLeaves = 0;
  let totalActiveR1 = 0;
  let totalActiveR2 = 0;
  let totalActiveR3 = 0;

  for (const meta of CATEGORY_META_2570) {
    const tree = getDefaultCriteriaTree2570(meta.code);
    assert.ok(tree, `expected default tree for ${meta.code}`);
    assert.equal(tree.version, 'EAS_LEAF_WEIGHTING_V1');
    assert.equal(tree.scaleMin, 0);
    assert.equal(tree.scaleMax, 5);
    assert.equal(tree.sections.length, 5);

    const validation = validateCriteriaTree(tree);
    assert.equal(validation.valid, true, `${meta.code} validation errors: ${validation.errors.join('; ')}`);
    assert.deepEqual(validation.roundSums, { ROUND_1: 100, ROUND_2: 100, ROUND_3: 100 });

    totalLeaves += tree.leaves.length;
    totalActiveR1 += getActiveLeavesForRound(tree, 'ROUND_1').length;
    totalActiveR2 += getActiveLeavesForRound(tree, 'ROUND_2').length;
    totalActiveR3 += getActiveLeavesForRound(tree, 'ROUND_3').length;

    const inactiveR1 = getInactiveLeavesForRound(tree, 'ROUND_1');
    assert.deepEqual(inactiveR1.map((l) => l.code), ['5.2']);
    assert.deepEqual(getInactiveLeavesForRound(tree, 'ROUND_3'), []);

    const leaf52 = tree.leaves.find((l) => l.code === '5.2');
    assert.deepEqual(leaf52?.roundWeights, { ROUND_1: 0, ROUND_2: 0, ROUND_3: 15 });
  }

  assert.equal(totalLeaves, 49);
  assert.equal(totalActiveR1, 44);
  assert.equal(totalActiveR2, 44);
  assert.equal(totalActiveR3, 49);
});

test('getSectionRollups aggregates leaf weights under each section per round', () => {
  const qolTree = getDefaultCriteriaTree2570('quality_of_life_soft_power');
  const rollupsR1 = getSectionRollups(qolTree, 'ROUND_1');
  assert.equal(rollupsR1.length, 5);
  assert.deepEqual(
    rollupsR1.map((r) => r.weight),
    [30, 20, 20, 20, 10]
  );

  const rollupsR3 = getSectionRollups(qolTree, 'ROUND_3');
  assert.deepEqual(
    rollupsR3.map((r) => r.weight),
    [25, 20, 20, 15, 20]
  );
  assert.equal(rollupsR3[4].activeLeaves.length, 2);
  assert.equal(rollupsR1[4].activeLeaves.length, 1);
});

test('validateCriteriaTree rejects invalid round sums, negative weights, bad parentCode, non-zero section weight, and missing rubricGuide', () => {
  const base = getDefaultCriteriaTree2570('agri_food');

  // 1. Round sum != 100
  const badSum = getDefaultCriteriaTree2570('agri_food');
  badSum.leaves[0].roundWeights.ROUND_2 = 25;
  const resSum = validateCriteriaTree(badSum);
  assert.equal(resSum.valid, false);
  assert.equal(resSum.roundSums.ROUND_2, 115);
  assert.ok(resSum.errors.some((e) => e.includes('ROUND_2')));

  // 2. Negative weight
  const negWeight = getDefaultCriteriaTree2570('agri_food');
  negWeight.leaves[0].roundWeights.ROUND_1 = -5;
  negWeight.leaves[1].roundWeights.ROUND_1 = 25;
  const resNeg = validateCriteriaTree(negWeight);
  assert.equal(resNeg.valid, false);
  assert.ok(resNeg.errors.some((e) => e.includes('ตั้งแต่ 0 ขึ้นไป')));

  // 3. Invalid parentCode
  const badParent = getDefaultCriteriaTree2570('agri_food');
  badParent.leaves[0].parentCode = '99';
  const resParent = validateCriteriaTree(badParent);
  assert.equal(resParent.valid, false);
  assert.ok(resParent.errors.some((e) => e.includes('parentCode')));

  // 4. Non-zero section weight
  const badSec = getDefaultCriteriaTree2570('agri_food');
  badSec.sections[0].weight = 20;
  const resSec = validateCriteriaTree(badSec);
  assert.equal(resSec.valid, false);
  assert.ok(resSec.errors.some((e) => e.includes('น้ำหนักเป็น 0')));

  // 5. Missing rubricGuide entry
  const badRubric = getDefaultCriteriaTree2570('agri_food');
  badRubric.leaves[0].rubricGuide['0'] = '   ';
  const resRubric = validateCriteriaTree(badRubric);
  assert.equal(resRubric.valid, false);
  assert.ok(resRubric.errors.some((e) => e.includes('ระดับคะแนน')));

  // Base remains unmutated
  assert.equal(validateCriteriaTree(base).valid, true);
});

test('calculateCriteriaTreeScore computes exact 0..5 weighted total and ignores inactive leaves', () => {
  const tree = getDefaultCriteriaTree2570('energy_env_material_bcg');

  // All 5s in ROUND_1 => 100
  const all5 = getInitialLeafScoresForRound(tree, 'ROUND_1', 5);
  assert.equal(calculateCriteriaTreeScore(all5, tree, 'ROUND_1'), 100);

  // All 0s in ROUND_1 => 0
  const all0 = getInitialLeafScoresForRound(tree, 'ROUND_1', 0);
  assert.equal(calculateCriteriaTreeScore(all0, tree, 'ROUND_1'), 0);

  // Mixed scores + inactive 5.2 ignored in ROUND_1
  const scoresR1 = {
    '1.1': 4, // (4/5)*10 = 8
    '1.2': 3, // (3/5)*10 = 6
    '2.1': 5, // (5/5)*15 = 15
    '2.2': 4, // (4/5)*15 = 12
    '3.1': 2, // (2/5)*15 = 6
    '3.2': 5, // (5/5)*10 = 10
    '4.1': 3, // (3/5)*15 = 9
    '5.1': 4, // (4/5)*10 = 8
    '5.2': 5, // weight 0 in R1 -> ignored
  };
  assert.equal(calculateCriteriaTreeScore(scoresR1, tree, 'ROUND_1'), 74);

  // ROUND_3 activates 5.2 (weight 15) and adjusts 2.1 (10) & 4.1 (10) & 5.1 (5)
  const scoresR3 = { ...scoresR1, '5.2': 4 };
  // (4/5)*10 + (3/5)*10 + (5/5)*10 + (4/5)*15 + (2/5)*15 + (5/5)*10 + (3/5)*10 + (4/5)*5 + (4/5)*15
  // = 8 + 6 + 10 + 12 + 6 + 10 + 6 + 4 + 12 = 74
  assert.equal(calculateCriteriaTreeScore(scoresR3, tree, 'ROUND_3'), 74);
});

test('validateLeafScores checks completeness and integer 0..5 bounds per round', () => {
  const tree = getDefaultCriteriaTree2570('engineering_ai');
  const fullR1 = getInitialLeafScoresForRound(tree, 'ROUND_1', 3);
  assert.deepEqual(validateLeafScores(fullR1, tree, 'ROUND_1'), {
    valid: true,
    missingCodes: [],
    invalidCodes: [],
    answeredCount: 9,
    totalActiveCount: 9,
  });

  // Missing 5.2 in ROUND_3
  const checkR3 = validateLeafScores(fullR1, tree, 'ROUND_3');
  assert.equal(checkR3.valid, false);
  assert.deepEqual(checkR3.missingCodes, ['5.2']);
  assert.equal(checkR3.answeredCount, 9);
  assert.equal(checkR3.totalActiveCount, 10);

  // Non-integer or out-of-range
  const invalidScores = { ...fullR1, '1.1': 3.5, '1.2': 6 };
  const checkInvalid = validateLeafScores(invalidScores, tree, 'ROUND_1');
  assert.equal(checkInvalid.valid, false);
  assert.deepEqual(checkInvalid.invalidCodes, ['1.1', '1.2']);
});

test('calculateAggregateStats matches EAS sample SD (N-1) and trimmedMean (count >= 3)', () => {
  assert.deepEqual(calculateAggregateStats([]), {
    count: 0,
    mean: null,
    sd: null,
    trimmedMean: null,
    minScore: null,
    maxScore: null,
  });

  assert.deepEqual(calculateAggregateStats([85]), {
    count: 1,
    mean: 85,
    sd: 0,
    trimmedMean: null,
    minScore: 85,
    maxScore: 85,
  });

  // 2 judges: SD uses N-1, trimmedMean is null
  assert.deepEqual(calculateAggregateStats([80, 90]), {
    count: 2,
    mean: 85,
    sd: 7.07,
    trimmedMean: null,
    minScore: 80,
    maxScore: 90,
  });

  // 4 judges: [60, 80, 90, 95] -> mean = 81.25, sample SD = 15.48, trimmed = (80+90)/2 = 85
  assert.deepEqual(calculateAggregateStats([90, 60, 95, 80]), {
    count: 4,
    mean: 81.25,
    sd: 15.48,
    trimmedMean: 85,
    minScore: 60,
    maxScore: 95,
  });
});

test('assignTiedRanks assigns standard 1, 1, 3 competition ranking with isTied flags', () => {
  const ranked = assignTiedRanks([
    { trackingCode: 'A', avgScore: 85 },
    { trackingCode: 'B', avgScore: 92 },
    { trackingCode: 'C', avgScore: 92 },
    { trackingCode: 'D', avgScore: 78 },
    { trackingCode: 'E', avgScore: 78 },
    { trackingCode: 'F', avgScore: null },
  ]);

  assert.deepEqual(
    ranked.map((r) => ({ code: r.trackingCode, rank: r.rank, isTied: r.isTied })),
    [
      { code: 'B', rank: 1, isTied: true },
      { code: 'C', rank: 1, isTied: true },
      { code: 'A', rank: 3, isTied: false },
      { code: 'D', rank: 4, isTied: true },
      { code: 'E', rank: 4, isTied: true },
      { code: 'F', rank: null, isTied: false },
    ]
  );
});

test('resolveCategoryCriteriaTree falls back to 2570 defaults for >= 2570 and null for legacy < 2570', () => {
  assert.ok(resolveCategoryCriteriaTree({ code: 'health_medtech', criteriaTree: null }, 2570));
  assert.equal(resolveCategoryCriteriaTree({ code: 'health_medtech', criteriaTree: null }, 2569), null);
  assert.equal(
    getRoundWeightSums(DEFAULT_CRITERIA_TREES_2570.agri_food).ROUND_3,
    100
  );
  assert.equal(EVAL_ROUNDS.length, 3);
});

test('createNewSectionTemplate and createNewLeafTemplate generate unique sequential codes', () => {
  const tree = getDefaultCriteriaTree2570('agri_food');
  const nextSec = createNewSectionTemplate(tree.sections);
  assert.equal(nextSec.code, '6');
  assert.equal(nextSec.isLeaf, false);
  assert.equal(nextSec.weight, 0);

  const nextLeaf = createNewLeafTemplate('1', tree.leaves);
  assert.equal(nextLeaf.code, '1.3');
  assert.equal(nextLeaf.parentCode, '1');
  assert.equal(nextLeaf.isLeaf, true);
});

test('all criteriaTree files, components, and seed data contain zero forbidden royal-trophy terms, banned Lucide icons, or dark-only hud-num', () => {
  const filesToScan = [
    'criteriaTreeUtils.js',
    'PublicCriteriaExplorer.jsx',
    'AdminCriteriaTreeEditor.jsx',
    'JudgeScoringPanel.jsx',
    'JudgingLeaderboardPanel.jsx',
  ];
  const bannedLucide = [
    'Rocket',
    'Crown',
    'Sparkles',
    'Megaphone',
    'Zap',
    'ClipboardList',
    'Trophy',
    'Medal',
    'Award',
    'GraduationCap',
    'Box',
  ];
  for (const fileName of filesToScan) {
    const content = fs.readFileSync(path.join(__dirname, fileName), 'utf8');
    assert.deepEqual(
      findForbiddenRoyalTrophyTerms(content),
      [],
      `Expected zero forbidden royal-trophy terms in ${fileName}`
    );
    if (fileName.endsWith('.jsx')) {
      assert.equal(
        /\bhud-num\b/.test(content),
        false,
        `Expected ${fileName} to avoid dark-only .hud-num class`
      );
      const lucideMatch = content.match(/import\s*\{([\s\S]*?)\}\s*from\s*'lucide-react';/);
      if (lucideMatch) {
        const imported = lucideMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
        for (const icon of bannedLucide) {
          assert.equal(
            imported.includes(icon),
            false,
            `Banned Lucide icon ${icon} imported in ${fileName}`
          );
        }
      }
    }
  }
  assert.deepEqual(findForbiddenRoyalTrophyTerms(JSON.stringify(DEFAULT_CRITERIA_TREES_2570)), []);
});

test('PublicCriteriaExplorer stays high-level for applicants (no rubric, 0-5, sub-items, or round names)', () => {
  const publicSource = fs.readFileSync(
    path.join(__dirname, 'PublicCriteriaExplorer.jsx'),
    'utf8'
  );
  const forbiddenPublicPatterns = [
    /รูบริก/,
    /0–5/,
    /0-5/,
    /ข้อย่อย/,
    /Leaf Criteria/,
    /รอบที่\s*1/,
    /รอบ\s*1/,
    /รอบ\s*3/,
    /ร1–2/,
    /ร3/,
    /มาตรฐาน\s*EAS/,
  ];
  for (const pattern of forbiddenPublicPatterns) {
    assert.equal(
      pattern.test(publicSource),
      false,
      `PublicCriteriaExplorer.jsx must not expose ${pattern}`
    );
  }
});

test('PublicCriteriaExplorer, AdminCriteriaTreeEditor, JudgeScoringPanel, and JudgingLeaderboardPanel uphold craft floor and a11y contracts', () => {
  const publicSrc = fs.readFileSync(path.join(__dirname, 'PublicCriteriaExplorer.jsx'), 'utf8');
  assert.doesNotMatch(publicSrc, /eas-guidelines-kicker/);
  assert.doesNotMatch(publicSrc, /เต็ม \{catTotal\}%/);
  assert.match(publicSrc, /CATEGORY_OVERVIEW_ALIAS/);
  assert.match(publicSrc, /role="tabpanel"/);
  assert.match(publicSrc, /aria-controls=/);
  assert.match(publicSrc, /aria-labelledby=/);
  assert.match(publicSrc, /<caption/);
  assert.match(publicSrc, /scope="col"/);
  assert.doesNotMatch(publicSrc, /minHeight:\s*'42px'/);

  const adminSrc = fs.readFileSync(path.join(__dirname, 'AdminCriteriaTreeEditor.jsx'), 'utf8');
  assert.match(adminSrc, /_uid/);
  assert.match(adminSrc, /EditorialSelect/);
  assert.match(adminSrc, /ยังไม่ได้บันทึก/);
  assert.match(adminSrc, /pendingSwitchCode/);
  assert.match(adminSrc, /confirmDeleteTarget/);
  assert.doesNotMatch(adminSrc, /minWidth:\s*'220px'/);
  assert.doesNotMatch(adminSrc, /width:\s*'160px'/);

  const judgeSrc = fs.readFileSync(path.join(__dirname, 'JudgeScoringPanel.jsx'), 'utf8');
  assert.match(judgeSrc, /position:\s*'sticky'/);
  assert.match(judgeSrc, /role="radiogroup"/);
  assert.match(judgeSrc, /role="radio"/);
  assert.match(judgeSrc, /aria-checked=/);
  assert.match(judgeSrc, /missingLeafCodes/);
  assert.match(judgeSrc, /showValidation/);
  assert.match(judgeSrc, /คะแนนถ่วงน้ำหนัก =/);

  const lbSrc = fs.readFileSync(path.join(__dirname, 'JudgingLeaderboardPanel.jsx'), 'utf8');
  assert.match(lbSrc, /buildRoundOneQuotas/);
  assert.doesNotMatch(lbSrc, /60 ทีม/);
  assert.match(lbSrc, /scope="col"/);
  assert.match(lbSrc, /Tie-Break/);
  assert.doesNotMatch(lbSrc, /below_higher_education/);
  assert.doesNotMatch(lbSrc, /ในรอบ \{ROUND_META/);
  assert.match(lbSrc, /perTierRankMap/);
  assert.match(lbSrc, /hasRank && !isWithinCutoff/);
});

test('PublicCriteriaExplorer matrix row titles match 5 official 2570 sections and displays change disclaimer', () => {
  const publicSrc = fs.readFileSync(path.join(__dirname, 'PublicCriteriaExplorer.jsx'), 'utf8');
  assert.match(publicSrc, /'1':\s*'ความคิดสร้างสรรค์ ความใหม่ และโจทย์ปัญหา'/);
  assert.match(publicSrc, /'2':\s*'ความสมบูรณ์ของต้นแบบ หลักวิชาการ ความปลอดภัย และผลทดสอบ'/);
  assert.match(publicSrc, /'3':\s*'การนำไปใช้จริงและผลกระทบที่วัดผลได้'/);
  assert.match(publicSrc, /'4':\s*'ศักยภาพการต่อยอดเชิงพาณิชย์ สังคม และความยั่งยืน'/);
  assert.match(publicSrc, /'5':\s*'เอกสาร สื่อประกอบ และการนำเสนอ'/);
  assert.doesNotMatch(publicSrc, /คุณภาพชิ้นงานต้นแบบ ความปลอดภัย มาตรฐาน และผลทดสอบ/);
  assert.match(publicSrc, /CRITERIA_CHANGE_DISCLAIMER_TH/);
  assert.match(publicSrc, /อาจมีการเปลี่ยนแปลงได้ตามความเหมาะสมของคณะกรรมการจัดการประกวด/);
  assert.match(publicSrc, /eas-criteria-disclaimer/);
  assert.match(publicSrc, /role="note"/);
});
