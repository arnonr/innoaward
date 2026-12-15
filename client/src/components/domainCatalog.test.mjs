import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOMAIN_CATALOG,
  DEFAULT_SHARED_CRITERIA,
  getDomainById,
  getDomainSampleWinners,
  normalizeClientSharedCriteria,
  mergeDynamicDomains,
} from './domainCatalog.js';

const EXPECTED_DOMAIN_IDS = [
  'agri_food',
  'health_medtech',
  'engineering_ai',
  'energy_env_material_bcg',
  'quality_of_life_soft_power',
];

test('DOMAIN_CATALOG defines all 5 2570 innovation domains in official 1..5 order with required schema', () => {
  assert.equal(DOMAIN_CATALOG.length, 5);
  assert.deepEqual(
    DOMAIN_CATALOG.map((d) => d.id),
    EXPECTED_DOMAIN_IDS
  );
  assert.deepEqual(
    DOMAIN_CATALOG.map((d) => d.indexLabel),
    ['DOMAIN 01', 'DOMAIN 02', 'DOMAIN 03', 'DOMAIN 04', 'DOMAIN 05']
  );
  assert.deepEqual(
    DOMAIN_CATALOG.map((d) => d.color),
    ['#16A34A', '#E11D48', '#1D4ED8', '#059669', '#D97706']
  );
  assert.deepEqual(
    DOMAIN_CATALOG.map((d) => d.bgImage),
    [
      '/domain-food.jpg',
      '/domain-medical.jpg',
      '/domain-engineering.jpg',
      '/domain-energy.jpg',
      '/domain-softpower.jpg',
    ]
  );

  for (const domain of DOMAIN_CATALOG) {
    assert.equal(typeof domain.nameTh, 'string');
    assert.equal(domain.nameTh.length > 0, true);
    assert.equal(typeof domain.nameEn, 'string');
    assert.equal(domain.nameEn.length > 0, true);
    assert.equal(typeof domain.titleTh, 'string');
    assert.equal(domain.titleTh.length > 0, true);
    assert.equal(typeof domain.titleEn, 'string');
    assert.equal(domain.titleEn.length > 0, true);
    assert.equal(domain.overview.length > domain.desc.length, true);
    assert.equal(Array.isArray(domain.relatedCategoryIds) && domain.relatedCategoryIds.includes(domain.id), true);
    assert.equal(Array.isArray(domain.subTopics) && domain.subTopics.length >= 3, true);
    assert.equal(Array.isArray(domain.initialCriteria) && domain.initialCriteria.length >= 3, true);
    for (const topic of domain.subTopics) {
      assert.equal(Boolean(topic.title && topic.detail), true);
    }
    for (const criterion of domain.initialCriteria) {
      assert.equal(Boolean(criterion.title && criterion.detail), true);
    }
    // Mandatory Prototype baseline & Idea-only rejection in initialCriteria[0].detail
    assert.equal(domain.initialCriteria[0].detail.includes('Prototype'), true);
    assert.equal(
      domain.initialCriteria[0].detail.includes('ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)'),
      true
    );
  }

  // Never mention plaques (โล่) anywhere
  assert.equal(JSON.stringify(DOMAIN_CATALOG).includes('โล่'), false);
});

test('DOMAIN_CATALOG overviews contain key phrases from the official Thai scope (๑–๕)', () => {
  const agri = getDomainById('agri_food');
  assert.equal(agri?.overview.includes('อาหารฟังก์ชัน'), true);
  assert.equal(agri?.overview.includes('แมลงเศรษฐกิจ'), true);

  const health = getDomainById('health_medtech');
  assert.equal(health?.overview.includes('Healthtech'), true);
  assert.equal(health?.overview.includes('Medtech'), true);

  const eng = getDomainById('engineering_ai');
  assert.equal(eng?.overview.includes('Robotics'), true);
  assert.equal(eng?.overview.includes('Machine Learning'), true);

  const bcg = getDomainById('energy_env_material_bcg');
  assert.equal(bcg?.overview.includes('BCG Economy Model'), true);

  const softPower = getDomainById('quality_of_life_soft_power');
  assert.equal(softPower?.overview.includes('อุตสาหกรรมสร้างสรรค์ 11 สาขา'), true);
  assert.equal(softPower?.overview.includes('Soft Power'), true);
});

