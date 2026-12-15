import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import {
  maskPrizeBreakdown,
  maskRoyalTrophyText,
  resolvePublicTrophyFields,
} from '../config/competition-defaults';
import {
  sanitizeStoredArtifactUrl,
  validateArtifactUrl,
} from '../../lib/url-validator';

export const MAX_TEAM_MEMBERS = 5;

const PII_ENC_PREFIX = 'enc:v1:';

function resolvePiiEncryptionKey(): Buffer {
  const rawKey = process.env.PII_ENCRYPTION_KEY?.trim();
  if (rawKey) {
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      return Buffer.from(rawKey, 'hex');
    }
    return createHash('sha256').update(rawKey, 'utf8').digest();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('PII_ENCRYPTION_KEY environment variable is required in production');
  }
  const devFallback = process.env.JWT_SECRET?.trim() || 'innoaward-dev-pii-key';
  return createHash('sha256').update(devFallback, 'utf8').digest();
}

export function encryptPii(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith(PII_ENC_PREFIX)) return cleaned;

  const key = resolvePiiEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(cleaned, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PII_ENC_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptPii(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return '';
  if (!cleaned.startsWith(PII_ENC_PREFIX)) {
    return cleaned; // Legacy plaintext fallback
  }
  const parts = cleaned.slice(PII_ENC_PREFIX.length).split(':');
  if (parts.length !== 3) return '';
  const [ivB64, tagB64, ctB64] = parts;
  if (!ivB64 || !tagB64 || !ctB64) return '';

  try {
    const key = resolvePiiEncryptionKey();
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ct = Buffer.from(ctB64, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export const MEMBER_STATUS_VALUES = ['FACULTY', 'STUDENT', 'GENERAL'] as const;
export const DEVELOPMENT_STATUS_VALUES = ['NEW', 'EXTENDED'] as const;
export const PRIOR_AWARD_VALUES = ['NONE', 'AWARDED'] as const;
export const PROTOTYPE_STAGE_VALUES = [
  'LAB_SIMULATED',
  'FIELD_TESTED',
  'READY_COMMERCIAL',
] as const;
export const TARGET_USER_VALUES = [
  'GOVERNMENT',
  'PRIVATE_INDUSTRY',
  'COMMUNITY_SOCIAL',
  'EDUCATION_OTHER',
] as const;
export const IP_STATUS_VALUES = ['NONE', 'PENDING', 'REGISTERED'] as const;
export const IP_TYPE_VALUES = [
  'PATENT',
  'PETTY_PATENT',
  'DESIGN_PATENT',
  'COPYRIGHT_OTHER',
] as const;

const MEMBER_STATUS_TH_MAP: Record<string, (typeof MEMBER_STATUS_VALUES)[number]> = {
  อาจารย์: 'FACULTY',
  'นักเรียน/นักศึกษา': 'STUDENT',
  นักเรียน: 'STUDENT',
  นักศึกษา: 'STUDENT',
  บุคคลทั่วไป: 'GENERAL',
};

export interface NormalizedMember {
  fullName: string;
  role: string;
  idCard: string;
  memberStatus: string;
}

export interface NormalizedScreeningFields {
  developmentStatus: string;
  developmentNote: string;
  priorAwardStatus: string;
  priorAwardDetail: string;
  prototypeStage: string;
  targetUsers: string[];
  targetUsersOther: string;
  ipStatus: string;
  ipType: string;
  ipApplicationNo: string;
  ipFilingDate: string;
}

export function normalizeMemberStatus(raw: unknown): {
  valid: boolean;
  value: string;
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { valid: true, value: '' };
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return { valid: true, value: '' };
  }

  const upper = trimmed.toUpperCase();
  if ((MEMBER_STATUS_VALUES as readonly string[]).includes(upper)) {
    return { valid: true, value: upper };
  }

  const mapped = MEMBER_STATUS_TH_MAP[trimmed];
  if (mapped) {
    return { valid: true, value: mapped };
  }

  return {
    valid: false,
    value: trimmed,
    error: 'สถานภาพสมาชิกทีมไม่ถูกต้อง กรุณาเลือก อาจารย์ นักเรียน/นักศึกษา หรือ บุคคลทั่วไป',
  };
}

function normalizeOptionalEnum(
  raw: unknown,
  allowed: readonly string[],
  errorMessage: string
): { valid: boolean; value: string; error?: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
  if (!trimmed) {
    return { valid: true, value: '' };
  }
  const upper = trimmed.toUpperCase();
  if (allowed.includes(upper)) {
    return { valid: true, value: upper };
  }
  return { valid: false, value: trimmed, error: errorMessage };
}

export function validateAndNormalizeScreeningInput(
  payload: Record<string, unknown>,
  isDraft: boolean
): { valid: boolean; error?: string; data: NormalizedScreeningFields } {
  const devRes = normalizeOptionalEnum(
    payload.developmentStatus,
    DEVELOPMENT_STATUS_VALUES,
    'สถานะการพัฒนาผลงานไม่ถูกต้อง'
  );
  if (!devRes.valid) {
    return { valid: false, error: devRes.error, data: emptyScreeningFields() };
  }

  let developmentNote = String(payload.developmentNote || '').trim();
  if (devRes.value === 'NEW') {
    developmentNote = '';
  } else if (!isDraft && devRes.value === 'EXTENDED' && !developmentNote) {
    return {
      valid: false,
      error: 'กรุณาระบุส่วนที่ปรับปรุงหรือพัฒนาเพิ่มเติมสำหรับผลงานที่พัฒนาต่อยอด',
      data: emptyScreeningFields(),
    };
  }

  const awardRes = normalizeOptionalEnum(
    payload.priorAwardStatus,
    PRIOR_AWARD_VALUES,
    'ข้อมูลประวัติการรับรางวัลไม่ถูกต้อง'
  );
  if (!awardRes.valid) {
    return { valid: false, error: awardRes.error, data: emptyScreeningFields() };
  }

  let priorAwardDetail = String(payload.priorAwardDetail || '').trim();
  if (awardRes.value === 'NONE') {
    priorAwardDetail = '';
  } else if (!isDraft && awardRes.value === 'AWARDED' && !priorAwardDetail) {
    return {
      valid: false,
      error: 'กรุณาระบุชื่อรางวัล หน่วยงานผู้จัด และปี พ.ศ. ที่เคยได้รับ',
      data: emptyScreeningFields(),
    };
  }

  const protoRes = normalizeOptionalEnum(
    payload.prototypeStage,
    PROTOTYPE_STAGE_VALUES,
    'ระดับความพร้อมของชิ้นงานต้นแบบไม่ถูกต้อง'
  );
  if (!protoRes.valid) {
    return { valid: false, error: protoRes.error, data: emptyScreeningFields() };
  }

  let targetUsers: string[] = [];
  if (payload.targetUsers !== undefined && payload.targetUsers !== null) {
    if (!Array.isArray(payload.targetUsers)) {
      return {
        valid: false,
        error: 'รูปแบบข้อมูลกลุ่มเป้าหมายผู้ใช้ประโยชน์ไม่ถูกต้อง',
        data: emptyScreeningFields(),
      };
    }
    const deduped = new Set<string>();
    for (const item of payload.targetUsers) {
      const code = String(item || '').trim().toUpperCase();
      if (!code) continue;
      if (!(TARGET_USER_VALUES as readonly string[]).includes(code)) {
        return {
          valid: false,
          error: 'กลุ่มเป้าหมายผู้ใช้ประโยชน์ที่เลือกไม่ถูกต้อง',
          data: emptyScreeningFields(),
        };
      }
      deduped.add(code);
    }
    targetUsers = Array.from(deduped);
  }

  const targetUsersOther = targetUsers.includes('EDUCATION_OTHER')
    ? String(payload.targetUsersOther || '').trim()
    : '';

  const ipStatusRes = normalizeOptionalEnum(
    payload.ipStatus,
    IP_STATUS_VALUES,
    'สถานภาพทรัพย์สินทางปัญญาไม่ถูกต้อง'
  );
  if (!ipStatusRes.valid) {
    return { valid: false, error: ipStatusRes.error, data: emptyScreeningFields() };
  }

  const ipTypeRes = normalizeOptionalEnum(
    payload.ipType,
    IP_TYPE_VALUES,
    'ประเภททรัพย์สินทางปัญญาไม่ถูกต้อง'
  );
  if (!ipTypeRes.valid) {
    return { valid: false, error: ipTypeRes.error, data: emptyScreeningFields() };
  }

  let ipType = ipTypeRes.value;
  let ipApplicationNo = String(payload.ipApplicationNo || '').trim();
  let ipFilingDate = String(payload.ipFilingDate || '').trim();

  if (ipStatusRes.value === 'NONE') {
    ipType = '';
    ipApplicationNo = '';
    ipFilingDate = '';
  } else if (
    !isDraft &&
    (ipStatusRes.value === 'PENDING' || ipStatusRes.value === 'REGISTERED') &&
    !ipType
  ) {
    return {
      valid: false,
      error: 'กรุณาเลือกประเภททรัพย์สินทางปัญญา',
      data: emptyScreeningFields(),
    };
  }

  return {
    valid: true,
    data: {
      developmentStatus: devRes.value,
      developmentNote,
      priorAwardStatus: awardRes.value,
      priorAwardDetail,
      prototypeStage: protoRes.value,
      targetUsers,
      targetUsersOther,
      ipStatus: ipStatusRes.value,
      ipType,
      ipApplicationNo,
      ipFilingDate,
    },
  };
}

function emptyScreeningFields(): NormalizedScreeningFields {
  return {
    developmentStatus: '',
    developmentNote: '',
    priorAwardStatus: '',
    priorAwardDetail: '',
    prototypeStage: '',
    targetUsers: [],
    targetUsersOther: '',
    ipStatus: '',
    ipType: '',
    ipApplicationNo: '',
    ipFilingDate: '',
  };
}

const INVALID_VIDEO_URL_MESSAGE =
  'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube, Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ';

export function validateVideoUrl(rawUrl: string | null | undefined): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  return validateArtifactUrl(rawUrl, INVALID_VIDEO_URL_MESSAGE);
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
            memberStatus: '',
          });
        }
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const fullName = String(obj.fullName || obj.name || '').trim();
        if (fullName) {
          const statusRes = normalizeMemberStatus(obj.memberStatus);
          result.push({
            fullName,
            role: String(obj.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')).trim(),
            idCard: String(obj.idCard || '').trim(),
            memberStatus: statusRes.valid ? statusRes.value : String(obj.memberStatus || '').trim(),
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
          memberStatus: '',
        });
      });
  }

  if (result.length === 0) {
    result.push({
      fullName: fallbackName || 'หัวหน้าทีม',
      role: 'หัวหน้าทีม',
      idCard: '',
      memberStatus: '',
    });
  }

  return result;
}

