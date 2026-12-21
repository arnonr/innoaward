import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createInitialSubmissionForm,
  validateSubmissionStep,
  buildSubmissionApiPayload,
  normalizeStatusDossier,
  formatCitizenIdInput,
  hydrateSubmissionFormFromServer,
  normalizeDraftSubmission,
  getScreeningSummaryBadges,
  isSubmissionDeadlinePassed,
  MAX_PROJECTS_PER_ACCOUNT,
  MAX_TEAM_MEMBERS,
  MEMBER_STATUS_OPTIONS,
  MEMBER_STATUS_LABELS_TH,
  DEVELOPMENT_STATUS_OPTIONS,
  PRIOR_AWARD_OPTIONS,
  PROTOTYPE_STAGE_OPTIONS,
  TARGET_USER_OPTIONS,
  IP_STATUS_OPTIONS,
  IP_TYPE_OPTIONS,
  DEFAULT_RUBRIC_CRITERIA,
  RUBRIC_SCORE_LEVELS,
  calculateWeightedRubricScore,
  validateRubricWeights,
  formatCategoryOptionLabel,
  DEFAULT_COMPETITION_LEVELS_2570,
  KMUTNB_TROPHY_SHORT_TH_2570,
  CATEGORY_LABELS_TH,
  LEVEL_LABELS_TH,
  FALLBACK_WINNERS_2569,
  validateVideoUrl,
  isValidEmailFormat,
  isValidThaiPhone
} from './submissionDossierUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('formatCitizenIdInput formats 13 Thai digits as X-XXXX-XXXXX-XX-X and preserves passport strings', () => {
  assert.equal(formatCitizenIdInput('1100100234567'), '1-1001-00234-56-7');
  assert.equal(formatCitizenIdInput('AA1234567'), 'AA1234567');
});

test('validateSubmissionStep requires Proposal PDF, Video, and Image on final submit but allows empty Poster and Presentation', () => {
  const form = {
    ...createInitialSubmissionForm(),
    titleTh: 'เครื่องควบคุมการเชื่อมท่อ HDPE',
    teamName: 'เขาชื่ออะไร',
    affiliation: 'คณะครุศาสตร์อุตสาหกรรม มจพ.',
    abstractTh: 'รายละเอียดผลงานครบถ้วน',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'FIELD_TESTED',
    targetUsers: ['PRIVATE_INDUSTRY'],
    ipStatus: 'NONE',
    members: [{ fullName: 'อ.สมมติ นวัตกรรม', role: 'หัวหน้าทีม', memberStatus: 'FACULTY', idCard: '5-1601-00000-00-1' }],
    primaryCoordinator: {
      name: 'อ.สมมติ นวัตกรรม',
      idCard: '5-1601-00000-00-1',
      phone: '02-555-2000',
      email: 'fte-contact@kmutnb.ac.th'
    },
    proposalPdfUrl: 'https://drive.google.com/proposal.pdf',
    videoUrl: 'https://youtube.com/watch?v=123',
    coverImage: '/hdpe-poster.jpg',
    posterUrl: '',
    presentationUrl: '',
    hasPrototypeConfirmed: true,
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true
  };
  assert.equal(validateSubmissionStep(form, 1, false), '');
  assert.equal(validateSubmissionStep(form, 2, false), '');
  assert.equal(validateSubmissionStep(form, 3, false), '');
  const payload = buildSubmissionApiPayload(form, false);
  assert.equal(payload.isDraft, false);
  assert.equal(payload.members.length, 1);
  assert.equal(payload.members[0].memberStatus, 'FACULTY');
  assert.equal(payload.primaryCoordinator.email, 'fte-contact@kmutnb.ac.th');
});

test('normalizeStatusDossier produces complete 3-round, coordinator, member, and 5-artifact structure for KMUTNB-2569-0001..0006 fallback', () => {
  const dossier2 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0002' });
  assert.equal(dossier2.teamName, 'เขาชื่ออะไร');
  assert.equal(dossier2.rounds.round1.status, 'PASSED');
  assert.equal(dossier2.rounds.round2.status, 'PASSED');
  assert.equal(dossier2.rounds.round3.status, 'PASSED');
  assert.equal(dossier2.rounds.round3.result, 'รางวัลรองชนะเลิศอันดับ 1');
  assert.equal(dossier2.primaryCoordinator.name, 'ผู้ประสานงานโครงการ คณะครุศาสตร์อุตสาหกรรม มจพ.');
  assert.equal(dossier2.primaryCoordinator.idCard, '5-1601-XXXXX-XX-X');

  const dossier3 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0003' });
  assert.equal(dossier3.teamName, 'Lucyne Innovia Lab');
  assert.equal(dossier3.category, 'food_agriculture');
  assert.equal(dossier3.artifacts.imageUrl, '/growell-poster.jpg');

  const dossier4 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0004' });
  assert.equal(dossier4.teamName, 'ROAD AI');
  assert.equal(dossier4.category, 'social_economy');
  assert.equal(dossier4.educationLevel, 'below_higher');

  const dossier5 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0005' });
  assert.equal(dossier5.teamName, 'GeoWeld');
  assert.equal(dossier5.category, 'material');
  assert.equal(dossier5.educationLevel, 'higher_and_above');

  const dossier6 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0006' });
  assert.equal(dossier6.teamName, 'CLARA');
  assert.equal(dossier6.category, 'medical_device');
  assert.equal(dossier6.educationLevel, 'below_higher');
  assert.equal(dossier6.rounds.round3.result, 'รางวัลชมเชย');
});

test('buildSubmissionApiPayload preserves existing submission id and MAX_PROJECTS_PER_ACCOUNT is 2', () => {
  assert.equal(MAX_PROJECTS_PER_ACCOUNT, 2);
  const form = {
    ...createInitialSubmissionForm(),
    id: 'sub-existing-01',
    titleTh: 'โครงการทดสอบแก้ไข',
    teamName: 'ทีมทดสอบ',
    category: 'medical_device',
    educationLevel: 'higher_and_above'
  };
  const payload = buildSubmissionApiPayload(form, true, 'user-01');
  assert.equal(payload.id, 'sub-existing-01');
  assert.equal(payload.isDraft, true);
  assert.equal(payload.userId, 'user-01');
});