test('getDomainById returns matching 2570 domain object or null for unknown/invalid ids', () => {
  const agri = getDomainById('agri_food');
  assert.equal(agri?.titleTh, 'ด้านการเกษตรและอุตสาหกรรมอาหาร');
  assert.equal(getDomainById('others'), null);
  assert.equal(getDomainById('energy_environment'), null);
  assert.equal(getDomainById(''), null);
  assert.equal(getDomainById(null), null);
  assert.equal(getDomainById(undefined), null);
});

test('getDomainSampleWinners matches both 2570 domainId and legacy 2569 relatedCategoryIds safely', () => {
  const mock2569Winners = [
    { id: 'w1', category: 'energy_environment', titleTh: 'งานพลังงาน 2569' },
    { id: 'w2', category: 'medical_device', titleTh: 'งานแพทย์ 2569' },
    { id: 'w3', category: 'material', titleTh: 'งานวัสดุ 2569' },
    { id: 'w4', category: 'food_agriculture', titleTh: 'งานเกษตร 2569' },
    { id: 'w5', category: 'social_economy', titleTh: 'งานดิจิทัล 2569' },
    { id: 'w6', category: 'energy_env_material_bcg', titleTh: 'งานพลังงาน BCG 2570' },
    null,
    {},
  ];

  const bcgSample = getDomainSampleWinners('energy_env_material_bcg', mock2569Winners, 2);
  assert.equal(bcgSample.length, 2);
  assert.deepEqual(bcgSample.map((w) => w.id), ['w1', 'w3']);

  const bcgAll = getDomainSampleWinners('energy_env_material_bcg', mock2569Winners, 5);
  assert.deepEqual(bcgAll.map((w) => w.id), ['w1', 'w3', 'w6']);

  assert.deepEqual(
    getDomainSampleWinners('agri_food', mock2569Winners, 2).map((w) => w.id),
    ['w4']
  );
  assert.deepEqual(
    getDomainSampleWinners('health_medtech', mock2569Winners, 2).map((w) => w.id),
    ['w2']
  );
  assert.deepEqual(
    getDomainSampleWinners('engineering_ai', mock2569Winners, 2).map((w) => w.id),
    ['w5']
  );
  assert.deepEqual(
    getDomainSampleWinners('quality_of_life_soft_power', mock2569Winners, 2),
    []
  );

  assert.deepEqual(getDomainSampleWinners('energy_env_material_bcg', mock2569Winners, 0), []);
  assert.deepEqual(getDomainSampleWinners('energy_env_material_bcg', mock2569Winners, -3), []);
  assert.deepEqual(getDomainSampleWinners('energy_env_material_bcg', mock2569Winners, Number.NaN), []);
  assert.deepEqual(getDomainSampleWinners('energy_env_material_bcg', null, 2), []);
  assert.deepEqual(getDomainSampleWinners(null, mock2569Winners, 2), []);
});

test('DOMAIN_CATALOG includes rich guide fields (summaryTh, exampleWorks, overlapHintTh, empty extraCriteria, iconKey)', () => {
  for (const domain of DOMAIN_CATALOG) {
    assert.equal(typeof domain.summaryTh, 'string');
    assert.equal(domain.summaryTh.trim().length > 0, true);
    assert.equal(Array.isArray(domain.exampleWorks) && domain.exampleWorks.length >= 4, true);
    for (const ex of domain.exampleWorks) {
      assert.equal(typeof ex, 'string');
      assert.equal(ex.trim().length > 0, true);
    }
    assert.equal(typeof domain.overlapHintTh, 'string');
    assert.equal(domain.overlapHintTh.trim().length > 0, true);
    assert.deepEqual(domain.extraCriteria, []);
    assert.equal(typeof domain.iconKey, 'string');
    assert.equal(domain.iconKey.length > 0, true);
    assert.notEqual(domain.iconKey, 'Sparkles');
  }
});

