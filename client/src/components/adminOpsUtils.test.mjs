import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPETITION_YEAR_STATUS_OPTIONS,
  getEligibleEvaluationRounds,
  buildRoundOneQuotas,
  restrictRoundsToAssignments,
  pruneToAssigned,
  buildExportQueryUrl,
  extractFilenameFromContentDisposition,
  triggerAuthenticatedCsvDownload,
} from './adminOpsUtils.js';
import { findForbiddenRoyalTrophyTerms } from './criteriaTreeUtils.js';

test('COMPETITION_YEAR_STATUS_OPTIONS covers all 5 lifecycle statuses without forbidden terms', () => {
  const values = COMPETITION_YEAR_STATUS_OPTIONS.map((o) => o.value);
  assert.deepEqual(values, [
    'UPCOMING',
    'OPEN_FOR_SUBMISSION',
    'REVIEWING',
    'FINALIST_ANNOUNCED',
    'COMPLETED',
  ]);
  for (const opt of COMPETITION_YEAR_STATUS_OPTIONS) {
    assert.ok(opt.labelTh && opt.labelTh.trim().length > 0);
    assert.ok(opt.descriptionTh && opt.descriptionTh.trim().length > 0);
    assert.ok(opt.tone);
    assert.deepEqual(findForbiddenRoyalTrophyTerms(`${opt.labelTh} ${opt.descriptionTh}`), []);
  }
});

test('getEligibleEvaluationRounds enforces Option 1 strict gating for every status', () => {
  // Null / empty
  const empty = getEligibleEvaluationRounds(null);
  assert.equal(empty.ROUND_1, false);
  assert.equal(empty.ROUND_2, false);
  assert.equal(empty.ROUND_3, false);
  assert.ok(empty.reasons.ROUND_1);
  assert.ok(empty.reasons.ROUND_2);
  assert.ok(empty.reasons.ROUND_3);

  // DRAFT
  const draft = getEligibleEvaluationRounds({
    status: 'DRAFT',
    round1Status: 'PASSED',
    round2Status: 'PASSED',
  });
  assert.equal(draft.ROUND_1, false);
  assert.equal(draft.ROUND_2, false);
  assert.equal(draft.ROUND_3, false);

  // SUBMITTED (pending Stage 0 screening)
  const submitted = getEligibleEvaluationRounds({
    status: 'SUBMITTED',
    round1Status: 'PENDING',
    round2Status: 'PENDING',
  });
  assert.equal(submitted.ROUND_1, false);
  assert.equal(submitted.ROUND_2, false);
  assert.equal(submitted.ROUND_3, false);
  assert.match(submitted.reasons.ROUND_1, /คัดกรองเบื้องต้น/);

  // UNDER_REVIEW (passed Stage 0, R1 only)
  const underReview = getEligibleEvaluationRounds({
    status: 'UNDER_REVIEW',
    round1Status: 'PENDING',
    round2Status: 'PENDING',
  });
  assert.equal(underReview.ROUND_1, true);
  assert.equal(underReview.ROUND_2, false);
  assert.equal(underReview.ROUND_3, false);
  assert.equal(underReview.reasons.ROUND_1, '');
  assert.match(underReview.reasons.ROUND_2, /รอบที่ 1/);
  assert.match(underReview.reasons.ROUND_3, /รอบที่ 2/);

  // UNDER_REVIEW with explicit round1Status=PASSED unlocks R2
  const r1FlagPassed = getEligibleEvaluationRounds({
    status: 'UNDER_REVIEW',
    round1Status: 'PASSED',
    round2Status: 'PENDING',
  });
  assert.equal(r1FlagPassed.ROUND_1, true);
  assert.equal(r1FlagPassed.ROUND_2, true);
  assert.equal(r1FlagPassed.ROUND_3, false);

  // PASSED_FIRST_ROUND unlocks R1 & R2
  const passedR1 = getEligibleEvaluationRounds({
    status: 'PASSED_FIRST_ROUND',
    round1Status: 'PASSED',
    round2Status: 'PENDING',
  });
  assert.equal(passedR1.ROUND_1, true);
  assert.equal(passedR1.ROUND_2, true);
  assert.equal(passedR1.ROUND_3, false);
  assert.equal(passedR1.reasons.ROUND_2, '');

  // FINALIST unlocks R1, R2 & R3
  const finalist = getEligibleEvaluationRounds({
    status: 'FINALIST',
    round1Status: 'PASSED',
    round2Status: 'PASSED',
  });
  assert.equal(finalist.ROUND_1, true);
  assert.equal(finalist.ROUND_2, true);
  assert.equal(finalist.ROUND_3, true);
  assert.equal(finalist.reasons.ROUND_3, '');

  // AWARDED unlocks R1, R2 & R3
  const awarded = getEligibleEvaluationRounds({ status: 'AWARDED' });
  assert.equal(awarded.ROUND_1, true);
  assert.equal(awarded.ROUND_2, true);
  assert.equal(awarded.ROUND_3, true);

  // REJECTED locks all rounds even if round1Status/round2Status were PASSED historically
  const rejected = getEligibleEvaluationRounds({
    status: 'REJECTED',
    round1Status: 'PASSED',
    round2Status: 'PASSED',
  });
  assert.equal(rejected.ROUND_1, false);
  assert.equal(rejected.ROUND_2, false);
  assert.equal(rejected.ROUND_3, false);
  assert.match(rejected.reasons.ROUND_1, /ไม่ผ่าน/);
  assert.match(rejected.reasons.ROUND_2, /ไม่ผ่าน/);
  assert.match(rejected.reasons.ROUND_3, /ไม่ผ่าน/);
});