test('hydrateSubmissionFormFromServer maps server submission record back into editable 3-step subForm', () => {
  const serverRecord = {
    id: 'sub-999',
    trackingCode: 'KMUTNB-2570-0099',
    status: 'SUBMITTED',
    titleTh: 'ระบบตรวจสอบรอยร้าวคอนกรีต',
    titleEn: 'Concrete Crack Inspector',
    category: { code: 'social_economy' },
    educationLevel: { code: 'below_higher' },
    teamName: 'ROAD AI',
    affiliation: 'โรงเรียนเตรียมวิศวกรรมศาสตร์ ไทย-เยอรมัน',
    advisorName: 'อ.สมชาย ที่ปรึกษา',
    abstractTh: 'บทคัดย่อระบบตรวจสอบรอยร้าว',
    members: [
      { fullName: 'นายเอก นวัตกรรม', role: 'หัวหน้าทีม', idCard: '1100100234567' },
      { fullName: 'นางสาวโท วิจัย', role: 'สมาชิก', idCard: '2100100234568' }
    ],
    primaryCoordinator: {
      name: 'นายเอก นวัตกรรม',
      idCard: '1-1001-00234-56-7',
      phone: '081-111-2222',
      email: 'aek@kmutnb.ac.th'
    },
    secondaryCoordinator: {
      name: 'อ.สมชาย ที่ปรึกษา',
      idCard: '',
      phone: '089-333-4444',
      email: 'somchai@kmutnb.ac.th'
    },
    artifacts: {
      proposalPdfUrl: 'https://drive.google.com/prop.pdf',
      videoUrl: 'https://youtube.com/watch?v=abc',
      posterUrl: 'https://drive.google.com/poster.pdf',
      imageUrl: '/road-ai-poster.jpg',
      presentationUrl: 'https://drive.google.com/slides.pdf'
    }
  };

  const hydrated = hydrateSubmissionFormFromServer(serverRecord);
  assert.equal(hydrated.id, 'sub-999');
  assert.equal(hydrated.trackingCode, 'KMUTNB-2570-0099');
  assert.equal(hydrated.status, 'SUBMITTED');
  assert.equal(hydrated.category, 'social_economy');
  assert.equal(hydrated.educationLevel, 'below_higher');
  assert.equal(hydrated.members.length, 2);
  assert.equal(hydrated.members[0].idCard, '1-1001-00234-56-7');
  assert.equal(hydrated.primaryCoordinator.email, 'aek@kmutnb.ac.th');
  assert.equal(hydrated.proposalPdfUrl, 'https://drive.google.com/prop.pdf');
  assert.equal(hydrated.posterUrl, 'https://drive.google.com/poster.pdf');
  assert.equal(hydrated.presentationUrl, 'https://drive.google.com/slides.pdf');
  assert.equal(hydrated.coverImage, '/road-ai-poster.jpg');
});

test('isSubmissionDeadlinePassed compares current timestamp against deadline ISO accurately', () => {
  const deadline = '2027-02-28T23:59:59+07:00';
  assert.equal(isSubmissionDeadlinePassed(deadline, Date.parse('2027-02-28T12:00:00+07:00')), false);
  assert.equal(isSubmissionDeadlinePassed(deadline, Date.parse('2027-03-01T00:00:01+07:00')), true);
});

test('normalizeStatusDossier preserves id, userId, and canEditArtifacts for owner-gated editing', () => {
  const pubDossier = normalizeStatusDossier({
    id: 'sub-777',
    userId: 'user-owner-1',
    trackingCode: 'KMUTNB-2570-0077',
    canEditArtifacts: false
  });
  assert.equal(pubDossier.id, 'sub-777');
  assert.equal(pubDossier.userId, 'user-owner-1');
  assert.equal(pubDossier.canEditArtifacts, false);

  const redactedPubDossier = normalizeStatusDossier({
    id: 'sub-778',
    trackingCode: 'KMUTNB-2570-0078',
    canEditArtifacts: false,
    feedback: '',
  });
  assert.equal(redactedPubDossier.feedback, '');

  const ownerDossier = normalizeStatusDossier({
    id: 'sub-777',
    userId: 'user-owner-1',
    trackingCode: 'KMUTNB-2570-0077',
    canEditArtifacts: true
  });
  assert.equal(ownerDossier.canEditArtifacts, true);
});

test('App.jsx integrates email/password login verification, 2-project contestant workspace, dynamic deadline from /api/config, and view-only public status lookup', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /hydrateSubmissionFormFromServer/);
  assert.match(appSrc, /isSubmissionDeadlinePassed/);
  assert.match(appSrc, /MAX_PROJECTS_PER_ACCOUNT/);
  assert.match(appSrc, /\/submissions\/my/);
  assert.match(appSrc, /ผลงานของฉัน/);
  assert.match(appSrc, /เข้าสู่ระบบด้วยอีเมลเพื่อแก้ไขข้อมูล/);
  assert.match(appSrc, /localStorage\.removeItem\('kmutnb_draft_submission'\)/);
  assert.match(appSrc, /<fieldset\s+disabled=\{deadlinePassed && user\?\.role !== 'ADMIN'\}/);
});

test('calculateWeightedRubricScore and validateRubricWeights compute weighted 1..5 scores out of 100 and validate weights sum to 100%', () => {
  assert.equal(Array.isArray(DEFAULT_RUBRIC_CRITERIA), true);
  assert.equal(DEFAULT_RUBRIC_CRITERIA.length, 5);
  assert.equal(RUBRIC_SCORE_LEVELS.length, 5);

  const allFives = {
    creativity: 5,
    prototype: 5,
    impact: 5,
    sustainability: 5,
    presentation: 5
  };
  assert.equal(calculateWeightedRubricScore(allFives, DEFAULT_RUBRIC_CRITERIA), 100);

  const allOnes = {
    creativity: 1,
    prototype: 1,
    impact: 1,
    sustainability: 1,
    presentation: 1
  };
  assert.equal(calculateWeightedRubricScore(allOnes, DEFAULT_RUBRIC_CRITERIA), 20);

  const mixed = {
    creativity: 5,
    prototype: 4,
    impact: 4,
    sustainability: 4,
    presentation: 5
  };
  assert.equal(calculateWeightedRubricScore(mixed, DEFAULT_RUBRIC_CRITERIA), 88);

  assert.equal(validateRubricWeights(DEFAULT_RUBRIC_CRITERIA), '');
  assert.match(
    validateRubricWeights([
      { id: 'c1', titleTh: 'เกณฑ์ที่ 1', weight: 60 },
      { id: 'c2', titleTh: 'เกณฑ์ที่ 2', weight: 30 }
    ]),
    /100%/
  );
});

test('App.jsx integrates Judge & Admin Workspace modal, weighted 1-5 rubric evaluation, dynamic categories, judge category assignment, result publishing, and multi-year setup', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /calculateWeightedRubricScore/);
  assert.match(appSrc, /validateRubricWeights/);
  assert.match(appSrc, /\/judging\/submissions/);
  assert.match(appSrc, /\/judging\/judges/);
  assert.match(appSrc, /\/judging\/publish-results/);
  assert.match(appSrc, /\/config\/rubric/);
  assert.match(appSrc, /\/config\/categories/);
  assert.match(appSrc, /\/config\/years/);
  assert.match(appSrc, /dynamicCategories/);
  assert.match(appSrc, /ส่ง POSTER แล้ว/);
  assert.match(appSrc, /sub\.myEvaluations\?\.\[targetRound\]/);
  assert.match(appSrc, /stage:\s*publishRoundForm\.round/);
  assert.match(appSrc, /categories:\s*nextCodes/);
  assert.match(appSrc, /sub\.roundSummaries\?\.\[activeSummaryRound\]/);
  assert.match(appSrc, /data\?\.rubricConfig/);
  const judgeScoringPanelPath = path.resolve(__dirname, './JudgeScoringPanel.jsx');
  const judgeScoringPanelSrc = fs.readFileSync(judgeScoringPanelPath, 'utf8');
  assert.match(appSrc, /JudgeScoringPanel/);
  assert.match(judgeScoringPanelSrc, /lvl\.label \|\| lvl\.labelTh/);
  assert.match(appSrc, /descriptionTh:\s*newCategoryForm\.description/);
  assert.match(appSrc, /formatCategoryOptionLabel/);
  assert.match(appSrc, /portalTab === 'submission'\s*\?\s*'860px'/);
});