test('DEFAULT_SHARED_CRITERIA defines 5 admissionRules including Prototype baseline and zero plaques', () => {
  assert.equal(typeof DEFAULT_SHARED_CRITERIA.headlineTh, 'string');
  assert.equal(DEFAULT_SHARED_CRITERIA.headlineTh.length > 0, true);
  assert.equal(typeof DEFAULT_SHARED_CRITERIA.summaryTh, 'string');
  assert.equal(DEFAULT_SHARED_CRITERIA.summaryTh.length > 0, true);
  assert.equal(typeof DEFAULT_SHARED_CRITERIA.eligibilitySummaryTh, 'string');
  assert.equal(DEFAULT_SHARED_CRITERIA.eligibilitySummaryTh.length > 0, true);
  assert.equal(Array.isArray(DEFAULT_SHARED_CRITERIA.admissionRules), true);
  assert.equal(DEFAULT_SHARED_CRITERIA.admissionRules.length, 5);
  assert.equal(DEFAULT_SHARED_CRITERIA.admissionRules[0].detailTh.includes('Prototype'), true);
  assert.equal(JSON.stringify(DEFAULT_SHARED_CRITERIA).includes('โล่'), false);
});

test('normalizeClientSharedCriteria handles null/malformed payloads cleanly and accepts valid overrides', () => {
  const fromNull = normalizeClientSharedCriteria(null);
  assert.deepEqual(fromNull, DEFAULT_SHARED_CRITERIA);

  const fromMalformed = normalizeClientSharedCriteria({
    headlineTh: '   ',
    summaryTh: 123,
    admissionRules: [null, 42, { titleTh: '  ', detailTh: 'x' }],
  });
  assert.equal(fromMalformed.headlineTh, DEFAULT_SHARED_CRITERIA.headlineTh);
  assert.equal(fromMalformed.summaryTh, DEFAULT_SHARED_CRITERIA.summaryTh);
  assert.equal(fromMalformed.admissionRules.length, 5);

  const custom = normalizeClientSharedCriteria({
    headlineTh: 'เกณฑ์กลางปี 2571',
    summaryTh: 'สรุปเกณฑ์กลางปี 2571',
    eligibilitySummaryTh: 'เปิดรับทุกประเภท',
    admissionRules: [
      { key: 'proto', badgeTh: 'บังคับ', titleTh: 'ต้นแบบ', detailTh: 'ต้องมีชิ้นงานต้นแบบ' },
      null,
      { titleTh: '  ', detailTh: 'blank' },
    ],
  });
  assert.equal(custom.headlineTh, 'เกณฑ์กลางปี 2571');
  assert.equal(custom.admissionRules.length, 1);
  assert.equal(custom.admissionRules[0].key, 'proto');
  assert.equal(custom.admissionRules[0].titleTh, 'ต้นแบบ');
});

