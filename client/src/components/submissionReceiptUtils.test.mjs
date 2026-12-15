import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeReceiptHtml,
  buildSubmissionReceiptHtml,
} from './submissionReceiptUtils.js';

test('escapeReceiptHtml neutralizes HTML injection characters', () => {
  const escaped = escapeReceiptHtml(`<script>alert("xss")</script> & 'quote'`);
  assert.equal(escaped.includes('<script>'), false);
  assert.match(escaped, /&lt;script&gt;/);
  assert.match(escaped, /&amp;/);
  assert.match(escaped, /&#39;quote&#39;/);
});

test('buildSubmissionReceiptHtml renders tracking code, members, coordinator, and 5 artifact statuses cleanly', () => {
  const html = buildSubmissionReceiptHtml({
    trackingCode: 'KMUTNB-2570-TEST99',
    year: 2570,
    status: 'SUBMITTED',
    titleTh: 'ระบบตรวจจับความผิดปกติด้วย <AI>',
    categoryNameTh: 'ด้านวิศวกรรม เทคโนโลยี ปัญญาประดิษฐ์ และอุปกรณ์อัจฉริยะ',
    educationLevelNameTh: 'อุดมศึกษา',
    teamName: 'KMUTNB Builders',
    affiliation: 'มจพ.',
    memberDetails: [{ fullName: 'นาย ก' }, { fullName: 'นางสาว ข' }],
    primaryCoordinator: {
      name: 'นาย ก',
      email: 'coord@kmutnb.ac.th',
      phone: '0812345678',
    },
    artifacts: {
      proposalPdfUrl: '/api/uploads/files/2570/proposal/a.pdf',
      videoUrl: 'https://youtube.com/watch?v=abc',
      imageUrl: '/api/uploads/files/2570/image/b.png',
    },
  });

  assert.match(html, /KMUTNB-2570-TEST99/);
  assert.match(html, /&lt;AI&gt;/);
  assert.match(html, /นาย ก, นางสาว ข/);
  assert.match(html, /coord@kmutnb\.ac\.th/);
  assert.match(html, /แนบไฟล์แล้ว/);
  assert.match(html, /ยังไม่ได้แนบ/);
});