test('formatCategoryOptionLabel avoids duplicating English name when nameTh already contains parentheses or English prefix', () => {
  assert.equal(
    formatCategoryOptionLabel({
      code: 'energy_environment',
      nameTh: 'Energy & Environment (พลังงานและสิ่งแวดล้อม)',
      nameEn: 'Energy & Environment'
    }),
    'Energy & Environment (พลังงานและสิ่งแวดล้อม)'
  );
  assert.equal(
    formatCategoryOptionLabel({
      code: 'energy_environment',
      nameTh: 'พลังงานและสิ่งแวดล้อม',
      nameEn: 'Energy & Environment'
    }),
    'พลังงานและสิ่งแวดล้อม (Energy & Environment)'
  );
  assert.equal(
    formatCategoryOptionLabel({
      code: 'ai_robotics',
      nameTh: 'ปัญญาประดิษฐ์และหุ่นยนต์อัตโนมัติ',
      nameEn: ''
    }),
    'ปัญญาประดิษฐ์และหุ่นยนต์อัตโนมัติ'
  );
});

test('App.jsx integrates ArtifactUploadField across all 5 submission artifact slots and Round 2 late-upload form', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /import ArtifactUploadField from '\.\/components\/ArtifactUploadField'/);
  assert.match(appSrc, /resolveServerUploadUrl/);
  assert.match(appSrc, /slot="proposal"/);
  assert.match(appSrc, /slot="video"/);
  assert.match(appSrc, /slot="image"/);
  assert.match(appSrc, /slot="poster"/);
  assert.match(appSrc, /slot="presentation"/);
});

test('DEFAULT_COMPETITION_LEVELS_2570 defines 3 tiers summing to 255,000 THB with Royal Trophy only on general_public and KMUTNB Trophy on student tiers', () => {
  assert.equal(Array.isArray(DEFAULT_COMPETITION_LEVELS_2570), true);
  assert.equal(DEFAULT_COMPETITION_LEVELS_2570.length, 3);

  const codes = DEFAULT_COMPETITION_LEVELS_2570.map((lvl) => lvl.code);
  assert.deepEqual(codes, ['general_public', 'higher_education', 'below_higher']);

  const totalPool = DEFAULT_COMPETITION_LEVELS_2570.reduce(
    (sum, lvl) => sum + lvl.totalPrizeAmount,
    0
  );
  assert.equal(totalPool, 255000);

  const generalPublic = DEFAULT_COMPETITION_LEVELS_2570.find((l) => l.code === 'general_public');
  const higherEdu = DEFAULT_COMPETITION_LEVELS_2570.find((l) => l.code === 'higher_education');
  const belowHigher = DEFAULT_COMPETITION_LEVELS_2570.find((l) => l.code === 'below_higher');

  assert.equal(generalPublic.isRoyalTrophy, true);
  assert.equal(generalPublic.totalPrizeAmount, 105000);
  assert.equal(generalPublic.requiresPrototype, true);
  assert.equal(generalPublic.trophyTitleTh, 'ถ้วยรางวัลเกียรติยศ');
  assert.equal(generalPublic.trophyShortTh, 'ถ้วยรางวัลเกียรติยศ');
  assert.equal(generalPublic.prizeBreakdown[0].honorTextTh, 'ถ้วยรางวัลเกียรติยศ + เกียรติบัตร');

  assert.equal(higherEdu.isRoyalTrophy, false);
  assert.equal(higherEdu.totalPrizeAmount, 75000);
  assert.equal(higherEdu.requiresPrototype, true);
  assert.equal(higherEdu.trophyShortTh, 'ถ้วยรางวัล มจพ.');

  assert.equal(belowHigher.isRoyalTrophy, false);
  assert.equal(belowHigher.totalPrizeAmount, 75000);
  assert.equal(belowHigher.requiresPrototype, true);
  assert.equal(belowHigher.trophyShortTh, 'ถ้วยรางวัล มจพ.');

  // Verify both 2570 and 2569 codes exist in label dictionaries
  for (const code of [
    'agri_food',
    'health_medtech',
    'engineering_ai',
    'energy_env_material_bcg',
    'quality_of_life_soft_power',
    'energy_environment',
    'food_agriculture',
    'social_economy',
    'medical_device',
    'material',
    'others'
  ]) {
    assert.equal(typeof CATEGORY_LABELS_TH[code], 'string');
    assert.ok(CATEGORY_LABELS_TH[code].length > 0);
  }

  for (const code of ['general_public', 'higher_education', 'below_higher', 'higher_and_above']) {
    assert.equal(typeof LEVEL_LABELS_TH[code], 'string');
    assert.ok(LEVEL_LABELS_TH[code].length > 0);
  }

  // Historical 2569 fallback dossiers preserve exact historical labels
  const d1 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0001' });
  const d4 = normalizeStatusDossier({ trackingCode: 'KMUTNB-2569-0004' });
  assert.equal(d1.educationLevel, 'higher_and_above');
  assert.equal(d1.educationLevelNameTh, 'ระดับอุดมศึกษาและบุคคลทั่วไป');
  assert.equal(d4.educationLevel, 'below_higher');
  assert.equal(d4.educationLevelNameTh, 'ระดับต่ำกว่าอุดมศึกษา');
});

test('createInitialSubmissionForm, validateSubmissionStep, buildSubmissionApiPayload, and hydrateSubmissionFormFromServer enforce 2570 defaults and prototype confirmation without blocking drafts', () => {
  const initial = createInitialSubmissionForm();
  assert.equal(initial.category, 'agri_food');
  assert.equal(initial.educationLevel, 'general_public');
  assert.equal(initial.hasPrototypeConfirmed, false);

  const baseCompleteStep3 = {
    ...initial,
    titleTh: 'หุ่นยนต์ตรวจสอบแผงโซลาร์เซลล์อัตโนมัติ',
    teamName: 'SolarBot',
    affiliation: 'คณะวิศวกรรมศาสตร์ มจพ.',
    abstractTh: 'รายละเอียดการพัฒนาต้นแบบครบถ้วน',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'LAB_SIMULATED',
    targetUsers: ['PRIVATE_INDUSTRY'],
    ipStatus: 'NONE',
    members: [{ fullName: 'นายนวัต กรรม', role: 'หัวหน้าทีม', memberStatus: 'STUDENT', idCard: '1-1001-00001-00-1' }],
    primaryCoordinator: {
      name: 'นายนวัต กรรม',
      idCard: '1-1001-00001-00-1',
      phone: '081-222-3333',
      email: 'nawat@kmutnb.ac.th'
    },
    proposalPdfUrl: 'https://drive.google.com/proposal.pdf',
    videoUrl: 'https://youtube.com/watch?v=demo',
    coverImage: '/domain-engineering.jpg',
    hasPrototypeConfirmed: false,
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true
  };

  // Final submit on step 3 must fail with Prototype message when unchecked
  const errUnchecked = validateSubmissionStep(baseCompleteStep3, 3, false);
  assert.match(errUnchecked, /Prototype/);

  // Full validation (!step) on final submit also fails when unchecked
  assert.match(validateSubmissionStep(baseCompleteStep3, undefined, false), /Prototype/);

  // Draft save is NEVER blocked when hasPrototypeConfirmed is false (Review Focus #1)
  assert.equal(
    validateSubmissionStep({ titleTh: 'ร่างโครงการ', hasPrototypeConfirmed: false }, 3, true),
    ''
  );

  // Final submit passes once hasPrototypeConfirmed is true
  const checkedForm = { ...baseCompleteStep3, hasPrototypeConfirmed: true };
  assert.equal(validateSubmissionStep(checkedForm, 3, false), '');

  const payloadUnchecked = buildSubmissionApiPayload(baseCompleteStep3, true, 'user-1');
  assert.equal(payloadUnchecked.hasPrototypeConfirmed, false);

  const payloadChecked = buildSubmissionApiPayload(checkedForm, false, 'user-1');
  assert.equal(payloadChecked.hasPrototypeConfirmed, true);

  // Review Focus #2: hydrateSubmissionFormFromServer sets hasPrototypeConfirmed from status when omitted
  const hydratedSubmitted = hydrateSubmissionFormFromServer({
    id: 'sub-2570-1',
    status: 'SUBMITTED',
    titleTh: 'โครงการส่งแล้ว'
  });
  assert.equal(hydratedSubmitted.hasPrototypeConfirmed, true);

  const hydratedDraft = hydrateSubmissionFormFromServer({
    id: 'sub-2570-2',
    status: 'DRAFT',
    titleTh: 'โครงการร่าง'
  });
  assert.equal(hydratedDraft.hasPrototypeConfirmed, false);

  const hydratedExplicitFalse = hydrateSubmissionFormFromServer({
    id: 'sub-2570-3',
    status: 'SUBMITTED',
    hasPrototypeConfirmed: false,
    titleTh: 'โครงการระบุชัดเจน'
  });
  assert.equal(hydratedExplicitFalse.hasPrototypeConfirmed, false);
});

