// Admin Operations & Option 1 Strict Round Gating Utilities

export const COMPETITION_YEAR_STATUS_OPTIONS = Object.freeze([
  Object.freeze({
    value: 'UPCOMING',
    labelTh: 'เตรียมเปิดรับสมัคร',
    descriptionTh: 'ยังไม่เปิดให้ส่งผลงาน ใช้สำหรับเตรียมโครงสร้างหมวดและเกณฑ์คะแนน',
    tone: 'neutral',
  }),
  Object.freeze({
    value: 'OPEN_FOR_SUBMISSION',
    labelTh: 'เปิดรับสมัครผลงาน',
    descriptionTh: 'ผู้สมัครสามารถส่งและแก้ไขผลงานได้ภายในกำหนดเวลาปิดรับสมัคร',
    tone: 'info',
  }),
  Object.freeze({
    value: 'REVIEWING',
    labelTh: 'กำลังพิจารณาตัดสิน',
    descriptionTh: 'ปิดรับสมัครทั่วไป คณะกรรมการสามารถให้คะแนนตามรอบที่มีสิทธิ์ได้',
    tone: 'warn',
  }),
  Object.freeze({
    value: 'FINALIST_ANNOUNCED',
    labelTh: 'ประกาศผลผู้เข้ารอบชิงชนะเลิศ',
    descriptionTh: 'เปิดเผยรายชื่อทีมที่เข้ารอบชิงชนะเลิศและเตรียมการตัดสินรอบสุดท้าย',
    tone: 'accent',
  }),
  Object.freeze({
    value: 'COMPLETED',
    labelTh: 'เสร็จสิ้นการแข่งขัน (ล็อกผล)',
    descriptionTh: 'ล็อกการให้คะแนน การลบคะแนน และการลบผลงาน เพื่อรักษาความถูกต้องของข้อมูลประวัติ',
    tone: 'success',
  }),
]);

const ROUND_1_STATUSES = new Set([
  'UNDER_REVIEW',
  'PASSED_FIRST_ROUND',
  'FINALIST',
  'AWARDED',
]);

const ROUND_2_STATUSES = new Set([
  'PASSED_FIRST_ROUND',
  'FINALIST',
  'AWARDED',
]);

const ROUND_3_STATUSES = new Set([
  'FINALIST',
  'AWARDED',
]);

/**
 * Option 1 strict gating: Stage 0 -> Round 1 -> Round 2 -> Round 3.
 * Returns per-round eligibility booleans and clear Thai lock reasons.
 */
export function getEligibleEvaluationRounds(sub) {
  const status = String(sub?.status || '').trim();
  const round1Status = String(sub?.round1Status || '').trim();
  const round2Status = String(sub?.round2Status || '').trim();

  const round1Eligible = ROUND_1_STATUSES.has(status);
  const round2Eligible =
    status !== 'DRAFT' &&
    status !== 'REJECTED' &&
    (round1Status === 'PASSED' || ROUND_2_STATUSES.has(status));
  const round3Eligible =
    status !== 'DRAFT' &&
    status !== 'REJECTED' &&
    (round2Status === 'PASSED' || ROUND_3_STATUSES.has(status));

  let round1Reason = '';
  if (!round1Eligible) {
    if (status === 'DRAFT') {
      round1Reason = 'ผลงานยังอยู่ในสถานะฉบับร่าง (Draft) ยังไม่ผ่านการคัดกรองเบื้องต้น';
    } else if (status === 'REJECTED') {
      round1Reason = 'ผลงานไม่ผ่านการคัดเลือก จึงไม่สามารถให้คะแนนรอบที่ 1 ได้';
    } else {
      round1Reason = 'ผลงานต้องผ่านการตรวจคัดกรองเบื้องต้นก่อนจึงจะให้คะแนนรอบที่ 1 ได้';
    }
  }

  let round2Reason = '';
  if (!round2Eligible) {
    if (status === 'DRAFT') {
      round2Reason = 'ผลงานยังอยู่ในสถานะฉบับร่าง (Draft) ยังไม่ผ่านการคัดเลือกรอบที่ 1';
    } else if (status === 'REJECTED') {
      round2Reason = 'ผลงานไม่ผ่านการคัดเลือก จึงไม่สามารถให้คะแนนรอบที่ 2 ได้';
    } else {
      round2Reason = 'ไม่สามารถให้คะแนนรอบที่ 2 ได้ เนื่องจากผลงานยังไม่ผ่านการคัดเลือกรอบที่ 1';
    }
  }

  let round3Reason = '';
  if (!round3Eligible) {
    if (status === 'DRAFT') {
      round3Reason = 'ผลงานยังอยู่ในสถานะฉบับร่าง (Draft) ยังไม่ผ่านการคัดเลือกรอบที่ 2';
    } else if (status === 'REJECTED') {
      round3Reason = 'ผลงานไม่ผ่านการคัดเลือก จึงไม่สามารถให้คะแนนรอบที่ 3 ได้';
    } else {
      round3Reason = 'ไม่สามารถให้คะแนนรอบที่ 3 ได้ เนื่องจากผลงานยังไม่ผ่านการคัดเลือกรอบที่ 2';
    }
  }

  return {
    ROUND_1: round1Eligible,
    ROUND_2: round2Eligible,
    ROUND_3: round3Eligible,
    reasons: {
      ROUND_1: round1Reason,
      ROUND_2: round2Reason,
      ROUND_3: round3Reason,
    },
  };
}

/**
 * Build the CSV export query URL for submissions or round scores.
 */
