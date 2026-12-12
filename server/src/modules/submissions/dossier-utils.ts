import {
  maskPrizeBreakdown,
  maskRoyalTrophyText,
  resolvePublicTrophyFields,
} from '../config/competition-defaults';

export interface NormalizedMember {
  fullName: string;
  role: string;
  idCard: string;
}

const INVALID_VIDEO_URL_MESSAGE =
  'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube, Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ';

export function validateVideoUrl(rawUrl: string | null | undefined): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  if (
    /[\u0000-\u001F\u007F\s]/.test(trimmed) ||
    trimmed.startsWith('//') ||
    /^(?:javascript|data|vbscript|file):/i.test(trimmed)
  ) {
    return { valid: false, normalized: trimmed, error: INVALID_VIDEO_URL_MESSAGE };
  }

  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/uploads/')) {
    if (trimmed.includes('..')) {
      return { valid: false, normalized: trimmed, error: INVALID_VIDEO_URL_MESSAGE };
    }
    return { valid: true, normalized: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname)) {
      return { valid: true, normalized: trimmed };
    }
  } catch {
    // Fall through to invalid result
  }

  return { valid: false, normalized: trimmed, error: INVALID_VIDEO_URL_MESSAGE };
}

export function maskIdCard(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';

  const digitsOnly = cleaned.replace(/-/g, '');
  if (/^\d{13}$/.test(digitsOnly)) {
    return `${digitsOnly[0]}-${digitsOnly.slice(1, 5)}-XXXXX-XX-X`;
  }

  if (cleaned.length >= 4) {
    const middleMask = 'X'.repeat(Math.max(3, cleaned.length - 4));
    return `${cleaned.slice(0, 2)}${middleMask}${cleaned.slice(-2)}`;
  }

  return 'XXXX';
}

export function maskPhone(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';

  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length === 10) {
    return `${digitsOnly.slice(0, 3)}-XXX-${digitsOnly.slice(6)}`;
  }

  if (cleaned.length >= 6) {
    return `${cleaned.slice(0, 3)}-XXX-${cleaned.slice(-4)}`;
  }

  return 'XXX-XXX-XXXX';
}

export function maskEmail(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim();
  if (!cleaned || !cleaned.includes('@')) return '';

  const [localPart, domain] = cleaned.split('@');
  if (!localPart || !domain) return '';

  return `${localPart[0]}***@${domain}`;
}

export function normalizeMembersInput(
  members: unknown,
  fallbackName: string
): NormalizedMember[] {
  const result: NormalizedMember[] = [];

  if (Array.isArray(members)) {
    members.forEach((item, idx) => {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed) {
          result.push({
            fullName: trimmed,
            role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก',
            idCard: '',
          });
        }
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const fullName = String(obj.fullName || obj.name || '').trim();
        if (fullName) {
          result.push({
            fullName,
            role: String(obj.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')).trim(),
            idCard: String(obj.idCard || '').trim(),
          });
        }
      }
    });
  } else if (typeof members === 'string') {
    members
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean)
      .forEach((name, idx) => {
        result.push({
          fullName: name,
          role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก',
          idCard: '',
        });
      });
  }

  if (result.length === 0) {
    result.push({
      fullName: fallbackName || 'หัวหน้าทีม',
      role: 'หัวหน้าทีม',
      idCard: '',
    });
  }

  return result;
}