test('buildExportQueryUrl formats submissions and scores query parameters cleanly', () => {
  const subsUrl = buildExportQueryUrl('https://example.org/api/', {
    year: 2570,
    type: 'submissions',
    round: 'ROUND_2',
    category: 'all',
    educationLevel: 'higher_education',
  });
  assert.equal(
    subsUrl,
    'https://example.org/api/submissions/export?year=2570&type=submissions&educationLevel=higher_education'
  );

  const scoresUrl = buildExportQueryUrl('/api', {
    year: '2570',
    type: 'scores',
    round: 'ROUND_3',
    category: 'agri_food',
    educationLevel: 'all',
  });
  assert.equal(
    scoresUrl,
    '/api/submissions/export?year=2570&type=scores&round=ROUND_3&category=agri_food'
  );
});

test('extractFilenameFromContentDisposition handles quoted, unquoted, and RFC5987 filenames', () => {
  assert.equal(
    extractFilenameFromContentDisposition(
      'attachment; filename="innoaward-2570-scores-round_1.csv"',
      'fallback.csv'
    ),
    'innoaward-2570-scores-round_1.csv'
  );
  assert.equal(
    extractFilenameFromContentDisposition(
      "attachment; filename*=UTF-8''innoaward-2570-%E0%B8%9C%E0%B8%A5.csv",
      'fallback.csv'
    ),
    'innoaward-2570-ผล.csv'
  );
  assert.equal(
    extractFilenameFromContentDisposition('', 'fallback.csv'),
    'fallback.csv'
  );
});

test('triggerAuthenticatedCsvDownload sends CSRF + credentials + Bearer token and parses errors', async () => {
  const originalFetch = globalThis.fetch;
  const originalDoc = globalThis.document;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  try {
    // 1. Success path with browser DOM stub
    let capturedUrl = '';
    let capturedOpts = null;
    let clickedDownload = '';

    URL.createObjectURL = () => 'blob:mock-url';
    URL.revokeObjectURL = () => {};
    const mockAnchor = {
      href: '',
      download: '',
      style: {},
      click() {
        clickedDownload = this.download;
      },
    };
    globalThis.document = {
      body: {
        appendChild() {},
        removeChild() {},
      },
      createElement() {
        return mockAnchor;
      },
    };
    globalThis.fetch = async (url, opts) => {
      capturedUrl = url;
      capturedOpts = opts;
      return {
        ok: true,
        status: 200,
        headers: new Headers({
          'content-disposition': 'attachment; filename="innoaward-2570-submissions.csv"',
          'content-type': 'text/csv; charset=utf-8',
        }),
        blob: async () => new Blob(['\uFEFFa,b\n1,2'], { type: 'text/csv' }),
      };
    };

    const okRes = await triggerAuthenticatedCsvDownload(
      '/api/submissions/export?year=2570&type=submissions',
      'fallback.csv',
      'secret-jwt'
    );
    assert.equal(okRes.ok, true);
    assert.equal(okRes.filename, 'innoaward-2570-submissions.csv');
    assert.equal(clickedDownload, 'innoaward-2570-submissions.csv');
    assert.equal(capturedUrl, '/api/submissions/export?year=2570&type=submissions');
    assert.equal(capturedOpts.credentials, 'include');
    assert.equal(capturedOpts.headers['X-Requested-With'], 'XMLHttpRequest');
    assert.equal(capturedOpts.headers.Authorization, 'Bearer secret-jwt');

    // 2. HTTP error with JSON message
    globalThis.fetch = async () => ({
      ok: false,
      status: 403,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ message: 'เฉพาะผู้ดูแลระบบเท่านั้น' }),
    });
    const errRes = await triggerAuthenticatedCsvDownload('/api/submissions/export', 'fallback.csv');
    assert.equal(errRes.ok, false);
    assert.equal(errRes.message, 'เฉพาะผู้ดูแลระบบเท่านั้น');

    // 3. Network exception
    globalThis.fetch = async () => {
      throw new Error('offline');
    };
    const netRes = await triggerAuthenticatedCsvDownload('/api/submissions/export', 'fallback.csv');
    assert.equal(netRes.ok, false);
    assert.match(netRes.message, /เชื่อมต่อเซิร์ฟเวอร์/);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.document = originalDoc;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  }
});