test('mergeDynamicDomains falls back to DOMAIN_CATALOG, merges API overrides, supports 6th+ category, and filters inactive/malformed items', () => {
  const fallback = mergeDynamicDomains(null);
  assert.equal(fallback.length, 5);
  assert.deepEqual(
    fallback.map((d) => d.id),
    EXPECTED_DOMAIN_IDS
  );

  const apiPayload = [
    {
      code: 'agri_food',
      nameTh: 'ด้านเกษตรอัจฉริยะและอาหาร (อัปเดต)',
      nameEn: 'Smart Agri & Food',
      summaryTh: 'สรุปใหม่สำหรับเกษตร',
      descriptionTh: 'คำอธิบายทางการใหม่',
      subTopics: [{ title: 'หัวข้อย่อยใหม่', detail: 'รายละเอียดใหม่' }],
      exampleWorks: ['โดรนเกษตร', 'อาหารฟังก์ชัน', 'ระบบโรงเรือน', 'บรรจุภัณฑ์ชีวภาพ'],
      overlapHintTh: 'คำแนะนำคาบเกี่ยวใหม่',
      extraCriteria: [{ title: 'เกณฑ์เสริม', detail: 'มีผลการทดสอบความปลอดภัย' }],
      orderIndex: 1,
      isActive: true,
    },
    {
      code: 'health_medtech',
      nameTh: 'ด้านสาธารณสุข',
      subTopics: [null, 123, { title: ' ', detail: 'x' }],
      exampleWorks: [null, 99, '   '],
      extraCriteria: [null, { title: '', detail: 'invalid' }],
      orderIndex: 2,
      isActive: true,
    },
    {
      code: 'engineering_ai',
      nameTh: 'วิศวกรรมและ AI',
      orderIndex: 3,
      isActive: true,
    },
    {
      code: 'energy_env_material_bcg',
      nameTh: 'พลังงานและ BCG',
      orderIndex: 4,
      isActive: true,
    },
    {
      code: 'quality_of_life_soft_power',
      nameTh: 'คุณภาพชีวิต',
      orderIndex: 5,
      isActive: true,
    },
    {
      code: 'space_tech',
      nameTh: 'เทคโนโลยีอวกาศ',
      orderIndex: 6,
      isActive: true,
    },
    {
      code: 'hidden_domain',
      nameTh: 'หมวดที่ปิดใช้งาน',
      isActive: false,
    },
    null,
    {},
  ];

  const merged = mergeDynamicDomains(apiPayload);
  assert.equal(merged.length, 6);

  const agri = merged.find((d) => d.id === 'agri_food');
  assert.equal(agri?.titleTh, 'ด้านเกษตรอัจฉริยะและอาหาร (อัปเดต)');
  assert.equal(agri?.titleEn, 'Smart Agri & Food');
  assert.equal(agri?.summaryTh, 'สรุปใหม่สำหรับเกษตร');
  assert.equal(agri?.overview, 'คำอธิบายทางการใหม่');
  assert.deepEqual(agri?.subTopics, [{ title: 'หัวข้อย่อยใหม่', detail: 'รายละเอียดใหม่' }]);
  assert.deepEqual(agri?.exampleWorks, ['โดรนเกษตร', 'อาหารฟังก์ชัน', 'ระบบโรงเรือน', 'บรรจุภัณฑ์ชีวภาพ']);
  assert.equal(agri?.overlapHintTh, 'คำแนะนำคาบเกี่ยวใหม่');
  assert.deepEqual(agri?.extraCriteria, [{ title: 'เกณฑ์เสริม', detail: 'มีผลการทดสอบความปลอดภัย' }]);
  assert.equal(agri?.bgImage, '/domain-food.jpg');
  assert.deepEqual(agri?.relatedCategoryIds, ['agri_food', 'food_agriculture']);

  // Malformed arrays on health_medtech fall back cleanly to DOMAIN_CATALOG defaults
  const health = merged.find((d) => d.id === 'health_medtech');
  assert.equal(health?.subTopics.length >= 3, true);
  assert.equal(health?.exampleWorks.length >= 4, true);
  assert.deepEqual(health?.extraCriteria, []);

  // 6th dynamic category gets safe visual defaults
  const space = merged.find((d) => d.id === 'space_tech');
  assert.equal(space?.indexLabel, 'DOMAIN 06');
  assert.equal(space?.iconKey, 'Box');
  assert.equal(space?.color, '#C2410C');
  assert.equal(space?.bgImage, '/domain-engineering.jpg');
  assert.deepEqual(space?.relatedCategoryIds, ['space_tech']);
  assert.deepEqual(space?.subTopics, []);
  assert.deepEqual(space?.exampleWorks, []);
  assert.deepEqual(space?.extraCriteria, []);
});