test('App.jsx integrates 3-tier dynamicLevels, 255,000 THB prize pool, Step 3 prototype checkbox, /config/levels admin setup, trophy-aware champion awarding, and removes auto-injected others category', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /DEFAULT_COMPETITION_LEVELS_2570/);
  assert.match(appSrc, /dynamicLevels/);
  assert.match(appSrc, /hasPrototypeConfirmed/);
  assert.match(appSrc, /\/config\/levels/);
  assert.match(appSrc, /isRoyalTrophy/);
  assert.match(appSrc, /ถ้วยรางวัล มจพ\./);
  assert.doesNotMatch(appSrc, /normalizedCats\.some\(\s*\(?c\)?\s*=>\s*c\.code\s*===\s*'others'\s*\)/);
});

test('normalizeStatusDossier unwraps raw Prisma category/educationLevel objects, preserves isRoyalTrophy/trophyShortTh, and uses KMUTNB_TROPHY_SHORT_TH_2570 fallback', () => {
  assert.equal(KMUTNB_TROPHY_SHORT_TH_2570, 'ถ้วยรางวัล มจพ.');

  const rawPostSubmissionGeneralPublic = {
    id: 'sub-post-2570-gp',
    trackingCode: 'KMUTNB-2570-0101',
    status: 'SUBMITTED',
    titleTh: 'ระบบโดรนเกษตรอัจฉริยะ',
    teamName: 'AgriSky',
    affiliation: 'บริษัท นวัตกรรมไทย จำกัด',
    category: {
      id: 'c1',
      code: 'agri_food',
      nameTh: 'ด้านการเกษตรและอุตสาหกรรมอาหาร',
      nameEn: 'Agriculture & Food Industry'
    },
    competitionYearCategory: {
      id: 'cyc1',
      customNameTh: 'ด้านการเกษตรและอุตสาหกรรมอาหาร'
    },
    educationLevel: {
      id: 'l1',
      code: 'general_public',
      nameTh: 'บุคคลทั่วไป'
    },
    competitionYearLevel: {
      id: 'cyl1',
      isRoyalTrophy: true,
      trophyShortTh: 'ถ้วยพระราชทานฯ',
      customNameTh: 'บุคคลทั่วไป'
    },
    competitionYear: {
      id: 'cy2570',
      year: 2570
    }
  };

  const gpDossier = normalizeStatusDossier(rawPostSubmissionGeneralPublic);
  assert.equal(typeof gpDossier.category, 'string');
  assert.equal(gpDossier.category, 'agri_food');
  assert.equal(typeof gpDossier.categoryNameTh, 'string');
  assert.equal(gpDossier.categoryNameTh, 'ด้านการเกษตรและอุตสาหกรรมอาหาร');
  assert.equal(typeof gpDossier.educationLevel, 'string');
  assert.equal(gpDossier.educationLevel, 'general_public');
  assert.equal(typeof gpDossier.educationLevelNameTh, 'string');
  assert.equal(gpDossier.educationLevelNameTh, 'บุคคลทั่วไป');
  assert.equal(gpDossier.isRoyalTrophy, true);
  assert.equal(gpDossier.trophyShortTh, 'ถ้วยพระราชทานฯ');
  assert.equal(gpDossier.year, 2570);

  const rawPostSubmissionStudentTier = {
    id: 'sub-post-2570-he',
    trackingCode: 'KMUTNB-2570-0102',
    status: 'SUBMITTED',
    titleTh: 'หุ่นยนต์คัดแยกเวชภัณฑ์',
    teamName: 'MedBot KMUTNB',
    category: {
      id: 'c2',
      code: 'custom_biotech',
      nameTh: 'เทคโนโลยีชีวภาพขั้นสูง'
    },
    educationLevel: {
      id: 'l2',
      code: 'higher_education',
      nameTh: 'อุดมศึกษา'
    },
    competitionYearLevel: {
      id: 'cyl2',
      isRoyalTrophy: false,
      trophyShortTh: '   ',
      customNameTh: 'อุดมศึกษา'
    },
    competitionYear: {
      id: 'cy2570',
      year: 2570
    }
  };

  const heDossier = normalizeStatusDossier(rawPostSubmissionStudentTier);
  assert.equal(typeof heDossier.category, 'string');
  assert.equal(heDossier.category, 'custom_biotech');
  assert.equal(typeof heDossier.categoryNameTh, 'string');
  assert.equal(heDossier.categoryNameTh, 'เทคโนโลยีชีวภาพขั้นสูง');
  assert.equal(typeof heDossier.educationLevel, 'string');
  assert.equal(heDossier.educationLevel, 'higher_education');
  assert.equal(typeof heDossier.educationLevelNameTh, 'string');
  assert.equal(heDossier.educationLevelNameTh, 'อุดมศึกษา');
  assert.equal(heDossier.isRoyalTrophy, false);
  assert.equal(heDossier.trophyShortTh, 'ถ้วยรางวัล มจพ.');
});

test('validateSubmissionStep honors options.requiresPrototype === false on Step 3 while enforcing Prototype gate by default', () => {
  const formWithoutPrototypeTick = {
    ...createInitialSubmissionForm(),
    titleTh: 'โครงการแนวคิดนวัตกรรมชุมชน',
    teamName: 'OpenIdea',
    affiliation: 'โรงเรียนสาธิต',
    abstractTh: 'รายละเอียดครบถ้วนทุกช่อง',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'LAB_SIMULATED',
    targetUsers: ['COMMUNITY_SOCIAL'],
    ipStatus: 'NONE',
    members: [{ fullName: 'นายต้นกล้า คิดดี', role: 'หัวหน้าทีม', memberStatus: 'STUDENT', idCard: '1-1001-00001-00-1' }],
    primaryCoordinator: {
      name: 'นายต้นกล้า คิดดี',
      idCard: '1-1001-00001-00-1',
      phone: '081-222-3333',
      email: 'tonkla@example.com'
    },
    proposalPdfUrl: 'https://drive.google.com/proposal.pdf',
    videoUrl: 'https://youtube.com/watch?v=demo',
    coverImage: '/domain-engineering.jpg',
    hasPrototypeConfirmed: false,
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true
  };

  // Default (omitted options) and explicit requiresPrototype: true still block final submit
  assert.match(validateSubmissionStep(formWithoutPrototypeTick, 3, false), /Prototype/);
  assert.match(
    validateSubmissionStep(formWithoutPrototypeTick, 3, false, { requiresPrototype: true }),
    /Prototype/
  );

  // When tier sets requiresPrototype: false, Step 3 and full-form validation pass without checkbox
  assert.equal(
    validateSubmissionStep(formWithoutPrototypeTick, 3, false, { requiresPrototype: false }),
    ''
  );
  assert.equal(
    validateSubmissionStep(formWithoutPrototypeTick, 0, false, { requiresPrototype: false }),
    ''
  );
});