const quotaEntry = (id, avgScore, categoryCode = 'agri_food', educationLevelCode = 'higher_education') => ({
  submissionId: id,
  trackingCode: id,
  categoryCode,
  educationLevelCode,
  avgScore,
});

test('buildRoundOneQuotas rounds the quota up per category and level', () => {
  const groups = buildRoundOneQuotas(
    [
      ...Array.from({ length: 12 }, (_, i) => quotaEntry(`a${i}`, 90 - i)),
      quotaEntry('solo', 50, 'health_medtech'),
    ],
    10
  );
  assert.deepEqual(groups.map((g) => [g.category, g.quota, g.selected.length]), [
    ['agri_food', 2, 2],
    ['health_medtech', 1, 1],
  ]);
  const hundred = buildRoundOneQuotas(Array.from({ length: 100 }, (_, i) => quotaEntry(`h${i}`, i)), 7);
  assert.equal(hundred[0].quota, 7);
});

test('buildRoundOneQuotas leaves a tie at the cutoff for the admin to decide', () => {
  const [group] = buildRoundOneQuotas(
    [quotaEntry('a', 90), quotaEntry('b', 80), quotaEntry('c', 80), quotaEntry('d', 70), quotaEntry('e', null)],
    40
  );
  assert.equal(group.quota, 2);
  assert.deepEqual(group.selected.map((e) => e.submissionId), ['a']);
  assert.deepEqual(group.tied.map((e) => e.submissionId), ['b', 'c']);
});

test('buildRoundOneQuotas selects a whole tie group that fits inside the quota', () => {
  const [group] = buildRoundOneQuotas([quotaEntry('a', 80), quotaEntry('b', 80), quotaEntry('c', 70)], 50);
  assert.deepEqual(group.selected.map((e) => e.submissionId), ['a', 'b']);
  assert.deepEqual(group.tied, []);
});

test('buildRoundOneQuotas keeps teams rejected after scoring in the quota base', () => {
  const rejected = Array.from({ length: 27 }, () => ({ categoryCode: 'agri_food', educationLevelCode: 'higher_education' }));
  const [group, ...others] = buildRoundOneQuotas(
    [quotaEntry('a', 90), quotaEntry('b', 80), quotaEntry('c', 70)],
    10,
    [...rejected, { categoryCode: 'health_medtech', educationLevelCode: 'higher_education' }]
  );
  assert.equal(group.base, 30);
  assert.equal(group.quota, 3);
  assert.deepEqual(group.selected.map((e) => e.submissionId), ['a', 'b', 'c']);
  assert.deepEqual(others, []);
});

test('restrictRoundsToAssignments locks rounds the judge is not assigned to for that category', () => {
  const open = { ROUND_1: true, ROUND_2: true, ROUND_3: false, reasons: { ROUND_3: 'not passed' } };
  const gate = restrictRoundsToAssignments(
    open,
    { ROUND_1: ['agri_food'], ROUND_2: ['health_medtech'], ROUND_3: ['agri_food'] },
    'agri_food'
  );
  assert.deepEqual([gate.ROUND_1, gate.ROUND_2, gate.ROUND_3], [true, false, false]);
  assert.match(gate.reasons.ROUND_2, /ไม่ได้รับมอบหมาย/);
  assert.equal(gate.reasons.ROUND_3, 'not passed');
  assert.equal(restrictRoundsToAssignments(open, null, 'agri_food'), open);
});

test('pruneToAssigned drops filter values the judge does not hold in the current round', () => {
  const selected = ['health_medtech', 'agri_food'];
  assert.deepEqual(pruneToAssigned(selected, ['agri_food']), ['agri_food']);
  assert.equal(pruneToAssigned(selected, ['agri_food', 'health_medtech']), selected);
});