export function buildExportQueryUrl(
  apiBase,
  { year, type = 'submissions', round, category, educationLevel } = {}
) {
  const base = String(apiBase || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (year !== undefined && year !== null && String(year).trim() !== '') {
    params.set('year', String(year).trim());
  }
  const normalizedType = type === 'scores' ? 'scores' : 'submissions';
  params.set('type', normalizedType);
  if (normalizedType === 'scores' && round) {
    params.set('round', String(round).trim());
  }
  if (category && category !== 'all') {
    params.set('category', String(category).trim());
  }
  if (educationLevel && educationLevel !== 'all') {
    params.set('educationLevel', String(educationLevel).trim());
  }
  return `${base}/submissions/export?${params.toString()}`;
}

export function extractFilenameFromContentDisposition(headerValue, fallbackFilename) {
  const raw = String(headerValue || '').trim();
  if (!raw) return fallbackFilename || 'export.csv';

  const utf8Match = raw.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      if (decoded) return decoded;
    } catch {
      // fall through to filename=
    }
  }

  const plainMatch = raw.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    const candidate = plainMatch[1].trim();
    if (candidate) return candidate;
  }

  return fallbackFilename || 'export.csv';
}

/**
 * Perform an authenticated CSV download via fetch, validate response, read Content-Disposition filename,
 * and trigger browser blob download.
 */
export async function triggerAuthenticatedCsvDownload(
  url,
  fallbackFilename = 'innoaward-export.csv',
  authToken = ''
) {
  if (!url) {
    return { ok: false, message: 'ไม่พบ URL สำหรับส่งออกไฟล์ CSV' };
  }

  const headers = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

    if (!res.ok) {
      let message = `ส่งออกไฟล์ไม่สำเร็จ (HTTP ${res.status})`;
      try {
        const contentType = res.headers?.get?.('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (data?.message) message = data.message;
        } else {
          const text = await res.text();
          if (text && text.trim().startsWith('{')) {
            const parsed = JSON.parse(text);
            if (parsed?.message) message = parsed.message;
          }
        }
      } catch {
        // keep default message
      }
      return { ok: false, message };
    }

    const filename = extractFilenameFromContentDisposition(
      res.headers?.get?.('content-disposition'),
      fallbackFilename
    );
    const blob = await res.blob();

    if (
      typeof document !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function'
    ) {
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore revoke failures
        }
      }, 1000);
    }

    return {
      ok: true,
      filename,
      message: `ดาวน์โหลดไฟล์ ${filename} เรียบร้อยแล้ว`,
    };
  } catch {
    return {
      ok: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อส่งออกไฟล์ CSV ได้',
    };
  }
}

function quotaGroupOf(item) {
  const category = item.categoryCode || item.category || '__unknown_category__';
  const tier = item.educationLevelCode || item.educationLevel || '__unknown_tier__';
  return { key: `${category}::${tier}`, category, tier };
}

// Round 1 quota per (category × level): ceil(passed screening × percent / 100).
// Scores tied across the cutoff are not auto-selected; the admin picks among them.
// `rejected` are teams turned down after scoring: they count in the base but cannot be picked.
export function buildRoundOneQuotas(entries, percent, rejected = []) {
  const groups = new Map();
  for (const entry of entries || []) {
    const { key, category, tier } = quotaGroupOf(entry);
    if (!groups.has(key)) groups.set(key, { key, category, tier, entries: [] });
    groups.get(key).entries.push(entry);
  }
  const rejectedCounts = new Map();
  for (const item of rejected) {
    const { key } = quotaGroupOf(item);
    rejectedCounts.set(key, (rejectedCounts.get(key) || 0) + 1);
  }
  const pct = Math.max(0, Number(percent) || 0);
  return [...groups.values()]
    .map((group) => {
      const base = group.entries.length + (rejectedCounts.get(group.key) || 0);
      // toFixed absorbs float noise so an exact product is not rounded up a step
      const quota = Math.ceil(Number(((base * pct) / 100).toFixed(9)));
      const ranked = group.entries
        .filter((entry) => entry.avgScore !== null && entry.avgScore !== undefined)
        .sort(
          (a, b) =>
            Number(b.avgScore) - Number(a.avgScore) ||
            String(a.trackingCode || '').localeCompare(String(b.trackingCode || ''))
        );
      const firstOut = ranked[quota];
      const cutScore =
        quota > 0 && firstOut && Number(ranked[quota - 1].avgScore) === Number(firstOut.avgScore)
          ? Number(firstOut.avgScore)
          : null;
      const tied = cutScore === null ? [] : ranked.filter((e) => Number(e.avgScore) === cutScore);
      const selected = ranked.slice(0, quota).filter((e) => Number(e.avgScore) !== cutScore);
      return { ...group, base, quota, selected, tied };
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.tier.localeCompare(b.tier));
}

// Narrow a status-based round gate to the rounds a judge is assigned to for one category.
export function restrictRoundsToAssignments(gate, assignedByRound, categoryCode) {
  if (!assignedByRound) return gate;
  const next = { ...gate, reasons: { ...gate.reasons } };
  for (const round of ['ROUND_1', 'ROUND_2', 'ROUND_3']) {
    if (assignedByRound[round]?.includes(categoryCode)) continue;
    next[round] = false;
    next.reasons[round] = 'คุณไม่ได้รับมอบหมายให้ประเมินรอบนี้ในกลุ่มนวัตกรรมของผลงาน';
  }
  return next;
}

// Drop selected category filters that are not in `assigned`; returns `selected` itself if unchanged.
export function pruneToAssigned(selected, assigned) {
  const next = selected.filter((code) => assigned.includes(code));
  return next.length === selected.length ? selected : next;
}