test('App.jsx isolates public active-year config from Judge/Admin selectedJudgeYear, honors dynamic winner names/trophies, and supports tier requiresPrototype/0-THB/rollover', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  // Critical #2: Public vs Judge/Admin year state isolation & upload year safety
  assert.match(appSrc, /activeCompetitionYear/);
  assert.match(appSrc, /judgeDynamicCategories/);
  assert.match(appSrc, /judgeDynamicLevels/);
  assert.match(appSrc, /judgeTotalPrizePool/);
  assert.match(appSrc, /y\.isCurrent\s*\|\|\s*y\.isActive/);
  assert.doesNotMatch(appSrc, /year=\{selectedJudgeYear/);

  // Important #3: Winner dynamic category/level names and <= 2569 Royal Trophy fallback
  assert.match(appSrc, /Number\(w\.year\)\s*<=\s*2569/);
  assert.match(appSrc, /w\.categoryNameTh/);
  assert.match(appSrc, /w\.educationLevelNameTh/);

  // Important #4: totalAwardCount state, requiresPrototype option, and 0-THB safe parsing
  assert.match(appSrc, /totalAwardCount/);
  assert.doesNotMatch(appSrc, /dynamicLevels\.length\s*\*\s*6/);
  assert.match(appSrc, /requiresPrototype:\s*selectedTierRequiresPrototype/);

  // Minor #6: Year rollover copy mentions competition tiers & trophies
  assert.match(appSrc, /ประเภทการแข่งขันและถ้วยรางวัล/);
});

test('FALLBACK_WINNERS_2569 matches KMUTNB-2569-0001..0006 dossiers 1:1 without PII or plaques, and round1Status is hydrated', () => {
  assert.equal(Array.isArray(FALLBACK_WINNERS_2569), true);
  assert.equal(Object.isFrozen(FALLBACK_WINNERS_2569), true);
  assert.equal(FALLBACK_WINNERS_2569.length, 6);

  const expectedCodes = [
    'KMUTNB-2569-0001',
    'KMUTNB-2569-0002',
    'KMUTNB-2569-0003',
    'KMUTNB-2569-0004',
    'KMUTNB-2569-0005',
    'KMUTNB-2569-0006',
  ];
  assert.deepEqual(
    FALLBACK_WINNERS_2569.map((w) => w.trackingCode),
    expectedCodes
  );

  for (const w of FALLBACK_WINNERS_2569) {
    const d = normalizeStatusDossier({ trackingCode: w.trackingCode });
    assert.equal(w.year, 2569);
    assert.equal(w.teamName, d.teamName);
    assert.equal(w.titleTh, d.titleTh);
    assert.equal(w.titleEn, d.titleEn);
    assert.equal(w.category, d.category);
    assert.equal(w.educationLevel, d.educationLevel);
    assert.equal(w.institution, d.affiliation);
    assert.equal(w.coverImage, d.artifacts.imageUrl);
    assert.equal(w.videoUrl, d.artifacts.videoUrl);
    assert.equal(w.abstractTh, d.abstractTh);
    assert.ok(w.id && w.awardTier && w.awardNameTh && w.awardNameEn && w.awardBadgeText && w.prizeDetails && w.advisorName && w.videoDuration);
    const serializedDossier = JSON.stringify(d);
    assert.equal(serializedDossier.includes('โล่'), false);
    assert.doesNotMatch(serializedDossier, /วัฒนา|5160100029582|5-1601-00029|064-274|wattana/);
  }

  const serializedWinners = JSON.stringify(FALLBACK_WINNERS_2569);
  assert.equal(serializedWinners.includes('โล่'), false);
  assert.doesNotMatch(serializedWinners, /วัฒนา|5160100029582|5-1601-00029|064-274|wattana/);

  assert.equal(createInitialSubmissionForm().round1Status, 'PENDING');
  assert.equal(hydrateSubmissionFormFromServer({ round1Status: 'PASSED' }).round1Status, 'PASSED');
  assert.equal(hydrateSubmissionFormFromServer({ rounds: { round1: { status: 'PASSED' } } }).round1Status, 'PASSED');
});

test('validateSubmissionStep requires full 4-field advisor for below_higher final submit on Step 2 and validates videoUrl schemes', () => {
  assert.equal(typeof validateVideoUrl, 'function');

  const belowHigherMissingAdvisor = {
    ...createInitialSubmissionForm(),
    educationLevel: 'below_higher',
    titleTh: 'นวัตกรรมโรงเรียนตัวอย่าง',
    teamName: 'ทีมเยาวชน',
    affiliation: 'โรงเรียนสาธิตตัวอย่าง',
    advisorName: '',
    advisorAffiliation: '',
    advisorPhone: '',
    advisorEmail: '',
    abstractTh: 'รายละเอียดผลงานครบถ้วน',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'LAB_SIMULATED',
    targetUsers: ['EDUCATION_OTHER'],
    ipStatus: 'NONE',
    members: [{ fullName: 'นักเรียน ตัวอย่าง', role: 'หัวหน้าทีม', memberStatus: 'STUDENT', idCard: '1-1001-00001-00-1' }],
    primaryCoordinator: {
      name: 'นักเรียน ตัวอย่าง',
      idCard: '1-1001-00001-00-1',
      phone: '02-555-2000',
      email: 'student@example.ac.th',
    },
    proposalPdfUrl: 'https://drive.google.com/proposal.pdf',
    videoUrl: 'https://youtube.com/watch?v=demo',
    coverImage: '/domain-engineering.jpg',
    hasPrototypeConfirmed: true,
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true,
  };

  assert.match(validateSubmissionStep(belowHigherMissingAdvisor, 2, false), /อาจารย์ที่ปรึกษา/);
  assert.equal(validateSubmissionStep({ ...belowHigherMissingAdvisor, titleTh: 'ร่าง' }, 2, true), '');
  assert.equal(
    validateSubmissionStep({
      ...belowHigherMissingAdvisor,
      advisorName: 'ครูสมมติ ที่ปรึกษา',
      advisorAffiliation: 'โรงเรียนสาธิตตัวอย่าง',
      advisorPhone: '081-999-8888',
      advisorEmail: 'advisor@example.ac.th',
    }, 2, false),
    ''
  );

  for (const badVideoUrl of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://example.com/video.mp4',
  ]) {
    const badVideoForm = {
      ...belowHigherMissingAdvisor,
      advisorName: 'ครูสมมติ ที่ปรึกษา',
      advisorAffiliation: 'โรงเรียนสาธิตตัวอย่าง',
      advisorPhone: '081-999-8888',
      advisorEmail: 'advisor@example.ac.th',
      videoUrl: badVideoUrl,
    };
    assert.match(validateSubmissionStep(badVideoForm, 3, false), /ลิงก์วิดีโอไม่ถูกต้อง/);
  }
});

