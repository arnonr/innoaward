import nodemailer, { type Transporter } from 'nodemailer';

export type MailKind = 'password_reset' | 'submission_confirmation' | 'submission_returned_draft' | 'judge_invitation' | 'smtp_smoke';

export interface OutboundMailRecord {
  kind: MailKind;
  to: string;
  cc?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  createdAt: string;
}

export const testEmailOutbox: OutboundMailRecord[] = [];

export function clearTestEmailOutbox(): void {
  testEmailOutbox.length = 0;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getAppPublicUrl(): string {
  const configured = process.env.APP_PUBLIC_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return process.env.NODE_ENV === 'production'
    ? 'https://technopark.kmutnb.ac.th/innoawards'
    : 'http://localhost:5173/innoawards';
}

export function getMailerReplyTo(): string {
  return process.env.EMAIL_REPLY_TO?.trim() || 'innoawards@technopark.kmutnb.ac.th';
}

function getMailerConfig() {
  const host = process.env.EMAIL_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.EMAIL_PORT) || 465;
  const user = process.env.EMAIL_USERNAME?.trim() || '';
  const pass = process.env.EMAIL_PASSWORD?.trim() || '';
  const fromName = process.env.EMAIL_FROM_NAME?.trim() || 'KMUTNB Innovation Awards 2027';
  const replyTo = getMailerReplyTo();
  const secure = port === 465;
  return { host, port, user, pass, fromName, replyTo, secure };
}