export function formatDossierResponse(found: any, isOwnerOrAdmin: boolean) {
  const rawMembers: Array<any> = Array.isArray(found.members) ? found.members : [];

  const memberDetails = rawMembers.map((m, idx) => ({
    orderIndex: m.orderIndex || idx + 1,
    fullName: m.fullName,
    role: m.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก'),
    idCard: isOwnerOrAdmin ? m.idCard || '' : maskIdCard(m.idCard),
  }));

  const proposalPdfUrl = found.proposalPdfUrl || found.documentUrl || '';
  const videoUrl = found.videoUrl || '';
  const posterUrl = found.posterUrl || '';
  const imageUrl = found.coverImage || found.image || '';
  const presentationUrl = found.presentationUrl || '';

  const round1Status =
    found.round1Status ||
    (['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(found.status) ? 'PASSED' : 'PENDING');
  const round2Status =
    found.round2Status ||
    (['FINALIST', 'AWARDED'].includes(found.status) ? 'PASSED' : 'PENDING');
  const round3Status =
    found.round3Status || (found.status === 'AWARDED' ? 'PASSED' : 'PENDING');
  const rawRound3Result = found.round3Result || found.awardNameTh || '';
  const yearNum = found.competitionYear?.year || 2570;
  const royalTrophyPublished = Boolean(found.competitionYear?.royalTrophyPublished);
  const isRoyalTrophy = Boolean(
    found.competitionYearLevel?.isRoyalTrophy ??
      (yearNum <= 2569 ||
        found.educationLevel?.code === 'general_public' ||
        found.educationLevel?.code === 'higher_and_above')
  );
  const { trophyTitleTh, trophyShortTh } = resolvePublicTrophyFields({
    isRoyalTrophy,
    royalTrophyPublished,
    trophyTitleTh: found.competitionYearLevel?.trophyTitleTh,
    trophyShortTh: found.competitionYearLevel?.trophyShortTh,
  });
  const round3Result = maskRoyalTrophyText(rawRound3Result, royalTrophyPublished);
  const awardNameTh = maskRoyalTrophyText(found.awardNameTh || '', royalTrophyPublished);
  const feedback = found.feedback
    ? maskRoyalTrophyText(found.feedback, royalTrophyPublished)
    : 'เอกสารเรียบร้อย อยู่ระหว่างการพิจารณาจากคณะกรรมการ';
  const prizeDetails = found.prizeDetails
    ? maskRoyalTrophyText(found.prizeDetails, royalTrophyPublished)
    : '';

  return {
    id: found.id,
    userId: isOwnerOrAdmin ? found.userId || '' : '',
    canEditArtifacts: Boolean(isOwnerOrAdmin),
    trackingCode: found.trackingCode,
    titleTh: found.titleTh,
    titleEn: found.titleEn || '',
    category: found.category?.code || '',
    categoryNameTh:
      found.competitionYearCategory?.customNameTh || found.category?.nameTh || '',
    categoryNameEn: found.category?.nameEn || '',
    educationLevel: found.educationLevel?.code || '',
    educationLevelNameTh:
      found.competitionYearLevel?.customNameTh || found.educationLevel?.nameTh || '',
    royalTrophyPublished,
    isRoyalTrophy,
    trophyTitleTh,
    trophyShortTh,
    teamName: found.teamName,
    affiliation: found.affiliation || found.institution || '',
    institution: found.institution || found.affiliation || '',
    advisorName: found.advisorName || '',
    abstractTh: found.abstractTh || '',
    abstractEn: found.abstractEn || '',
    status: found.status,
    awardTier: found.awardTier || null,
    awardNameTh,
    prizeDetails,
    round1Status,
    round2Status,
    round3Status,
    round3Result,
    rounds: {
      round1: {
        label: 'รอบคัดเลือกเอกสาร',
        status: round1Status,
      },
      round2: {
        label: 'รอบการประกวดออนไลน์',
        status: round2Status,
      },
      round3: {
        label: 'รอบตัดสิน',
        status: round3Status,
        result: round3Result,
      },
    },
    primaryCoordinator: {
      name: found.primaryCoordName || '',
      idCard: isOwnerOrAdmin
        ? found.primaryCoordIdCard || ''
        : maskIdCard(found.primaryCoordIdCard),
      phone: isOwnerOrAdmin
        ? found.primaryCoordPhone || ''
        : maskPhone(found.primaryCoordPhone),
      email: isOwnerOrAdmin
        ? found.primaryCoordEmail || ''
        : maskEmail(found.primaryCoordEmail),
    },
    secondaryCoordinator: {
      name: found.secondaryCoordName || '',
      idCard: isOwnerOrAdmin
        ? found.secondaryCoordIdCard || ''
        : maskIdCard(found.secondaryCoordIdCard),
      phone: isOwnerOrAdmin
        ? found.secondaryCoordPhone || ''
        : maskPhone(found.secondaryCoordPhone),
      email: isOwnerOrAdmin
        ? found.secondaryCoordEmail || ''
        : maskEmail(found.secondaryCoordEmail),
    },
    artifacts: {
      proposalPdfUrl,
      videoUrl,
      posterUrl,
      imageUrl,
      presentationUrl,
    },
    coverImage: imageUrl,
    videoUrl,
    documentUrl: proposalPdfUrl,
    posterUrl,
    presentationUrl,
    submittedAt: found.submittedAt,
    updatedAt: found.updatedAt,
    year: found.competitionYear?.year || 2570,
    members: rawMembers.map((m) => m.fullName),
    memberDetails,
    feedback,
  };
}

export function maskSubmissionRecordForApi(found: any) {
  const formatted = formatDossierResponse(found, true);
  const isPub = formatted.royalTrophyPublished;

  return {
    ...found,
    ...formatted,
    competitionYear: found.competitionYear
      ? {
          ...found.competitionYear,
          grandPrize: maskRoyalTrophyText(found.competitionYear.grandPrize, isPub),
        }
      : found.competitionYear,
    competitionYearCategory: found.competitionYearCategory
      ? {
          ...found.competitionYearCategory,
          prizeSummary:
            found.competitionYearCategory.prizeSummary != null
              ? maskRoyalTrophyText(found.competitionYearCategory.prizeSummary, isPub)
              : found.competitionYearCategory.prizeSummary,
        }
      : found.competitionYearCategory,
    competitionYearLevel: found.competitionYearLevel
      ? {
          ...found.competitionYearLevel,
          trophyTitleTh: formatted.trophyTitleTh,
          trophyShortTh: formatted.trophyShortTh,
          prizeBreakdown: maskPrizeBreakdown(found.competitionYearLevel.prizeBreakdown, isPub),
        }
      : found.competitionYearLevel,
  };
}