test('App.jsx hides register and login modal tabs when user is authenticated', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(
    appSrc,
    /<div className="modal-tabs">\s*\{!user && \(\s*<>[\s\S]*?ลงทะเบียนบัญชีใหม่[\s\S]*?เข้าสู่ระบบ[\s\S]*?<\/>\s*\)\}\s*\{user && \(/
  );
});

test('2570 shared option constants match exact server codes', () => {
  assert.equal(MAX_TEAM_MEMBERS, 5);
  assert.deepEqual(MEMBER_STATUS_OPTIONS.map((o) => o.value), ['FACULTY', 'STUDENT', 'GENERAL']);
  assert.equal(MEMBER_STATUS_LABELS_TH.FACULTY, 'อาจารย์');
  assert.equal(MEMBER_STATUS_LABELS_TH.STUDENT, 'นักเรียน/นักศึกษา');
  assert.equal(MEMBER_STATUS_LABELS_TH.GENERAL, 'บุคคลทั่วไป');
  assert.deepEqual(DEVELOPMENT_STATUS_OPTIONS.map((o) => o.value), ['NEW', 'EXTENDED']);
  assert.deepEqual(PRIOR_AWARD_OPTIONS.map((o) => o.value), ['NONE', 'AWARDED']);
  assert.deepEqual(PROTOTYPE_STAGE_OPTIONS.map((o) => o.value), ['LAB_SIMULATED', 'FIELD_TESTED', 'READY_COMMERCIAL']);
  assert.deepEqual(TARGET_USER_OPTIONS.map((o) => o.value), ['GOVERNMENT', 'PRIVATE_INDUSTRY', 'COMMUNITY_SOCIAL', 'EDUCATION_OTHER']);
  assert.deepEqual(IP_STATUS_OPTIONS.map((o) => o.value), ['NONE', 'PENDING', 'REGISTERED']);
  assert.deepEqual(IP_TYPE_OPTIONS.map((o) => o.value), ['PATENT', 'PETTY_PATENT', 'DESIGN_PATENT', 'COPYRIGHT_OTHER']);
});

test('validateSubmissionStep enforces all 5 Step 1 screening groups, Step 2 team cap/memberStatus/4-field advisor, and Step 3 3-point declarations', () => {
  const validForm = {
    ...createInitialSubmissionForm(),
    titleTh: 'ระบบคัดแยกขยะอัจฉริยะ',
    teamName: 'EcoSort',
    affiliation: 'คณะวิศวกรรมศาสตร์ มจพ.',
    abstractTh: 'สรุปย่อผลงาน 3-5 บรรทัด',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'FIELD_TESTED',
    targetUsers: ['COMMUNITY_SOCIAL'],
    ipStatus: 'NONE',
    members: [{ fullName: 'นายสมชาย ใจดี', role: 'หัวหน้าทีม', memberStatus: 'STUDENT' }],
    primaryCoordinator: { name: 'นายสมชาย ใจดี', phone: '081-111-2222', email: 'somchai@kmutnb.ac.th', idCard: '' },
    proposalPdfUrl: 'https://drive.google.com/proposal.pdf',
    videoUrl: 'https://youtube.com/watch?v=abc',
    coverImage: '/cover.jpg',
    hasPrototypeConfirmed: true,
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true,
  };

  assert.equal(validateSubmissionStep(validForm, 0, false), '');

  // Step 1 screening checks
  assert.ok(validateSubmissionStep({ ...validForm, developmentStatus: '' }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, developmentStatus: 'EXTENDED', developmentNote: '' }, 1, false));
  assert.equal(validateSubmissionStep({ ...validForm, developmentStatus: 'EXTENDED', developmentNote: 'เพิ่มเซนเซอร์รุ่นใหม่' }, 1, false), '');
  assert.ok(validateSubmissionStep({ ...validForm, priorAwardStatus: '' }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, priorAwardStatus: 'AWARDED', priorAwardDetail: '' }, 1, false));
  assert.equal(validateSubmissionStep({ ...validForm, priorAwardStatus: 'AWARDED', priorAwardDetail: 'รางวัลชมเชย ปี 2568' }, 1, false), '');
  assert.ok(validateSubmissionStep({ ...validForm, prototypeStage: '' }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, targetUsers: [] }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, ipStatus: '' }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, ipStatus: 'PENDING', ipType: '' }, 1, false));
  assert.ok(validateSubmissionStep({ ...validForm, ipStatus: 'REGISTERED', ipType: '' }, 1, false));
  assert.equal(validateSubmissionStep({ ...validForm, ipStatus: 'PENDING', ipType: 'PETTY_PATENT' }, 1, false), '');

  // Step 2: 2 members allowed, >5 rejected, memberStatus required
  const twoMembers = [
    { fullName: 'คนที่ 1', role: 'หัวหน้าทีม', memberStatus: 'STUDENT' },
    { fullName: 'คนที่ 2', role: 'สมาชิก', memberStatus: 'STUDENT' },
  ];
  assert.equal(validateSubmissionStep({ ...validForm, members: twoMembers }, 2, false), '');

  const sixMembers = Array.from({ length: 6 }, (_, i) => ({
    fullName: `สมาชิก ${i + 1}`,
    role: i === 0 ? 'หัวหน้าทีม' : 'สมาชิก',
    memberStatus: 'STUDENT',
  }));
  assert.match(validateSubmissionStep({ ...validForm, members: sixMembers }, 2, false), /5/);

  assert.ok(
    validateSubmissionStep({
      ...validForm,
      members: [{ fullName: 'คนที่ 1', role: 'หัวหน้าทีม', memberStatus: '' }],
    }, 2, false)
  );

  // Step 2: 4-field advisor mandatory for below_higher, optional for higher_education/general_public
  const belowHigherBase = {
    ...validForm,
    educationLevel: 'below_higher',
    advisorName: 'อ.ปรีชา',
    advisorAffiliation: 'โรงเรียนเตรียมวิศวกรรมศาสตร์',
    advisorPhone: '089-123-4567',
    advisorEmail: 'preecha@school.ac.th',
  };
  assert.equal(validateSubmissionStep(belowHigherBase, 2, false), '');
  assert.ok(validateSubmissionStep({ ...belowHigherBase, advisorAffiliation: '' }, 2, false));
  assert.ok(validateSubmissionStep({ ...belowHigherBase, advisorPhone: '' }, 2, false));
  assert.ok(validateSubmissionStep({ ...belowHigherBase, advisorEmail: '' }, 2, false));
  assert.equal(validateSubmissionStep({ ...validForm, educationLevel: 'higher_education', advisorName: '' }, 2, false), '');

  // Step 3: 3-point declarations required on final submit, allowed unchecked on draft
  assert.ok(validateSubmissionStep({ ...validForm, ipOriginalityConfirmed: false }, 3, false));
  assert.ok(validateSubmissionStep({ ...validForm, publicationConsentConfirmed: false }, 3, false));
  assert.equal(
    validateSubmissionStep({
      titleTh: 'แบบร่าง',
      hasPrototypeConfirmed: false,
      ipOriginalityConfirmed: false,
      publicationConsentConfirmed: false,
    }, 3, true),
    ''
  );
});

