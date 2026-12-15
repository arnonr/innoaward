export function escapeReceiptHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATUS_LABELS_TH = {
  DRAFT: 'ฉบับร่าง (รอส่งฉบับสมบูรณ์)',
  SUBMITTED: 'ยื่นผลงานเรียบร้อย (รอตรวจคัดกรอง)',
  UNDER_REVIEW: 'อยู่ระหว่างการพิจารณาของคณะกรรมการ',
  PASSED_FIRST_ROUND: 'ผ่านการคัดเลือกรอบที่ 1 (รอส่ง POSTER รอบที่ 2)',
  FINALIST: 'ผู้ผ่านเข้ารอบชิงชนะเลิศ (Finalist)',
  AWARDED: 'ได้รับรางวัล',
  REJECTED: 'ไม่ผ่านการคัดเลือก',
};

export function buildSubmissionReceiptHtml(record, options = {}) {
  const rec = record && typeof record === 'object' ? record : {};
  const year = rec.year || options.year || 2570;
  const trackingCode = rec.trackingCode || 'KMUTNB-2570-PENDING';
  const statusKey = String(rec.status || 'SUBMITTED').toUpperCase();
  const statusTh = STATUS_LABELS_TH[statusKey] || statusKey;
  const titleTh = rec.titleTh || rec.projectNameTh || '—';
  const titleEn = rec.titleEn || rec.projectNameEn || '';
  const categoryName =
    rec.categoryNameTh || options.categoryNameTh || rec.category || '—';
  const levelName =
    rec.educationLevelNameTh || options.levelNameTh || rec.educationLevel || '—';
  const teamName = rec.teamName || '—';
  const affiliation = rec.affiliation || rec.institution || '—';
  const membersList = Array.isArray(rec.memberDetails) && rec.memberDetails.length > 0
    ? rec.memberDetails.map((m) => m?.fullName).filter(Boolean)
    : Array.isArray(rec.members)
      ? rec.members
          .map((m) => (typeof m === 'string' ? m : m?.fullName))
          .filter(Boolean)
      : [];
  const coordName = rec.primaryCoordinator?.name || rec.primaryCoordName || '—';
  const coordEmail = rec.primaryCoordinator?.email || rec.primaryCoordEmail || '—';
  const coordPhone = rec.primaryCoordinator?.phone || rec.primaryCoordPhone || '—';
  const submittedAtText = rec.submittedAt || new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const printedAtText = new Date().toLocaleString('th-TH');

  const artifacts = [
    { label: 'ข้อเสนอโครงการ (PDF)', present: Boolean(rec.artifacts?.proposalPdfUrl || rec.proposalPdfUrl || rec.documentUrl) },
    { label: 'คลิปวิดีโอสาธิตผลงาน', present: Boolean(rec.artifacts?.videoUrl || rec.videoUrl) },
    { label: 'ภาพถ่ายผลงาน / ชิ้นงานต้นแบบ', present: Boolean(rec.artifacts?.imageUrl || rec.coverImage) },
    { label: 'โปสเตอร์นำเสนอ (รอบที่ 2)', present: Boolean(rec.artifacts?.posterUrl || rec.posterUrl) },
    { label: 'สไลด์นำเสนอ (Presentation)', present: Boolean(rec.artifacts?.presentationUrl || rec.presentationUrl) },
  ];

  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>ใบยืนยันการส่งผลงาน ${escapeReceiptHtml(trackingCode)} — KMUTNB Innovation Awards ${escapeReceiptHtml(year)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Sarabun', 'TH Sarabun New', Arial, sans-serif;
      color: #111827;
      background: #ffffff;
      line-height: 1.55;
      font-size: 14px;
    }
    .sheet {
      max-width: 740px;
      margin: 0 auto;
      border: 1.5px solid #d1d5db;
      border-radius: 10px;
      overflow: hidden;
    }
    .header {
      background: #0e1525;
      color: #ffffff;
      padding: 18px 22px;
      border-bottom: 4px solid #c2410c;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
    }
    .kicker { font-size: 11px; letter-spacing: 0.08em; color: #f3c669; font-weight: 700; }
    .header h1 { margin: 4px 0 2px; font-size: 19px; }
    .code-box {
      background: #faf8f4;
      border: 1px solid #c2410c;
      border-radius: 8px;
      padding: 12px 16px;
      margin: 16px 22px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .code-val { font-family: monospace; font-size: 20px; font-weight: 800; color: #c2410c; }
    .section { padding: 14px 22px; border-bottom: 1px solid #e5e7eb; }
    .section:last-child { border-bottom: none; }
    .section h2 { margin: 0 0 8px; font-size: 14px; color: #0e1525; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 4px 0; vertical-align: top; }
    td.lbl { width: 165px; color: #4b5563; font-weight: 600; }
    ul { margin: 0; padding-left: 18px; }
    .ok { color: #166534; font-weight: 700; }
    .miss { color: #6b7280; }
    .footer {
      padding: 12px 22px;
      background: #f9fafb;
      font-size: 12px;
      color: #4b5563;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .no-print { text-align: right; max-width: 740px; margin: 0 auto 12px; }
    .btn-print {
      background: #c2410c; color: #fff; border: none; border-radius: 6px;
      padding: 8px 16px; font-size: 13px; font-weight: 700; cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
      .sheet { border: 1px solid #9ca3af; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" class="btn-print" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="kicker">KMUTNB INNOVATION AWARDS ${escapeReceiptHtml(year)}</div>
        <h1>ใบยืนยันการลงทะเบียนและส่งผลงานเข้าประกวด</h1>
        <div style="font-size:12px;color:#cbd5e1;">อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ</div>
      </div>
      <div style="text-align:right;font-size:12px;color:#f3c669;font-weight:700;">
        ปีการประกวด พ.ศ. ${escapeReceiptHtml(year)}
      </div>
    </div>

    <div class="code-box">
      <div>
        <div style="font-size:12px;color:#6b7280;">รหัสติดตามผลงาน (Tracking Code)</div>
        <div class="code-val">${escapeReceiptHtml(trackingCode)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px;color:#6b7280;">สถานะปัจจุบัน</div>
        <div style="font-weight:700;color:#111827;">${escapeReceiptHtml(statusTh)}</div>
      </div>
    </div>

    <div class="section">
      <h2>ข้อมูลผลงานนวัตกรรม</h2>
      <table>
        <tr><td class="lbl">ชื่อผลงาน (ภาษาไทย):</td><td><strong>${escapeReceiptHtml(titleTh)}</strong></td></tr>
        ${titleEn ? `<tr><td class="lbl">ชื่อผลงาน (English):</td><td>${escapeReceiptHtml(titleEn)}</td></tr>` : ''}
        <tr><td class="lbl">หมวดนวัตกรรม:</td><td>${escapeReceiptHtml(categoryName)}</td></tr>
        <tr><td class="lbl">ประเภทการแข่งขัน:</td><td>${escapeReceiptHtml(levelName)}</td></tr>
        <tr><td class="lbl">ชื่อทีม / กลุ่ม:</td><td>${escapeReceiptHtml(teamName)}</td></tr>
        <tr><td class="lbl">สถาบัน / สังกัด:</td><td>${escapeReceiptHtml(affiliation)}</td></tr>
        <tr><td class="lbl">วันที่บันทึกข้อมูล:</td><td>${escapeReceiptHtml(submittedAtText)}</td></tr>
      </table>
    </div>

    <div class="section">
      <h2>สมาชิกทีมและผู้ประสานงานหลัก</h2>
      <table>
        <tr><td class="lbl">รายชื่อสมาชิก:</td><td>${membersList.length > 0 ? escapeReceiptHtml(membersList.join(', ')) : '—'}</td></tr>
        <tr><td class="lbl">ผู้ประสานงานหลัก:</td><td>${escapeReceiptHtml(coordName)}</td></tr>
        <tr><td class="lbl">อีเมลติดต่อ:</td><td>${escapeReceiptHtml(coordEmail)}</td></tr>
        <tr><td class="lbl">เบอร์โทรศัพท์:</td><td>${escapeReceiptHtml(coordPhone)}</td></tr>
      </table>
    </div>

    <div class="section">
      <h2>สถานะไฟล์ประกอบผลงาน (5 รายการ)</h2>
      <ul>
        ${artifacts
          .map(
            (a) =>
              `<li>${escapeReceiptHtml(a.label)}: <span class="${a.present ? 'ok' : 'miss'}">${a.present ? 'แนบไฟล์แล้ว' : 'ยังไม่ได้แนบ'}</span></li>`
          )
          .join('\n        ')}
      </ul>
    </div>

    <div class="footer">
      <span>เอกสารอ้างอิงออกโดยระบบ KMUTNB Innovation Awards</span>
      <span>พิมพ์เมื่อ: ${escapeReceiptHtml(printedAtText)}</span>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableSubmissionReceipt(record, options = {}) {
  if (typeof window === 'undefined') return false;
  const html = buildSubmissionReceiptHtml(record, options);
  const win = window.open('', '_blank', 'width=880,height=920');
  if (!win) {
    if (typeof options.onBlocked === 'function') options.onBlocked();
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {}
  }, 250);
  return true;
}