function createSmtpTransporter(): Transporter | null {
  const cfg = getMailerConfig();
  if (!cfg.user || !cfg.pass) return null;
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function normalizeOptionalEmail(value?: string | null): string | undefined {
  const cleaned = String(value || '').trim().toLowerCase();
  if (!cleaned) return undefined;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : undefined;
}

function buildDistinctCc(toEmail: string, candidateCc?: string | null): string | undefined {
  const toNorm = normalizeOptionalEmail(toEmail);
  const ccNorm = normalizeOptionalEmail(candidateCc);
  if (!ccNorm || ccNorm === toNorm) return undefined;
  return ccNorm;
}

function wrapEmailLayout(titleTh: string, bodyHtml: string): string {
  const contactEmail = normalizeOptionalEmail(getMailerReplyTo()) || 'innoawards@technopark.kmutnb.ac.th';
  return `<!doctype html>
<html lang="th">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#f8f5f0;font-family:'Sarabun',Arial,sans-serif;color:#111827;">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e5e0d5;border-radius:14px;overflow:hidden;">
    <div style="background:#0e1525;color:#ffffff;padding:20px 24px;border-bottom:3px solid #c2410c;">
      <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#f3c669;font-weight:700;">KMUTNB INNOVATION AWARDS 2027</div>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;">${escapeHtml(titleTh)}</h1>
    </div>
    <div style="padding:24px;font-size:15px;line-height:1.65;">
      ${bodyHtml}
    </div>
    <div style="padding:14px 24px;background:#faf8f4;border-top:1px solid #e5e0d5;font-size:12px;color:#6b7280;">
      อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (KMUTNB Techno Park)<br/>
      หากมีข้อสงสัยหรือต้องการความช่วยเหลือ สามารถตอบกลับอีเมลนี้หรือติดต่อ <a href="mailto:${escapeHtml(contactEmail)}" style="color:#c2410c;text-decoration:none;font-weight:700;">${escapeHtml(contactEmail)}</a>
    </div>
  </div>
</body>
</html>`;
}

async function dispatchMail(record: Omit<OutboundMailRecord, 'createdAt'>): Promise<boolean> {
  const replyTo = normalizeOptionalEmail(record.replyTo) || normalizeOptionalEmail(getMailerReplyTo());
  const fullRecord: OutboundMailRecord = {
    ...record,
    ...(replyTo ? { replyTo } : {}),
    createdAt: new Date().toISOString(),
  };

  if (process.env.NODE_ENV === 'test' && process.env.SMTP_ALLOW_LIVE_TEST !== 'true') {
    testEmailOutbox.push(fullRecord);
    return true;
  }

  const cfg = getMailerConfig();
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.warn(`[mailer] skipped ${record.kind}: EMAIL_USERNAME or EMAIL_PASSWORD not configured`);
    return false;
  }

  try {
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.user}>`,
      to: record.to,
      ...(record.cc ? { cc: record.cc } : {}),
      ...(replyTo ? { replyTo } : {}),
      subject: record.subject,
      text: record.text,
      html: record.html,
    });
    return true;
  } catch (err: any) {
    const errCode = err?.code ? ` (${String(err.code)})` : '';
    const errMsg = err?.responseCode ? `SMTP ${String(err.responseCode)}` : String(err?.message || 'unknown error');
    console.error(`[mailer] failed to send ${record.kind}${errCode}: ${errMsg}`);
    return false;
  } finally {
    transporter.close();
  }
}

export async function verifyMailerConnection(): Promise<{ ok: boolean; host: string; port: number; user: string }> {
  const cfg = getMailerConfig();
  const transporter = createSmtpTransporter();
  if (!transporter) {
    throw new Error('EMAIL_USERNAME or EMAIL_PASSWORD is not configured');
  }
  try {
    await transporter.verify();
    return { ok: true, host: cfg.host, port: cfg.port, user: cfg.user };
  } finally {
    transporter.close();
  }
}

export async function sendPasswordResetEmail(params: {
  to: string;
  fullName?: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<boolean> {
  const recipient = String(params.to || '').trim();
  if (!recipient) return false;
  const safeName = params.fullName?.trim() || 'ผู้ใช้งานระบบ';
  const subject = '[KMUTNB Innovation Awards] ลิงก์ตั้งรหัสผ่านใหม่';
  const text = [
    `เรียน ${safeName},`,
    '',
    'ระบบได้รับคำขอตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณในโครงการ KMUTNB Innovation Awards 2027',
    `กรุณาเปิดลิงก์ด้านล่างภายใน ${params.expiresMinutes} นาที (ใช้งานได้ 1 ครั้ง):`,
    params.resetUrl,
    '',
    'หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที รหัสผ่านเดิมของคุณจะไม่ถูกเปลี่ยนแปลง',
  ].join('\n');

  const html = wrapEmailLayout(
    'คำขอตั้งรหัสผ่านใหม่',
    `<p>เรียน คุณ<strong>${escapeHtml(safeName)}</strong>,</p>
     <p>ระบบได้รับคำขอตั้งรหัสผ่านใหม่สำหรับบัญชีผู้ใช้งานของคุณ กรุณากดปุ่มด้านล่างภายใน <strong>${escapeHtml(params.expiresMinutes)} นาที</strong> (ลิงก์ใช้ได้เพียง 1 ครั้ง):</p>
     <p style="margin:22px 0;">
       <a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px;">ตั้งรหัสผ่านใหม่</a>
     </p>
     <p style="font-size:13px;color:#4b5563;">หากปุ่มใช้งานไม่ได้ กรุณาคัดลอกลิงก์นี้ไปวางในเบราว์เซอร์:<br/><a href="${escapeHtml(params.resetUrl)}" style="color:#c2410c;word-break:break-all;">${escapeHtml(params.resetUrl)}</a></p>
     <p style="font-size:13px;color:#6b7280;">หากคุณไม่ได้เป็นผู้ขอรีเซ็ตรหัสผ่าน สามารถละเว้นอีเมลฉบับนี้ได้ รหัสผ่านเดิมยังคงใช้งานได้ตามปกติ</p>`
  );

  return dispatchMail({ kind: 'password_reset', to: recipient, subject, text, html });
}

export async function sendSubmissionConfirmationEmail(params: {
  to: string;
  cc?: string | null;
  trackingCode: string;
  titleTh: string;
  categoryNameTh?: string;
  levelNameTh?: string;
  teamName?: string;
  year?: number;
  isUpdate?: boolean;
  statusUrl?: string;
}): Promise<boolean> {
  const recipient = String(params.to || '').trim();
  if (!recipient) return false;
  const cc = buildDistinctCc(recipient, params.cc);
  const yearLabel = params.year || 2570;
  const statusUrl = params.statusUrl || getAppPublicUrl();
  const actionLabel = params.isUpdate ? 'บันทึกการแก้ไขข้อมูลผลงานเรียบร้อยแล้ว' : 'ยืนยันการส่งผลงานเข้าประกวดเรียบร้อยแล้ว';
  const subject = `[KMUTNB Innovation Awards ${yearLabel}] ${params.isUpdate ? 'อัปเดตข้อมูลผลงาน' : 'ยืนยันการส่งผลงาน'} (${params.trackingCode})`;

  const text = [
    actionLabel,
    `รหัสติดตามผลงาน: ${params.trackingCode}`,
    `ชื่อผลงาน: ${params.titleTh}`,
    params.categoryNameTh ? `หมวดนวัตกรรม: ${params.categoryNameTh}` : '',
    params.levelNameTh ? `ประเภทการแข่งขัน: ${params.levelNameTh}` : '',
    params.teamName ? `ชื่อทีม: ${params.teamName}` : '',
    '',
    'คุณสามารถแก้ไขข้อมูลใบสมัครและไฟล์ประกอบได้เองจนถึงวันปิดรับสมัคร หรือก่อนที่เจ้าหน้าที่จะรับเข้าตรวจคัดกรอง',
    `ตรวจสอบสถานะและพิมพ์ใบยืนยันได้ที่: ${statusUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapEmailLayout(
    actionLabel,
    `<p>ระบบได้รับข้อมูลผลงานของคุณเรียบร้อยแล้ว โดยมีรายละเอียดดังนี้:</p>
     <div style="background:#faf8f4;border:1px solid #d6cfc2;border-radius:10px;padding:14px 16px;margin:14px 0;">
       <div style="font-size:12px;color:#6b7280;margin-bottom:4px;">รหัสติดตามผลงาน (Tracking Code)</div>
       <div style="font-family:monospace;font-size:20px;font-weight:800;color:#c2410c;">${escapeHtml(params.trackingCode)}</div>
     </div>
     <table style="width:100%;border-collapse:collapse;font-size:14px;">
       <tr><td style="padding:6px 0;color:#6b7280;width:140px;">ชื่อผลงาน:</td><td style="padding:6px 0;font-weight:700;">${escapeHtml(params.titleTh)}</td></tr>
       ${params.categoryNameTh ? `<tr><td style="padding:6px 0;color:#6b7280;">หมวดนวัตกรรม:</td><td style="padding:6px 0;">${escapeHtml(params.categoryNameTh)}</td></tr>` : ''}
       ${params.levelNameTh ? `<tr><td style="padding:6px 0;color:#6b7280;">ประเภทการแข่งขัน:</td><td style="padding:6px 0;">${escapeHtml(params.levelNameTh)}</td></tr>` : ''}
       ${params.teamName ? `<tr><td style="padding:6px 0;color:#6b7280;">ชื่อทีม:</td><td style="padding:6px 0;">${escapeHtml(params.teamName)}</td></tr>` : ''}
     </table>
     <p style="margin-top:16px;">ท่านสามารถกลับมาแก้ไขข้อมูลหรือเปลี่ยนไฟล์แนบได้ด้วยตนเองจนถึงวันปิดรับสมัคร (หรือก่อนเจ้าหน้าที่รับเข้าตรวจคัดกรอง)</p>
     <p style="margin:20px 0 0;">
       <a href="${escapeHtml(statusUrl)}" style="display:inline-block;background:#0e1525;color:#ffffff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:8px;">เข้าสู่ระบบ / ตรวจสอบสถานะผลงาน</a>
     </p>`
  );

  return dispatchMail({ kind: 'submission_confirmation', to: recipient, cc, subject, text, html });
}

export async function sendSubmissionReturnedDraftEmail(params: {
  to: string;
  cc?: string | null;
  trackingCode: string;
  titleTh: string;
  feedback?: string | null;
  portalUrl?: string;
}): Promise<boolean> {
  const recipient = String(params.to || '').trim();
  if (!recipient) return false;
  const cc = buildDistinctCc(recipient, params.cc);
  const portalUrl = params.portalUrl || getAppPublicUrl();
  const cleanFeedback = String(params.feedback || '').trim() || 'กรุณาตรวจสอบและแก้ไขข้อมูล/ไฟล์แนบตามเกณฑ์ก่อนกดส่งผลงานใหม่อีกครั้ง';
  const subject = `[KMUTNB Innovation Awards] เจ้าหน้าที่ส่งผลงานกลับให้แก้ไข (${params.trackingCode})`;

  const text = [
    `ผลงานรหัส ${params.trackingCode} (${params.titleTh}) ถูกส่งกลับเป็นสถานะ "ฉบับร่าง (Draft)" เพื่อให้คุณแก้ไขเพิ่มเติมและกดส่งใหม่`,
    '',
    `รายละเอียดจากเจ้าหน้าที่/คณะกรรมการ: ${cleanFeedback}`,
    '',
    `กรุณาเข้าสู่ระบบเพื่อแก้ไขและกด "ส่งผลงานฉบับสมบูรณ์" อีกครั้งก่อนวันปิดรับสมัคร: ${portalUrl}`,
  ].join('\n');

  const html = wrapEmailLayout(
    'แจ้งส่งผลงานกลับเพื่อแก้ไขข้อมูล (Draft)',
    `<p>ผลงานรหัส <strong style="font-family:monospace;color:#c2410c;">${escapeHtml(params.trackingCode)}</strong></p>
     <p style="font-weight:700;margin-top:0;">${escapeHtml(params.titleTh)}</p>
     <p>เจ้าหน้าที่ได้เปลี่ยนสถานะผลงานเป็น <strong>ฉบับร่าง (Draft)</strong> เพื่อให้ท่านปรับปรุงข้อมูลและกดส่งผลงานฉบับสมบูรณ์ใหม่อีกครั้งก่อนปิดรับสมัคร</p>
     <div style="background:#fff7ed;border:1px solid #fdba74;border-radius:10px;padding:12px 14px;margin:14px 0;">
       <strong style="color:#9a3412;display:block;margin-bottom:4px;">หมายเหตุ / รายการที่ต้องแก้ไข:</strong>
       <span>${escapeHtml(cleanFeedback)}</span>
     </div>
     <p style="margin:20px 0 0;">
       <a href="${escapeHtml(portalUrl)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:8px;">เข้าสู่ระบบเพื่อแก้ไขผลงาน</a>
     </p>`
  );

  return dispatchMail({ kind: 'submission_returned_draft', to: recipient, cc, subject, text, html });
}

export async function sendJudgeInvitationEmail(params: {
  to: string;
  fullName?: string;
  year?: number;
  categoryNames?: string[];
  setupPasswordUrl: string;
  portalUrl?: string;
  expiresHours?: number;
}): Promise<boolean> {
  const recipient = String(params.to || '').trim();
  if (!recipient) return false;
  const safeName = params.fullName?.trim() || 'คณะกรรมการผู้ทรงคุณวุฒิ';
  const yearLabel = params.year || 2570;
  const expiresHours = params.expiresHours ?? 72;
  const portalUrl = params.portalUrl || getAppPublicUrl();
  const categories = Array.isArray(params.categoryNames)
    ? params.categoryNames.map((c) => String(c || '').trim()).filter(Boolean)
    : [];
  const categorySummary =
    categories.length > 0 ? categories.join(', ') : 'รอผู้ดูแลระบบกำหนดหมวดนวัตกรรม';

  const subject = `[KMUTNB Innovation Awards ${yearLabel}] เชิญร่วมเป็นคณะกรรมการประเมินผลงานและลิงก์เข้าสู่ระบบ`;

  const text = [
    `เรียน ${safeName},`,
    '',
    `อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ ขอเรียนเชิญท่านร่วมเป็นคณะกรรมการประเมินผลงาน โครงการ KMUTNB Innovation Awards ประจำปี ${yearLabel}`,
    '',
    `อีเมลเข้าสู่ระบบ: ${recipient}`,
    `กลุ่มนวัตกรรมที่รับผิดชอบ: ${categorySummary}`,
    '',
    `กรุณาตั้งรหัสผ่านสำหรับเข้าใช้งานผ่านลิงก์ด้านล่าง (ใช้ได้ 1 ครั้ง ภายใน ${expiresHours} ชั่วโมง):`,
    params.setupPasswordUrl,
    '',
    `หากท่านเคยตั้งรหัสผ่านแล้ว สามารถเข้าสู่ระบบโดยตรงได้ที่: ${portalUrl}`,
    '',
    'ขั้นตอนการใช้งานอย่างย่อ:',
    '1. เข้าสู่ระบบด้วยอีเมลและรหัสผ่านของท่าน',
    '2. กดปุ่ม "ประเมินผลงาน" ที่แถบเมนูด้านบน',
    '3. เลือกรอบการประเมิน ตรวจเอกสาร/วิดีโอ และให้คะแนน 0–5 (ระบบ Blind Scoring)',
  ].join('\n');

  const categoryListHtml =
    categories.length > 0
      ? `<ul style="margin:6px 0 0;padding-left:20px;color:#111827;">${categories
          .map((c) => `<li style="margin-bottom:2px;">${escapeHtml(c)}</li>`)
          .join('')}</ul>`
      : `<div style="margin-top:4px;color:#6b7280;">รอผู้ดูแลระบบกำหนดหมวดนวัตกรรม</div>`;

  const html = wrapEmailLayout(
    `เชิญร่วมเป็นคณะกรรมการประเมินผลงาน ประจำปี ${yearLabel}`,
    `<p>เรียน คุณ<strong>${escapeHtml(safeName)}</strong>,</p>
     <p>อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ ขอเรียนเชิญท่านร่วมเป็นคณะกรรมการประเมินผลงานในโครงการ <strong>KMUTNB Innovation Awards ประจำปี ${escapeHtml(yearLabel)}</strong></p>
     <div style="background:#faf8f4;border:1px solid #d6cfc2;border-radius:10px;padding:14px 16px;margin:16px 0;">
       <div style="font-size:13px;color:#6b7280;">อีเมลสำหรับเข้าสู่ระบบ</div>
       <div style="font-family:monospace;font-size:15px;font-weight:700;color:#111827;margin-bottom:10px;">${escapeHtml(recipient)}</div>
       <div style="font-size:13px;color:#6b7280;">กลุ่มนวัตกรรมที่รับผิดชอบ</div>
       ${categoryListHtml}
     </div>
     <p style="margin:20px 0;">
       <a href="${escapeHtml(params.setupPasswordUrl)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px;">ตั้งรหัสผ่านและเข้าสู่ระบบกรรมการ</a>
     </p>
     <p style="font-size:13px;color:#4b5563;">ลิงก์ตั้งรหัสผ่านนี้ใช้ได้ <strong>1 ครั้ง ภายใน ${escapeHtml(expiresHours)} ชั่วโมง</strong> หากปุ่มใช้งานไม่ได้ กรุณาคัดลอกลิงก์ด้านล่างไปเปิดในเบราว์เซอร์:<br/>
       <a href="${escapeHtml(params.setupPasswordUrl)}" style="color:#c2410c;word-break:break-all;">${escapeHtml(params.setupPasswordUrl)}</a>
     </p>
     <p style="font-size:13px;color:#4b5563;">หากท่านมีรหัสผ่านอยู่แล้ว สามารถเข้าสู่ระบบโดยตรงได้ที่ <a href="${escapeHtml(portalUrl)}" style="color:#0e1525;font-weight:700;">${escapeHtml(portalUrl)}</a></p>
     <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;margin-top:16px;font-size:13px;color:#374151;">
       <strong style="display:block;margin-bottom:6px;color:#0e1525;">ขั้นตอนการใช้งานอย่างย่อ:</strong>
       <ol style="margin:0;padding-left:18px;">
         <li>เข้าสู่ระบบด้วยอีเมลและรหัสผ่านของท่าน</li>
         <li>กดปุ่ม <strong>“ประเมินผลงาน”</strong> ที่แถบเมนูด้านบน</li>
         <li>เลือกรอบการประเมิน ตรวจเอกสาร/วิดีโอ และให้คะแนนระดับ 0–5 (ระบบ Blind Scoring)</li>
       </ol>
     </div>`
  );

  return dispatchMail({ kind: 'judge_invitation', to: recipient, subject, text, html });
}

export async function sendSmtpSmokeTestEmail(to: string): Promise<boolean> {
  const recipient = String(to || '').trim();
  if (!recipient) return false;
  const subject = '[KMUTNB Innovation Awards 2027] SMTP Verification Test';
  const text = `SMTP mailer verification succeeded at ${new Date().toISOString()}.`;
  const html = wrapEmailLayout(
    'ทดสอบการส่งอีเมลผ่าน SMTP สำเร็จ',
    `<p>ระบบ <strong>KMUTNB Innovation Awards 2027</strong> สามารถเชื่อมต่อและส่งอีเมลผ่าน Google Workspace SMTP ได้เรียบร้อยแล้ว (${escapeHtml(new Date().toISOString())})</p>`
  );
  return dispatchMail({ kind: 'smtp_smoke', to: recipient, subject, text, html });
}