test('buildSubmissionApiPayload clears stale conditional details when switching options (Review Focus #1)', () => {
  const dirtyForm = {
    ...createInitialSubmissionForm(),
    titleTh: 'ทดสอบล้างค่า',
    developmentStatus: 'NEW',
    developmentNote: 'ข้อความเก่าที่ควรถูกล้าง',
    priorAwardStatus: 'NONE',
    priorAwardDetail: 'รางวัลเก่าที่ควรถูกล้าง',
    prototypeStage: 'LAB_SIMULATED',
    targetUsers: ['GOVERNMENT', 'GOVERNMENT'],
    targetUsersOther: 'หมายเหตุเก่าที่ควรถูกล้าง',
    ipStatus: 'NONE',
    ipType: 'PATENT',
    ipApplicationNo: '123456',
    ipFilingDate: '01/01/2569',
    members: [{ fullName: 'นาย ก', role: 'หัวหน้าทีม', memberStatus: 'FACULTY', idCard: '' }],
    ipOriginalityConfirmed: true,
    publicationConsentConfirmed: true,
  };

  const payload = buildSubmissionApiPayload(dirtyForm, false, 'u1');
  assert.equal(payload.developmentNote, '');
  assert.equal(payload.priorAwardDetail, '');
  assert.deepEqual(payload.targetUsers, ['GOVERNMENT']);
  assert.equal(payload.targetUsersOther, '');
  assert.equal(payload.ipType, '');
  assert.equal(payload.ipApplicationNo, '');
  assert.equal(payload.ipFilingDate, '');
  assert.equal(payload.ipOriginalityConfirmed, true);
  assert.equal(payload.publicationConsentConfirmed, true);
});

test('hydrateSubmissionFormFromServer preserves 2569 legacy idCard passthrough and advisor role without crashing on blank 2570 screening (Review Focus #3)', () => {
  const legacy2569 = {
    id: 'sub-2569-legacy',
    trackingCode: 'KMUTNB-2569-0099',
    status: 'SUBMITTED',
    titleTh: 'ผลงานปี 2569',
    category: 'energy_environment',
    educationLevel: 'higher_and_above',
    teamName: 'LegacyTeam',
    affiliation: 'มจพ.',
    advisorName: 'ผศ.สมชาย',
    abstractTh: 'บทคัดย่อเดิม',
    memberDetails: [
      { fullName: 'นายเอก', role: 'หัวหน้าทีม', idCard: '1100100234567' },
      { fullName: 'ผศ.สมชาย', role: 'ที่ปรึกษา', idCard: '3100100234569' },
    ],
    primaryCoordinator: { name: 'นายเอก', idCard: '1100100234567', phone: '081-000-0000', email: 'aek@kmutnb.ac.th' },
  };

  const hydrated = hydrateSubmissionFormFromServer(legacy2569);
  assert.equal(hydrated.members[0].idCard, '1-1001-00234-56-7');
  assert.equal(hydrated.members[1].role, 'ที่ปรึกษา');
  assert.equal(hydrated.members[1].idCard, '3-1001-00234-56-9');
  assert.equal(hydrated.primaryCoordinator.idCard, '1-1001-00234-56-7');
  assert.equal(hydrated.developmentStatus, '');
  assert.deepEqual(hydrated.targetUsers, []);

  const payload = buildSubmissionApiPayload(hydrated, false, 'u-legacy');
  assert.equal(payload.members[1].role, 'ที่ปรึกษา');
  assert.equal(payload.members[1].idCard, '3-1001-00234-56-9');

  const legacyDossier = normalizeStatusDossier(legacy2569);
  const legacyBadges = getScreeningSummaryBadges(legacyDossier);
  assert.equal(Array.isArray(legacyBadges), true);
  assert.equal(legacyBadges.some((b) => !b.label || /undefined|null/.test(b.label)), false);
});

test('normalizeDraftSubmission safely merges stale 2569-shape localStorage drafts (Review Focus #4)', () => {
  const staleLocalStorage = {
    titleTh: 'ร่างเดิมจากปี 2569',
    targetUsers: null,
    members: ['นายเอ หัวหน้าทีม', { fullName: 'นางสาวบี', role: 'สมาชิก' }],
    primaryCoordinator: null,
    hasPrototypeConfirmed: 'yes',
  };

  const normalized = normalizeDraftSubmission(staleLocalStorage);
  assert.equal(normalized.titleTh, 'ร่างเดิมจากปี 2569');
  assert.deepEqual(normalized.targetUsers, []);
  assert.equal(normalized.members.length, 2);
  assert.equal(normalized.members[0].memberStatus, '');
  assert.equal(normalized.members[1].memberStatus, '');
  assert.equal(typeof normalized.primaryCoordinator.name, 'string');
  assert.equal(normalized.ipOriginalityConfirmed, false);
  assert.equal(normalized.publicationConsentConfirmed, false);
  assert.equal(normalized.hasPrototypeConfirmed, true);
});

test('getScreeningSummaryBadges highlights AWARDED priorAwardDetail and 2-member teamSizeWarning', () => {
  const badges = getScreeningSummaryBadges({
    prototypeStage: 'READY_COMMERCIAL',
    developmentStatus: 'EXTENDED',
    developmentNote: 'ต่อยอดจากรุ่นที่ 1',
    priorAwardStatus: 'AWARDED',
    priorAwardDetail: 'รางวัลรองชนะเลิศ งานระดับภูมิภาค 2568',
    ipStatus: 'PENDING',
    ipType: 'PETTY_PATENT',
    targetUsers: ['GOVERNMENT', 'EDUCATION_OTHER'],
    targetUsersOther: 'โรงเรียนอาชีวะ',
    memberDetails: [
      { fullName: 'คนที่ 1', role: 'หัวหน้าทีม', memberStatus: 'STUDENT' },
      { fullName: 'คนที่ 2', role: 'สมาชิก', memberStatus: 'STUDENT' },
    ],
    teamSizeWarning: true,
  });

  const awardedBadge = badges.find((b) => b.label.includes('เคยได้รับรางวัล'));
  assert.ok(awardedBadge);
  assert.equal(awardedBadge.tone, 'warning');
  assert.equal(awardedBadge.detail, 'รางวัลรองชนะเลิศ งานระดับภูมิภาค 2568');

  const twoMemberBadge = badges.find((b) => b.label.includes('ทีม 2 คน'));
  assert.ok(twoMemberBadge);
  assert.equal(twoMemberBadge.tone, 'warning');

  const ipBadge = badges.find((b) => b.label.includes('อนุสิทธิบัตร'));
  assert.ok(ipBadge);
});

test('App.jsx wires Task 4 2570 form fields, draft normalization, 3-point declarations, and hides idCard inputs', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /normalizeDraftSubmission/);
  assert.match(appSrc, /normalizeDraftSubmission\(parsed\)/);

  // Step 1: renamed label & 5 screening groups
  assert.match(appSrc, /สรุปผลงานโดยย่อ \(3–5 บรรทัด\)/);
  assert.match(appSrc, /developmentStatus/);
  assert.match(appSrc, /priorAwardStatus/);
  assert.match(appSrc, /prototypeStage/);
  assert.match(appSrc, /targetUsers/);
  assert.match(appSrc, /ipStatus/);

  // Step 2: 4-field advisor, memberStatus, MAX_TEAM_MEMBERS, and NO idCard inputs
  assert.match(appSrc, /advisorAffiliation/);
  assert.match(appSrc, /advisorPhone/);
  assert.match(appSrc, /advisorEmail/);
  assert.match(appSrc, /memberStatus/);
  assert.match(appSrc, /MAX_TEAM_MEMBERS/);
  assert.doesNotMatch(appSrc, /id="primary-coord-id"/);
  assert.doesNotMatch(appSrc, /id="secondary-coord-id"/);
  assert.doesNotMatch(appSrc, /เลขบัตรประชาชนหรือพาสปอร์ตสมาชิกคนที่/);

  // Step 3: 3 declarations
  assert.match(appSrc, /ipOriginalityConfirmed/);
  assert.match(appSrc, /publicationConsentConfirmed/);
  assert.match(appSrc, /hasPrototypeConfirmed/);
});