export function formatDossierResponse(found: any, isOwnerOrAdmin: boolean) {
  const rawMembers: Array<any> = Array.isArray(found.members) ? found.members : [];

  const memberDetails = isOwnerOrAdmin
    ? rawMembers.map((m, idx) => ({
        orderIndex: m.orderIndex || idx + 1,
        fullName: m.fullName,
        role: m.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก'),
        memberStatus: m.memberStatus || '',
        idCard: decryptPii(m.idCard),
      }))
    : [];

  const advisorName = isOwnerOrAdmin ? found.advisorName || '' : '';
  const advisorAffiliation = isOwnerOrAdmin ? found.advisorAffiliation || '' : '';
  const advisorPhone = isOwnerOrAdmin ? found.advisorPhone || '' : '';
  const advisorEmail = isOwnerOrAdmin ? found.advisorEmail || '' : '';

  const targetUsers = Array.isArray(found.targetUsers)
    ? found.targetUsers.map((v: unknown) => String(v || '').trim()).filter(Boolean)
    : [];

  const screening = isOwnerOrAdmin
    ? {
        developmentStatus: found.developmentStatus || '',
        developmentNote: found.developmentNote || '',
        priorAwardStatus: found.priorAwardStatus || '',
        priorAwardDetail: found.priorAwardDetail || '',
        prototypeStage: found.prototypeStage || '',
        targetUsers,
        targetUsersOther: found.targetUsersOther || '',
        ipStatus: found.ipStatus || '',
        ipType: found.ipType || '',
        ipApplicationNo: found.ipApplicationNo || '',
        ipFilingDate: found.ipFilingDate || '',
      }
    : {
        developmentStatus: found.developmentStatus || '',
        developmentNote: '',
        priorAwardStatus: found.priorAwardStatus || '',
        priorAwardDetail: '',
        prototypeStage: found.prototypeStage || '',
        targetUsers,
        targetUsersOther: '',
        ipStatus: '',
        ipType: '',
        ipApplicationNo: '',
        ipFilingDate: '',
      };

  const hasPrototypeConfirmed = Boolean(found.hasPrototypeConfirmed);
  const ipOriginalityConfirmed = Boolean(found.ipOriginalityConfirmed);
  const publicationConsentConfirmed = Boolean(found.publicationConsentConfirmed);
  const declarationsConfirmedAt = found.declarationsConfirmedAt || null;

  const isPublicShowcase =
    found.status === 'AWARDED' && found.competitionYear?.status === 'COMPLETED';

  const proposalPdfUrl = isOwnerOrAdmin
    ? sanitizeStoredArtifactUrl(found.proposalPdfUrl || found.documentUrl)
    : '';
  const videoUrl =
    isOwnerOrAdmin || isPublicShowcase ? sanitizeStoredArtifactUrl(found.videoUrl) : '';
  const posterUrl = isOwnerOrAdmin ? sanitizeStoredArtifactUrl(found.posterUrl) : '';
  const imageUrl =
    isOwnerOrAdmin || isPublicShowcase
      ? sanitizeStoredArtifactUrl(found.coverImage || found.image)
      : '';
  const presentationUrl = isOwnerOrAdmin
    ? sanitizeStoredArtifactUrl(found.presentationUrl)
    : '';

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
  const feedback = isOwnerOrAdmin
    ? found.feedback
      ? maskRoyalTrophyText(found.feedback, royalTrophyPublished)
      : 'เอกสารเรียบร้อย อยู่ระหว่างการพิจารณาจากคณะกรรมการ'
    : '';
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
    advisorName,
    advisorAffiliation,
    advisorPhone,
    advisorEmail,
    advisor: {
      name: advisorName,
      affiliation: advisorAffiliation,
      phone: advisorPhone,
      email: advisorEmail,
    },
    ...screening,
    screening,
    hasPrototypeConfirmed,
    ipOriginalityConfirmed,
    publicationConsentConfirmed,
    declarationsConfirmedAt,
    declarations: {
      hasPrototypeConfirmed,
      ipOriginalityConfirmed,
      publicationConsentConfirmed,
      confirmedAt: declarationsConfirmedAt,
    },
    teamSizeWarning: isOwnerOrAdmin ? memberDetails.length === 2 : false,
    abstractTh: isOwnerOrAdmin ? found.abstractTh || '' : '',
    abstractEn: isOwnerOrAdmin ? found.abstractEn || '' : '',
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
    primaryCoordinator: isOwnerOrAdmin
      ? {
          name: found.primaryCoordName || '',
          idCard: decryptPii(found.primaryCoordIdCard),
          phone: found.primaryCoordPhone || '',
          email: found.primaryCoordEmail || '',
        }
      : {
          name: '',
          idCard: '',
          phone: '',
          email: '',
        },
    secondaryCoordinator: isOwnerOrAdmin
      ? {
          name: found.secondaryCoordName || '',
          idCard: decryptPii(found.secondaryCoordIdCard),
          phone: found.secondaryCoordPhone || '',
          email: found.secondaryCoordEmail || '',
        }
      : {
          name: '',
          idCard: '',
          phone: '',
          email: '',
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
    members: isOwnerOrAdmin ? rawMembers.map((m) => m.fullName) : [],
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
    primaryCoordIdCard: formatted.primaryCoordinator.idCard,
    secondaryCoordIdCard: formatted.secondaryCoordinator.idCard,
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