test('App.jsx wires Task 5 Admin/Judge screening queue summary, expandable abstract, missing-advisor warning, and Admin category reassignment 409 confirmation', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(appSrc, /getScreeningSummaryBadges/);
  assert.match(appSrc, /\/submissions\/\$\{submissionId\}\/category/);
  assert.match(appSrc, /method:\s*'PATCH'/);
  assert.match(appSrc, /forceClearEvaluations/);
  assert.match(appSrc, /ดูเพิ่มเติม/);
  assert.match(appSrc, /ขาดข้อมูลอาจารย์ที่ปรึกษาครบถ้วน/);
  assert.match(appSrc, /ย้ายหมวดหมู่/);
  assert.match(appSrc, /ยืนยันย้ายหมวดและล้างคะแนนเดิม/);
});

test('isValidEmailFormat, isValidThaiPhone, and validateSubmissionStep reject invalid coordinator/advisor email & phone formats', () => {
  assert.equal(isValidEmailFormat('student@kmutnb.ac.th'), true);
  assert.equal(isValidEmailFormat('bad-email'), false);
  assert.equal(isValidEmailFormat('user@domain'), false);

  assert.equal(isValidThaiPhone('081-111-2222'), true);
  assert.equal(isValidThaiPhone('02-555-2000'), true);
  assert.equal(isValidThaiPhone('0811112222'), true);
  assert.equal(isValidThaiPhone('081 111 2222'), true);
  assert.equal(isValidThaiPhone('12345'), false);
  assert.equal(isValidThaiPhone('081-abc-2222'), false);

  const baseForm = {
    ...createInitialSubmissionForm(),
    educationLevel: 'higher_education',
    titleTh: 'ระบบคัดแยกขยะ',
    teamName: 'EcoTeam',
    affiliation: 'มจพ.',
    abstractTh: 'รายละเอียดผลงาน',
    developmentStatus: 'NEW',
    priorAwardStatus: 'NONE',
    prototypeStage: 'FIELD_TESTED',
    targetUsers: ['COMMUNITY_SOCIAL'],
    ipStatus: 'NONE',
    members: [{ fullName: 'นาย ก', role: 'หัวหน้าทีม', memberStatus: 'STUDENT' }],
    primaryCoordinator: {
      name: 'นาย ก',
      phone: '081-234-5678',
      email: 'team@kmutnb.ac.th',
      idCard: '',
    },
  };

  assert.equal(validateSubmissionStep(baseForm, 2, false), '');

  assert.match(
    validateSubmissionStep({
      ...baseForm,
      primaryCoordinator: { ...baseForm.primaryCoordinator, phone: '1234' },
    }, 2, false),
    /เบอร์โทรศัพท์ของผู้ประสานงานหลักไม่ถูกต้อง/
  );
  assert.match(
    validateSubmissionStep({
      ...baseForm,
      primaryCoordinator: { ...baseForm.primaryCoordinator, email: 'not-an-email' },
    }, 2, false),
    /รูปแบบอีเมลของผู้ประสานงานหลักไม่ถูกต้อง/
  );

  // Secondary coordinator: blank is allowed, invalid non-empty is rejected
  assert.match(
    validateSubmissionStep({
      ...baseForm,
      secondaryCoordinator: { name: 'นาย ข', phone: '99', email: '' },
    }, 2, false),
    /เบอร์โทรศัพท์ของผู้ประสานงานสำรองไม่ถูกต้อง/
  );
  assert.match(
    validateSubmissionStep({
      ...baseForm,
      secondaryCoordinator: { name: 'นาย ข', phone: '089-111-2222', email: 'bad@' },
    }, 2, false),
    /รูปแบบอีเมลของผู้ประสานงานสำรองไม่ถูกต้อง/
  );

  // Advisor phone/email format validation (both below_higher and optional non-empty)
  assert.match(
    validateSubmissionStep({
      ...baseForm,
      educationLevel: 'below_higher',
      advisorName: 'ครู ก',
      advisorAffiliation: 'โรงเรียน ก',
      advisorPhone: '081-12',
      advisorEmail: 'teacher@school.ac.th',
    }, 2, false),
    /เบอร์โทรศัพท์ของอาจารย์ที่ปรึกษาไม่ถูกต้อง/
  );
  assert.match(
    validateSubmissionStep({
      ...baseForm,
      advisorEmail: 'invalid-teacher-email',
    }, 2, false),
    /รูปแบบอีเมลของอาจารย์ที่ปรึกษาไม่ถูกต้อง/
  );
});

test('App.jsx and ArtifactUploadField.jsx enforce cookie auth, CSRF header, /auth/session sync, /auth/logout, idCard stripping, and safe URL sanitization', () => {
  const appPath = path.resolve(__dirname, '../App.jsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');
  const uploadPath = path.resolve(__dirname, './ArtifactUploadField.jsx');
  const uploadSrc = fs.readFileSync(uploadPath, 'utf8');

  assert.doesNotMatch(appSrc, /localStorage\.setItem\(['"]innoaward_token['"]/);
  assert.doesNotMatch(appSrc, /localStorage\.getItem\(['"]innoaward_token['"]/);
  assert.match(appSrc, /credentials:\s*'include'/);
  assert.match(appSrc, /'X-Requested-With':\s*'XMLHttpRequest'/);
  assert.match(appSrc, /\/auth\/session/);
  assert.match(appSrc, /\/auth\/logout/);
  assert.match(appSrc, /AdminEvaluationInspector/);
  assert.match(appSrc, /AdminSubmissionEditModal/);
  assert.match(appSrc, /AdminAnnouncementsManager/);
  assert.match(appSrc, /getEligibleEvaluationRounds/);
  assert.match(appSrc, /\/submissions\/bulk-status/);
  assert.match(appSrc, /submissionIds:\s*uniqueIds/);
  assert.match(appSrc, /\/config\/year-status/);
  assert.match(appSrc, /\/judging\/evaluations\//);
  assert.match(appSrc, /\/send-invite/);
  assert.match(appSrc, /data\.data\?\.temporaryPassword/);
  assert.match(appSrc, /buildExportQueryUrl/);
  assert.match(appSrc, /triggerAuthenticatedCsvDownload/);
  assert.match(appSrc, /judgingTab === 'leaderboard' && user\?\.role === 'ADMIN'/);
  assert.doesNotMatch(appSrc, /round3Result:\s*`\$\{tierOpt\.labelTh\}/);
  assert.match(appSrc, /localStorage\.removeItem\('kmutnb_submissions_history'\)/);
  assert.match(appSrc, /stripIdCardsForStorage/);
  assert.match(appSrc, /sanitizeSafeUrl/);
  assert.match(appSrc, /import\.meta\.env\.PROD\s*\?\s*'\/api'/);

  assert.match(uploadSrc, /xhr\.withCredentials\s*=\s*true/);
  assert.match(uploadSrc, /xhr\.setRequestHeader\('X-Requested-With',\s*'XMLHttpRequest'\)/);
  assert.match(uploadSrc, /sanitizeSafeUrl/);
});





