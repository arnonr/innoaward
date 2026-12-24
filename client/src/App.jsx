import React, { useState, useEffect, useRef, useMemo } from 'react';
import confetti from 'canvas-confetti';
const fireConfetti = typeof confetti?.create === 'function'
  ? confetti.create(undefined, { resize: true, useWorker: false })
  : confetti;
import {
  Search, CheckCircle2,
  FileText, Download, UserCheck, ShieldCheck, ChevronRight,
  ExternalLink, X, LogIn, UserPlus, Send, Save,
  BookOpen, Layers, Calendar, MapPin, Phone, Mail, Globe,
  Leaf, Users, Activity, Cpu, Building2, ArrowLeft, ArrowRight,
  User, CheckSquare, Menu, TrainFront, Bus, Clock, TriangleAlert,
  Play, Pause, Copy, Maximize2, Film, Plus, Trash2, Share2, Volume2, VolumeX, Eye, EyeOff,
  Printer, KeyRound
} from 'lucide-react';
import HeroCountdown from './components/HeroCountdown';
import {
  HonorCrestMark,
  TrophyChaliceMark,
  LaurelMedalMark,
  PrototypeCubeMark,
  AcademyMark,
  EditorialArrowUpRight,
  CompassMark,
} from './components/EditorialMarks';
import './App.css';
import ArtifactUploadField from './components/ArtifactUploadField';
import EditorialSelect from './components/EditorialSelect';
import PublicCriteriaExplorer from './components/PublicCriteriaExplorer';
import AdminCriteriaTreeEditor from './components/AdminCriteriaTreeEditor';
import AdminEvaluationInspector from './components/AdminEvaluationInspector';
import AdminSubmissionEditModal from './components/AdminSubmissionEditModal';
import AdminAnnouncementsManager from './components/AdminAnnouncementsManager';
import JudgeScoringPanel from './components/JudgeScoringPanel';
import JudgingLeaderboardPanel from './components/JudgingLeaderboardPanel';
import {
  COMPETITION_YEAR_STATUS_OPTIONS,
  buildExportQueryUrl,
  getEligibleEvaluationRounds,
  restrictRoundsToAssignments,
  pruneToAssigned,
  triggerAuthenticatedCsvDownload,
} from './components/adminOpsUtils';
import {
  calculateCriteriaTreeScore,
  getActiveLeavesForRound,
  getInitialLeafScoresForRound,
  resolveCategoryCriteriaTree,
  validateLeafScores,
} from './components/criteriaTreeUtils';
import {
  matchesMultiDomainFilter,
  matchesMultiValueFilter,
} from './components/editorialSelectUtils';
import { resolveServerUploadUrl, sanitizeSafeUrl } from './components/artifactUploadUtils';
import { openPrintableSubmissionReceipt } from './components/submissionReceiptUtils';
import {
  DOMAIN_CATALOG,
  DEFAULT_SHARED_CRITERIA,
  getDomainSampleWinners,
  mergeDynamicDomains,
  normalizeClientSharedCriteria,
} from './components/domainCatalog';
import {
  EVENT_PROMO_2570_ID,
  getPublicPromo2570Item,
  getPromo2570Chapters,
  getPromo2570ChapterByTime,
  isPromo2570Item,
} from './components/promo2570Meta';
import {
  FALLBACK_WINNERS_2569,
  createInitialSubmissionForm,
  validateSubmissionStep,
  buildSubmissionApiPayload,
  normalizeStatusDossier,
  normalizeDraftSubmission,
  getScreeningSummaryBadges,
  hydrateSubmissionFormFromServer,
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
  calculateWeightedRubricScore,
  validateRubricWeights,
  formatCategoryOptionLabel,
  DEFAULT_COMPETITION_LEVELS_2570,
  CATEGORY_LABELS_TH,
  LEVEL_LABELS_TH,
  isValidEmailFormat,
  isValidThaiPhone
} from './components/submissionDossierUtils';


const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:3001/api');

// Helper for public asset paths and server-uploaded artifact paths
const getAssetUrl = (path) =>
  sanitizeSafeUrl(
    resolveServerUploadUrl(path, API_BASE, import.meta.env.BASE_URL || '/'),
    { allowBlob: true }
  );

const stripIdCardsForStorage = (record) => {
  if (!record || typeof record !== 'object') return record;
  const stripPerson = (person) => {
    if (!person || typeof person !== 'object') return person;
    const { idCard: _omit, ...rest } = person;
    return rest;
  };
  const next = { ...record };
  if (Array.isArray(next.members)) {
    next.members = next.members.map(stripPerson);
  }
  if (Array.isArray(next.memberDetails)) {
    next.memberDetails = next.memberDetails.map(stripPerson);
  }
  if (next.primaryCoordinator && typeof next.primaryCoordinator === 'object') {
    next.primaryCoordinator = stripPerson(next.primaryCoordinator);
  }
  if (next.secondaryCoordinator && typeof next.secondaryCoordinator === 'object') {
    next.secondaryCoordinator = stripPerson(next.secondaryCoordinator);
  }
  if ('primaryCoordIdCard' in next) delete next.primaryCoordIdCard;
  if ('secondaryCoordIdCard' in next) delete next.secondaryCoordIdCard;
  return next;
};

// Official Brand Logos (Direct Official Image Assets)
const FacebookLogo = ({ size = 24, className = "" }) => (
  <img 
    src={getAssetUrl('/facebook.svg')} 
    alt="Facebook" 
    width={size} 
    height={size} 
    className={className}
    style={{ 
      width: `${size}px`, 
      height: `${size}px`, 
      objectFit: 'contain', 
      flexShrink: 0, 
      display: 'inline-block', 
      verticalAlign: 'middle',
      borderRadius: '50%'
    }}
  />
);

const LineLogo = ({ size = 24, className = "" }) => (
  <img 
    src={getAssetUrl('/line.svg')} 
    alt="LINE" 
    width={size} 
    height={size} 
    className={className}
    style={{ 
      width: `${size}px`, 
      height: `${size}px`, 
      objectFit: 'contain', 
      flexShrink: 0, 
      display: 'inline-block', 
      verticalAlign: 'middle',
      borderRadius: '4px'
    }}
  />
);

// Domain Definitions with Custom Background Images & Detailed Scope/Criteria
const DOMAIN_ICONS = {
  agri_food: Leaf,
  health_medtech: Activity,
  engineering_ai: Cpu,
  energy_env_material_bcg: CompassMark,
  quality_of_life_soft_power: CompassMark,
  energy_environment: CompassMark,
  food_agriculture: Leaf,
  social_economy: Users,
  medical_device: Activity,
  material: PrototypeCubeMark,
};

const DOMAIN_ICONS_BY_KEY = {
  Leaf,
  Activity,
  Cpu,
  Zap: CompassMark,
  Compass: CompassMark,
  Users,
  Box: PrototypeCubeMark,
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SUBMISSION_STATUS_META_TH = {
  DRAFT: { label: 'ฉบับร่าง', tone: 'warn' },
  SUBMITTED: { label: 'ส่งผลงานแล้ว', tone: 'info' },
  UNDER_REVIEW: { label: 'อยู่ระหว่างพิจารณา', tone: 'info' },
  PASSED_FIRST_ROUND: { label: 'ผ่านรอบที่ 1', tone: 'success' },
  FINALIST: { label: 'ผู้ผ่านเข้ารอบชิงชนะเลิศ', tone: 'success' },
  AWARDED: { label: 'ได้รับรางวัล', tone: 'honor' },
  REJECTED: { label: 'ไม่ผ่านการคัดเลือก', tone: 'danger' },
};

const getSubmissionStatusMeta = (status) => {
  const key = String(status || '').toUpperCase();
  return SUBMISSION_STATUS_META_TH[key] || { label: status || 'รอตรวจสอบ', tone: 'neutral' };
};

const ROUND_LABELS_TH = {
  ROUND_1: 'รอบที่ 1 (คัดเลือกเอกสาร)',
  ROUND_2: 'รอบที่ 2 (ออนไลน์และโปสเตอร์)',
  ROUND_3: 'รอบที่ 3 (รอบชิงชนะเลิศ)',
};

const AWARD_TIER_OPTIONS = [
  { value: 'GRAND_WINNER', labelTh: 'รางวัลชนะเลิศ' },
  { value: 'RUNNER_UP_1', labelTh: 'รองชนะเลิศอันดับ 1' },
  { value: 'RUNNER_UP_2', labelTh: 'รองชนะเลิศอันดับ 2' },
  { value: 'HONORABLE_MENTION', labelTh: 'รางวัลชมเชย' },
];

const isoToDatetimeLocal = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const bangkokMs = d.getTime() + 7 * 60 * 60 * 1000;
  const bd = new Date(bangkokMs);
  return `${bd.getUTCFullYear()}-${pad(bd.getUTCMonth() + 1)}-${pad(bd.getUTCDate())}T${pad(bd.getUTCHours())}:${pad(bd.getUTCMinutes())}`;
};

const datetimeLocalToIso = (localStr) => {
  if (!localStr) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(localStr)) {
    const withSec = localStr.length === 16 ? `${localStr}:00` : localStr;
    return `${withSec}+07:00`;
  }
  const d = new Date(localStr);
  return Number.isNaN(d.getTime()) ? localStr : d.toISOString();
};

const getImageDimensions = (srcPath, fallback = { width: 1920, height: 1080 }) => {
  const s = String(srcPath || '').split('?')[0];
  if (s.endsWith('/logo-68.png')) return { width: 262, height: 99 };
  if (s.endsWith('/hero-wordmark-2027.png')) return { width: 880, height: 205 };
  if (s.endsWith('/technopark-bg.jpg') || s.endsWith('/winner-eco.jpg') || s.endsWith('/winner-robot.jpg')) {
    return { width: 1024, height: 1024 };
  }
  if (s.endsWith('/domain-engineering.jpg') || s.endsWith('/domain-softpower.jpg') || s.endsWith('/hero-bg.jpg')) {
    return { width: 1376, height: 768 };
  }
  if (s.includes('/domain-')) return { width: 2752, height: 1536 };
  if (s.endsWith('/schedule-mrt-transit.jpg')) return { width: 1400, height: 787 };
  if (s.includes('/schedule-')) return { width: 1344, height: 756 };
  if (s.endsWith('/osbi-poster.jpg')) return { width: 1918, height: 1080 };
  return fallback;
};

const createEmptyCategoryForm = () => ({
  code: '',
  nameTh: '',
  nameEn: '',
  summaryTh: '',
  description: '',
  overlapHintTh: '',
  subTopics: [],
  exampleWorks: [],
  extraCriteria: [],
  color: '#C2410C',
  isActive: true,
});

const cloneSharedCriteriaState = (criteria) => {
  const normalized = normalizeClientSharedCriteria(criteria);
  return {
    headlineTh: normalized.headlineTh,
    summaryTh: normalized.summaryTh,
    eligibilitySummaryTh: normalized.eligibilitySummaryTh,
    admissionRules: normalized.admissionRules.map((rule) => ({
      key: rule.key,
      badgeTh: rule.badgeTh || '',
      titleTh: rule.titleTh,
      detailTh: rule.detailTh,
    })),
  };
};

// Project Poster Images & Video Assets for Awarded Works
const WINNER_IMAGES = {
  'sub-2026-01': '/osbi-poster.jpg',
  'KMUTNB-2569-0001': '/osbi-poster.jpg',
  'sub-2026-02': '/hdpe-poster.jpg',
  'KMUTNB-2569-0002': '/hdpe-poster.jpg',
  'sub-2026-03': '/growell-poster.jpg',
  'KMUTNB-2569-0003': '/growell-poster.jpg',
  'sub-2026-04': '/road-ai-poster.jpg',
  'KMUTNB-2569-0004': '/road-ai-poster.jpg',
  'sub-2026-05': '/geoweld-poster.jpg',
  'KMUTNB-2569-0005': '/geoweld-poster.jpg',
  'sub-2026-06': '/clara-poster.jpg',
  'KMUTNB-2569-0006': '/clara-poster.jpg',
  'event-highlight-hype-2569': '/highlight-2569-hype-poster.jpg',
  'EVENT-2569-HYPE': '/highlight-2569-hype-poster.jpg',
  [EVENT_PROMO_2570_ID]: '/promo-2570-poster.jpg',
  'PROMO-2570-OFFICIAL': '/promo-2570-poster.jpg'
};

const WINNER_VIDEOS = {
  'sub-2026-01': '/Osbi_ver2.mp4',
  'KMUTNB-2569-0001': '/Osbi_ver2.mp4',
  'sub-2026-02': '/hdpe-welding.mp4',
  'KMUTNB-2569-0002': '/hdpe-welding.mp4',
  'sub-2026-03': '/Growell.mp4',
  'KMUTNB-2569-0003': '/Growell.mp4',
  'sub-2026-04': '/road-ai.mp4',
  'KMUTNB-2569-0004': '/road-ai.mp4',
  'sub-2026-05': '/geoweld.mp4',
  'KMUTNB-2569-0005': '/geoweld.mp4',
  'sub-2026-06': '/clara.mp4',
  'KMUTNB-2569-0006': '/clara.mp4',
  'event-highlight-hype-2569': '/highlight-2569-hype.mp4',
  'EVENT-2569-HYPE': '/highlight-2569-hype.mp4',
  [EVENT_PROMO_2570_ID]: '/promo-2570.mp4',
  'PROMO-2570-OFFICIAL': '/promo-2570.mp4'
};

const WINNER_VIDEO_DURATIONS = {
  'sub-2026-01': '03:54',
  'KMUTNB-2569-0001': '03:54',
  'sub-2026-02': '02:46',
  'KMUTNB-2569-0002': '02:46',
  'sub-2026-03': '03:01',
  'KMUTNB-2569-0003': '03:01',
  'sub-2026-04': '02:48',
  'KMUTNB-2569-0004': '02:48',
  'sub-2026-05': '02:56',
  'KMUTNB-2569-0005': '02:56',
  'sub-2026-06': '02:59',
  'KMUTNB-2569-0006': '02:59',
  'event-highlight-hype-2569': '01:29',
  'EVENT-2569-HYPE': '01:29',
  [EVENT_PROMO_2570_ID]: '00:42',
  'PROMO-2570-OFFICIAL': '00:42'
};

const HONORARY_TROPHY_LABEL = 'ถ้วยรางวัลเกียรติยศ';
const ROYAL_TROPHY_SHORT_LABEL = 'ถ้วยพระราชทานฯ';
const ROYAL_TROPHY_FULL_LABEL =
  'ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี';

const resolveTierDisplayMeta = (lvl, royalTrophyPublished, topTrophyShort) => {
  const isRoyal = Boolean(lvl?.isRoyalTrophy);
  const trophyShort = lvl?.trophyShortTh || (isRoyal ? topTrophyShort : 'ถ้วยรางวัล มจพ.');
  const trophyTitle =
    lvl?.trophyTitleTh ||
    (isRoyal
      ? (royalTrophyPublished ? ROYAL_TROPHY_FULL_LABEL : HONORARY_TROPHY_LABEL)
      : 'ถ้วยรางวัล มจพ.');
  const totalPrize = Number(lvl?.totalPrizeAmount) || 0;
  const hasBreakdown = Array.isArray(lvl?.prizeBreakdown) && lvl.prizeBreakdown.length > 0;
  const breakdown = hasBreakdown
    ? lvl.prizeBreakdown
    : totalPrize === 105000 || totalPrize === 75000
    ? [
        { tier: 'GRAND_WINNER', labelTh: 'ชนะเลิศ', count: 1, amountEach: isRoyal ? 40000 : 30000, totalAmount: isRoyal ? 40000 : 30000, honorTextTh: `${trophyShort} + เกียรติบัตร` },
        { tier: 'RUNNER_UP_1', labelTh: 'รองชนะเลิศอันดับ 1', count: 1, amountEach: isRoyal ? 30000 : 20000, totalAmount: isRoyal ? 30000 : 20000, honorTextTh: 'เกียรติบัตร' },
        { tier: 'RUNNER_UP_2', labelTh: 'รองชนะเลิศอันดับ 2', count: 1, amountEach: isRoyal ? 20000 : 10000, totalAmount: isRoyal ? 20000 : 10000, honorTextTh: 'เกียรติบัตร' },
        { tier: 'HONORABLE_MENTION', labelTh: 'ชมเชย', count: 3, amountEach: 5000, totalAmount: 15000, honorTextTh: 'เกียรติบัตร' },
      ]
    : [
        { tier: 'GRAND_WINNER', labelTh: 'ชนะเลิศและรางวัลประจำประเภท', count: 1, amountEach: totalPrize, totalAmount: totalPrize, honorTextTh: `${trophyShort} + เกียรติบัตร` },
      ];
  const awardCount = breakdown.reduce((s, item) => s + (Number(item?.count) > 0 ? Number(item.count) : 1), 0);
  const championPrize = Number(breakdown[0]?.amountEach) || 0;
  return { isRoyal, trophyShort, trophyTitle, totalPrize, breakdown, awardCount, championPrize };
};

const normalizeAnnouncementsList = (items) =>
  items.map(ann => {
    let pdf = ann.pdfUrl;
    if (pdf === '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf') {
      pdf = '/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf';
    } else if (!pdf || pdf === '#' || pdf === '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf') {
      pdf = ann.id === 'ann-2027-01' ? '/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf' : '';
    }
    return { ...ann, pdfUrl: pdf };
  });

const getHighlightChapters = (isRoyalPublished) => [
  { id: 'hook', time: 0, timeLabel: '00:00', label: 'เปิดฉากนวัตกรรม' },
  { id: 'arena', time: 12.0, timeLabel: '00:12', label: 'บรรยากาศเวทีนำเสนอผลงาน' },
  { id: 'prototypes', time: 27.6, timeLabel: '00:28', label: 'ผลงานผู้ชนะรางวัล' },
  {
    id: 'royal_climax',
    time: 55.6,
    timeLabel: '00:56',
    label: isRoyalPublished ? 'ถ้วยพระราชทานฯ ปี 2570' : 'เกียรติยศเวทีปี 2570'
  }
];

const getPublicHighlightItem = (isRoyalPublished) => {
  if (isRoyalPublished) return EVENT_HIGHLIGHT_HYPE_2569;
  return {
    ...EVENT_HIGHLIGHT_HYPE_2569,
    prizeDetails:
      'ประมวลภาพการทำงานของ 6 ผลงานนวัตกรรมผู้ชนะรางวัล และพิธีมอบรางวัลเกียรติยศ ณ อาคารอุทยานเทคโนโลยี มจพ.',
    titleTh:
      'ประมวลภาพบรรยากาศการประกวดและพิธีมอบรางวัลเกียรติยศ ปี 2569',
    abstractTh:
      'วิดีโอสรุปภาพบรรยากาศการประกวดประจำปี 2569 รวบรวมช่วงเวลาการทำงานจริงของ 6 ผลงานนวัตกรรมที่คว้ารางวัล สลับกับบรรยากาศการนำเสนอผลงานรอบชิงชนะเลิศและวินาทีแห่งเกียรติยศในพิธีมอบรางวัล เพื่อสร้างแรงบันดาลใจสู่เวทีปี 2570'
  };
};

const EVENT_HIGHLIGHT_HYPE_2569 = {
  id: 'event-highlight-hype-2569',
  trackingCode: 'EVENT-2569-HYPE',
  year: 2569,
  awardTier: 'grand_winner',
  awardNameTh: 'วิดีโอสรุปภาพบรรยากาศและผลงานชนะเลิศ ปี 2569',
  awardNameEn: 'Official Event Highlight 2026',
  awardBadgeText: 'ประมวลภาพไฮไลท์ • 2569',
  prizeDetails: 'รวมภาพการทำงานจริงของ 6 ผลงานนวัตกรรมผู้ชนะรางวัล และพิธีรับถ้วยพระราชทานฯ ณ อาคารอุทยานเทคโนโลยี มจพ.',
  titleTh: 'ประมวลภาพบรรยากาศการประกวดและพิธีมอบถ้วยพระราชทานฯ ปี 2569',
  titleEn: 'KMUTNB INNOVATION AWARDS 2026 • OFFICIAL HIGHLIGHT',
  category: 'General Innovation',
  educationLevel: 'higher_and_above',
  teamName: 'อุทยานเทคโนโลยี มจพ. (KMUTNB Techno Park)',
  institution: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
  advisorName: 'อุทยานเทคโนโลยี มจพ.',
  abstractTh: 'วิดีโอประมวลภาพบรรยากาศการประกวดประจำปี 2569 รวบรวมช่วงเวลาการทำงานจริงของ 6 ผลงานนวัตกรรมที่คว้ารางวัล สลับกับบรรยากาศการนำเสนอผลงานรอบชิงชนะเลิศและวินาทีแห่งความภาคภูมิใจในพิธีรับถ้วยพระราชทานฯ เพื่อสร้างแรงบันดาลใจสู่เวทีปี 2570',
  coverImage: '/highlight-2569-hype-poster.jpg',
  videoUrl: '/highlight-2569-hype.mp4',
  videoDuration: '01:29'
};

const getWinnerPosterUrl = (w) => {
  if (!w) return getAssetUrl('/winner-robot.jpg');
  return getAssetUrl(
    WINNER_IMAGES[w.id] ||
    WINNER_IMAGES[w.trackingCode] ||
    w.coverImage ||
    w.image ||
    '/winner-robot.jpg'
  );
};

const getWinnerVideoInfo = (w) => {
  if (!w) return { type: 'preview', src: null, rawUrl: '', duration: '03:00' };
  const rawUrl = (WINNER_VIDEOS[w.id] || WINNER_VIDEOS[w.trackingCode] || w.videoUrl || '').trim();
  const duration = WINNER_VIDEO_DURATIONS[w.id] || WINNER_VIDEO_DURATIONS[w.trackingCode] || w.videoDuration || '02:45';

  if (!rawUrl) {
    return { type: 'preview', src: null, rawUrl: '', duration };
  }

  // Safe relative static/server video path
  if (rawUrl.startsWith('/')) {
    const safeRel = sanitizeSafeUrl(rawUrl);
    if (!safeRel) return { type: 'preview', src: null, rawUrl: '', duration };
    if (safeRel.startsWith('/api/uploads/') || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(safeRel)) {
      return {
        type: 'file',
        src: getAssetUrl(safeRel),
        rawUrl: safeRel,
        duration
      };
    }
    return { type: 'preview', src: null, rawUrl: safeRel, duration };
  }

  // Safe blob: URL for local video previews
  if (rawUrl.toLowerCase().startsWith('blob:')) {
    const safeBlob = sanitizeSafeUrl(rawUrl, { allowBlob: true });
    return safeBlob
      ? { type: 'file', src: safeBlob, rawUrl: safeBlob, duration }
      : { type: 'preview', src: null, rawUrl: '', duration };
  }

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocalHttp =
      parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');

    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      return { type: 'preview', src: null, rawUrl: '', duration };
    }

    if (parsed.protocol === 'https:') {
      if (
        host === 'youtube.com' ||
        host === 'www.youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'youtu.be'
      ) {
        let videoId = '';
        if (host === 'youtu.be') {
          const m = parsed.pathname.slice(1).match(/^([A-Za-z0-9_-]{6,})/);
          if (m) videoId = m[1];
        } else {
          const qId = parsed.searchParams.get('v');
          if (qId && /^[A-Za-z0-9_-]{6,}$/.test(qId)) {
            videoId = qId;
          } else {
            const pMatch = parsed.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{6,})/);
            if (pMatch) videoId = pMatch[1];
          }
        }
        if (videoId) {
          return {
            type: 'embed',
            src: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
            rawUrl: parsed.href,
            duration
          };
        }
      }

      if (host === 'drive.google.com') {
        const driveMatch = parsed.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/);
        if (driveMatch && driveMatch[1]) {
          return {
            type: 'embed',
            src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
            rawUrl: parsed.href,
            duration
          };
        }
      }
    }

    if (/\.(mp4|webm|ogg|mov)$/i.test(parsed.pathname)) {
      return {
        type: 'file',
        src: parsed.href,
        rawUrl: parsed.href,
        duration
      };
    }

    return {
      type: 'preview',
      src: null,
      rawUrl: parsed.protocol === 'https:' ? parsed.href : '',
      duration
    };
  } catch {
    return {
      type: 'preview',
      src: null,
      rawUrl: '',
      duration
    };
  }
};

// Official Seed / Fallback Data for Hall of Fame Winners (single source of truth in submissionDossierUtils)
const FALLBACK_WINNERS = FALLBACK_WINNERS_2569;

const getCategoryNameTh = (catOrWinner, customNameTh = '') => {
  if (catOrWinner && typeof catOrWinner === 'object') {
    if (typeof catOrWinner.categoryNameTh === 'string' && catOrWinner.categoryNameTh.trim()) {
      return catOrWinner.categoryNameTh.trim();
    }
    return getCategoryNameTh(catOrWinner.category, '');
  }
  if (typeof customNameTh === 'string' && customNameTh.trim()) {
    return customNameTh.trim();
  }
  const cat = catOrWinner;
  switch (cat) {
    case 'energy_environment': return 'Energy & Environment';
    case 'food_agriculture': return 'Food & Agriculture';
    case 'social_economy': return 'Social & Economy';
    case 'medical_device': return 'Medical Device';
    case 'material': return 'Material';
    case 'others': return 'อื่นๆ (Others)';
    default: return CATEGORY_LABELS_TH[cat] || cat || 'General Innovation';
  }
};

const getLevelNameTh = (levelOrWinner, year) => {
  if (levelOrWinner && typeof levelOrWinner === 'object') {
    if (typeof levelOrWinner.educationLevelNameTh === 'string' && levelOrWinner.educationLevelNameTh.trim()) {
      return levelOrWinner.educationLevelNameTh.trim();
    }
    return getLevelNameTh(levelOrWinner.educationLevel, levelOrWinner.year ?? year);
  }
  const levelCode = levelOrWinner;
  if (Number(year) <= 2569) {
    if (levelCode === 'below_higher') return 'ระดับต่ำกว่าอุดมศึกษา';
    if (levelCode === 'higher_and_above') return 'ระดับอุดมศึกษาและบุคคลทั่วไป';
  }
  return LEVEL_LABELS_TH[levelCode] || levelCode || 'บุคคลทั่วไป';
};

const renderAwardBadge = (w) => {
  const tier = w.awardTier || (w.id === 'sub-2026-01' ? 'grand_winner' : (w.id === 'sub-2026-02' ? 'runner_up_1' : (w.id === 'sub-2026-03' ? 'runner_up_2' : 'honorable_mention')));
  if (tier === 'grand_winner') {
    const isRoyal =
      typeof w.isRoyalTrophy === 'boolean'
        ? w.isRoyalTrophy
        : Number(w.year) <= 2569 || w.educationLevel === 'general_public' || w.educationLevel === 'higher_and_above';
    if (!isRoyal) {
      return (
        <span className="badge-royal is-kmutnb">
          <HonorCrestMark className="w-3.5 h-3.5" />
          <span>{w.awardBadgeText || `รางวัลชนะเลิศ • ${w.trophyShortTh || 'ถ้วยรางวัล มจพ.'}`}</span>
        </span>
      );
    }
    return (
      <span className="badge-royal is-honor">
        <HonorCrestMark className="w-3.5 h-3.5" />
        <span>
          {w.awardBadgeText ||
            `รางวัลชนะเลิศ • ${w.trophyShortTh || (Number(w.year) <= 2569 ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL)}`}
        </span>
      </span>
    );
  }
  if (tier === 'runner_up_1') {
    return (
      <span className="badge-royal is-kmutnb">
        <LaurelMedalMark className="w-3.5 h-3.5" />
        <span>{w.awardBadgeText || 'รองชนะเลิศอันดับ 1'}</span>
      </span>
    );
  }
  if (tier === 'runner_up_2') {
    return (
      <span className="badge-royal is-honor">
        <LaurelMedalMark className="w-3.5 h-3.5" />
        <span>{w.awardBadgeText || 'รองชนะเลิศอันดับ 2'}</span>
      </span>
    );
  }
  return (
    <span className="badge-category">
      <LaurelMedalMark className="w-3.5 h-3.5" />
      <span>{w.awardBadgeText || 'รางวัลชมเชย'}</span>
    </span>
  );
};

// Official Announcements Data
const ANNOUNCEMENTS = [
  {
    id: 'ann-2027-01',
    category: 'general',
    badgeText: 'ข่าวสารโครงการ',
    badgeClass: 'announcement-badge-general',
    date: '1 พฤศจิกายน 2569',
    title: 'เปิดรับสมัครข้อเสนอโครงการ KMUTNB Innovation Awards 2027 (ประจำปี 2570) ชิงถ้วยรางวัลเกียรติยศ และถ้วยรางวัล มจพ.',
    abstract: 'ขอเชิญชวนประชาชนทั่วไป นิสิตนักศึกษา และนักเรียนสายสามัญ/อาชีวศึกษา ส่งผลงานสิ่งประดิษฐ์และนวัตกรรมที่มีชิ้นงานต้นแบบ (Prototype) เข้าร่วมประกวด 3 ประเภทการแข่งขัน 5 หมวดนวัตกรรมเป้าหมาย ชิงถ้วยรางวัลเกียรติยศ (ประเภทบุคคลทั่วไป) ถ้วยรางวัล มจพ. (ประเภทอุดมศึกษาและต่ำกว่าอุดมศึกษา) และเงินรางวัลรวม 255,000 บาท เปิดรับสมัครตั้งแต่บัดนี้ – 28 ก.พ. 2570',
    pdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf',
    roster: []
  },
  {
    id: 'ann-2026-01',
    category: 'winners',
    badgeText: 'ประกาศผลรางวัลชนะเลิศ',
    badgeClass: 'announcement-badge-winners',
    date: 'มิถุนายน 2569',
    title: 'ประกาศผลการตัดสินรางวัลชนะเลิศ KMUTNB Innovation Awards 2026 (ประจำปี 2569) ครองถ้วยพระราชทานฯ',
    abstract: 'สรุปรายชื่อผลงานที่ได้รับรางวัลชนะเลิศ ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี และรางวัลเกียรติยศตามระดับการแข่งขัน ประจำปี 2569 (KMUTNB Innovation Awards 2026)',
    pdfUrl: '',
    roster: [
      { code: 'KMUTNB-2569-0001', title: 'ไทเทเนียมที่พิมพ์ 3 มิติเคลือบด้วยไฮโดรเจลกรดไฮยาลูรอนิกที่มีฤทธิ์ทางชีวภาพสำหรับการประยุกต์ใช้ทางด้านศัลยกรรมกระดูก', team: 'OsseBioMix', level: 'รางวัลชนะเลิศ • อุดมศึกษาและบุคคลทั่วไป' },
      { code: 'KMUTNB-2569-0002', title: 'เครื่องควบคุมและบันทึกผลการเชื่อมท่อ HDPE แบบ Butt Fusion', team: 'เขาชื่ออะไร', level: 'รองชนะเลิศอันดับ 1 • อุดมศึกษาและบุคคลทั่วไป' },
      { code: 'KMUTNB-2569-0003', title: 'Growell: สารจับใบชีวภาพเพื่อเพิ่มประสิทธิภาพการใช้สารทางเกษตร', team: 'Lucyne Innovia Lab', level: 'รองชนะเลิศอันดับ 2 • อุดมศึกษาและบุคคลทั่วไป' },
      { code: 'KMUTNB-2569-0004', title: 'ระบบกล้องติดยานพาหนะและเว็บแอปพลิเคชัน AI สำหรับวิเคราะห์ความเสียหายและประมาณการค่าซ่อมถนนคอนกรีต', team: 'ROAD AI', level: 'รางวัลชมเชย • ต่ำกว่าอุดมศึกษา' },
      { code: 'KMUTNB-2569-0005', title: 'แผ่นรองหลังแนวเชื่อมจีโอโพลิเมอร์ทนความร้อนสูงจากวัสดุเหลือทิ้งอุตสาหกรรม', team: 'GeoWeld', level: 'รางวัลชมเชย • อุดมศึกษาและบุคคลทั่วไป' },
      { code: 'KMUTNB-2569-0006', title: 'ระบบการตรวจคัดกรองโรคมะเร็งตับผ่านการวิเคราะห์สารประกอบอินทรีย์ระเหยง่ายในลมหายใจด้วยระบบปัญญาประดิษฐ์', team: 'CLARA', level: 'รางวัลชมเชย • ต่ำกว่าอุดมศึกษา' }
    ]
  }
];

// Default target deadline (can be overridden by VITE_SUBMISSION_DEADLINE or GET /api/config)
const DEFAULT_SUBMISSION_DEADLINE_ISO =
  import.meta.env.VITE_SUBMISSION_DEADLINE || '2027-02-28T23:59:59+07:00';

export default function App() {
  // Navigation & View Routing State
  const parseRoute = () => {
    const route = window.location.hash.replace(/^#\//, '');
    const [view] = route.split('#');
    if (view === 'winners' || view === 'halloffame') {
      return 'halloffame';
    }
    if (['guidelines', 'schedule', 'announcements', 'halloffame', 'contact'].includes(view)) {
      return view;
    }
    return 'home';
  };

  const parseResetTokenFromHash = () => {
    const rawHash = window.location.hash || '';
    if (!rawHash.startsWith('#/reset-password')) return '';
    const qIndex = rawHash.indexOf('?');
    if (qIndex === -1) return '';
    const params = new URLSearchParams(rawHash.slice(qIndex + 1));
    return (params.get('token') || '').trim();
  };

  const [currentView, setCurrentView] = useState(parseRoute());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeGuidelineSection, setActiveGuidelineSection] = useState(() => {
    const section = window.location.hash.split('#')[2];
    return ['eligibility', 'domains', 'prizes', 'standards', 'criteria'].includes(section) ? section : 'eligibility';
  });

  // Announcement Filters
  const [annCategory, setAnnCategory] = useState('all');
  const [annSearch, setAnnSearch] = useState('');

  // App Data States
  const [winners, setWinners] = useState([]);
  const [announcementsList, setAnnouncementsList] = useState(ANNOUNCEMENTS);
  const [authToken, setAuthToken] = useState('');

  const buildApiFetchOptions = (options = {}, tokenOverride = authToken) => {
    const activeToken = tokenOverride ?? authToken;
    return {
      credentials: 'include',
      ...options,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        ...(options.headers || {}),
      },
    };
  };

  // Hall of Fame Filters
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedDomains, setSelectedDomains] = useState([]);
  const [selectedLevels, setSelectedLevels] = useState([]);
  const [winnerSearch, setWinnerSearch] = useState('');
  
  // Modals
  const [selectedWinnerModal, setSelectedWinnerModal] = useState(null);
  const [playingCardId, setPlayingCardId] = useState(null);
  const [showPortalModal, setShowPortalModal] = useState(() => Boolean(parseResetTokenFromHash()));
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [portalTab, setPortalTab] = useState(() => (parseResetTokenFromHash() ? 'reset' : 'register')); // 'register' | 'login' | 'forgot' | 'reset' | 'submission'
  const [returnToStatusCode, setReturnToStatusCode] = useState('');
  const [resetPasswordToken, setResetPasswordToken] = useState(() => parseResetTokenFromHash());
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNotice, setForgotNotice] = useState('');
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetNotice, setResetNotice] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [adminResetForm, setAdminResetForm] = useState({ email: '', customPassword: '' });
  const [adminResetResult, setAdminResetResult] = useState(null);
  const [adminResetLoading, setAdminResetLoading] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showMyProjectsPanel, setShowMyProjectsPanel] = useState(true);
  const [confirmModal, setConfirmModal] = useState(null);

  // User & Forms
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('innoaward_user');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      try {
        localStorage.removeItem('innoaward_user');
      } catch {}
      return null;
    }
  });
  const [trackingSearch, setTrackingSearch] = useState('');
  const [statusResult, setStatusResult] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  const [regForm, setRegForm] = useState({
    email: '',
    password: '',
    fullName: '',
    phone: '',
    institution: '',
    educationLevel: 'general_public'
  });

  const [subForm, setSubForm] = useState(createInitialSubmissionForm);
  const [portalBaselineJson, setPortalBaselineJson] = useState(() => JSON.stringify(createInitialSubmissionForm()));
  const [submissionStep, setSubmissionStep] = useState(1);
  const [showLateArtifactEditor, setShowLateArtifactEditor] = useState(false);
  const [lateArtifactsForm, setLateArtifactsForm] = useState({ posterUrl: '', presentationUrl: '' });
  const [lateArtifactSaving, setLateArtifactSaving] = useState(false);
  const [lateArtifactNotice, setLateArtifactNotice] = useState('');
  const [lateArtifactError, setLateArtifactError] = useState('');
  const [invalidFieldId, setInvalidFieldId] = useState('');

  const [subSuccess, setSubSuccess] = useState(null);
  const [draftNotice, setDraftNotice] = useState('');
  const [copiedTrackingCode, setCopiedTrackingCode] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [submissionLoading, setSubmissionLoading] = useState(false);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [mySubmissionsLoading, setMySubmissionsLoading] = useState(false);
  const [submissionDeadlineIso, setSubmissionDeadlineIso] = useState(DEFAULT_SUBMISSION_DEADLINE_ISO);

  // Public Active-Year Config State (never overwritten when Judge/Admin inspects historical years)
  const [activeCompetitionYear, setActiveCompetitionYear] = useState(2570);
  const [royalTrophyPublished, setRoyalTrophyPublished] = useState(false);
  const currentYearMySubmissions = mySubmissions.filter(
    p => Number(p?.year || activeCompetitionYear) === Number(activeCompetitionYear)
  );
  const [sharedCriteria, setSharedCriteria] = useState(DEFAULT_SHARED_CRITERIA);
  const [dynamicCategories, setDynamicCategories] = useState(() =>
    DOMAIN_CATALOG.map((d, idx) => ({
      id: d.id,
      code: d.id,
      nameTh: d.titleTh,
      nameEn: d.titleEn,
      summaryTh: d.summaryTh || d.desc,
      descriptionTh: d.overview || d.desc,
      subTopics: d.subTopics,
      exampleWorks: d.exampleWorks,
      overlapHintTh: d.overlapHintTh,
      extraCriteria: d.extraCriteria || [],
      icon: d.iconKey,
      color: d.color,
      bgImage: d.bgImage,
      orderIndex: idx + 1,
      isActive: true
    }))
  );
  const [dynamicLevels, setDynamicLevels] = useState(DEFAULT_COMPETITION_LEVELS_2570);
  const [totalPrizePool, setTotalPrizePool] = useState(255000);
  const [totalAwardCount, setTotalAwardCount] = useState(18);

  // Judge & Admin Modal Year-Scoped Config State (bound to selectedJudgeYear)
  const [judgeRoyalTrophyPublished, setJudgeRoyalTrophyPublished] = useState(false);
  const [royalTrophyToggleDraft, setRoyalTrophyToggleDraft] = useState(false);
  const [royalTrophySaving, setRoyalTrophySaving] = useState(false);
  const [judgeSharedCriteria, setJudgeSharedCriteria] = useState(DEFAULT_SHARED_CRITERIA);
  const [judgeDynamicCategories, setJudgeDynamicCategories] = useState(() =>
    DOMAIN_CATALOG.map((d, idx) => ({
      id: d.id,
      code: d.id,
      nameTh: d.titleTh,
      nameEn: d.titleEn,
      summaryTh: d.summaryTh || d.desc,
      descriptionTh: d.overview || d.desc,
      subTopics: d.subTopics,
      exampleWorks: d.exampleWorks,
      overlapHintTh: d.overlapHintTh,
      extraCriteria: d.extraCriteria || [],
      icon: d.iconKey,
      color: d.color,
      bgImage: d.bgImage,
      orderIndex: idx + 1,
      isActive: true
    }))
  );
  const [sharedCriteriaForm, setSharedCriteriaForm] = useState(() =>
    cloneSharedCriteriaState(DEFAULT_SHARED_CRITERIA)
  );
  const [judgeDynamicLevels, setJudgeDynamicLevels] = useState(DEFAULT_COMPETITION_LEVELS_2570);
  const [judgeTotalPrizePool, setJudgeTotalPrizePool] = useState(255000);
  const [rubricCriteria, setRubricCriteria] = useState(DEFAULT_RUBRIC_CRITERIA);
  const [availableYears, setAvailableYears] = useState([
    { year: 2570, isCurrent: true, isActive: true, submissionDeadline: DEFAULT_SUBMISSION_DEADLINE_ISO },
    { year: 2569, isCurrent: false, isActive: false, submissionDeadline: '2026-02-28T23:59:59+07:00' }
  ]);
  const [selectedJudgeYear, setSelectedJudgeYear] = useState(2570);
  const [selectedJudgeYearStatus, setSelectedJudgeYearStatus] = useState('REVIEWING');
  const [yearStatusDraft, setYearStatusDraft] = useState('REVIEWING');
  const [yearStatusSaving, setYearStatusSaving] = useState(false);
  const [showJudgingModal, setShowJudgingModal] = useState(false);
  const [judgingTab, setJudgingTab] = useState('queue'); // 'queue' | 'leaderboard' | 'judges' | 'setup'
  const [leaderboardRound, setLeaderboardRound] = useState('ROUND_1');
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);
  const [announcementsRefreshKey, setAnnouncementsRefreshKey] = useState(0);
  const [exportingCsv, setExportingCsv] = useState('');
  const [deletingEvalId, setDeletingEvalId] = useState('');
  const [selectedBulkSubIds, setSelectedBulkSubIds] = useState([]);
  const [bulkStatusBusy, setBulkStatusBusy] = useState(false);
  const [editingAdminSubmission, setEditingAdminSubmission] = useState(null);
  const [editingJudge, setEditingJudge] = useState(null);
  const [editingJudgeSaving, setEditingJudgeSaving] = useState(false);
  const [newJudgeTempPasswordResult, setNewJudgeTempPasswordResult] = useState(null);
  const [sendingJudgeInviteId, setSendingJudgeInviteId] = useState('');
  const [categoryCriteriaTrees, setCategoryCriteriaTrees] = useState({});
  const [criteriaTreeSaving, setCriteriaTreeSaving] = useState(false);
  const [judgeRoundFilter, setJudgeRoundFilter] = useState('ROUND_1'); // 'all' | 'SCREENING' | 'ROUND_1' | 'ROUND_2' | 'ROUND_3'
  const [judgeAssignmentRound, setJudgeAssignmentRound] = useState('ROUND_1');
  const [judgeCategoryFilters, setJudgeCategoryFilters] = useState([]);
  const [judgeLevelFilters, setJudgeLevelFilters] = useState([]);
  const [judgingSubmissions, setJudgingSubmissions] = useState([]);
  const [judgeAssignedCategories, setJudgeAssignedCategories] = useState([]);
  const [judgeRoundAssignments, setJudgeRoundAssignments] = useState(null);
  const [judgingLoading, setJudgingLoading] = useState(false);
  const [judgingNotice, setJudgingNotice] = useState('');
  const [judgingError, setJudgingError] = useState('');
  const [judgeSearchQuery, setJudgeSearchQuery] = useState('');
  const [judgeUnscoredOnly, setJudgeUnscoredOnly] = useState(false);
  const [setupSubTab, setSetupSubTab] = useState('year_publish'); // 'year_publish' | 'categories_criteria' | 'awards_rules'
  const [expandedAbstractIds, setExpandedAbstractIds] = useState({});
  const [reassignOpenId, setReassignOpenId] = useState('');
  const [reassignTargetCategory, setReassignTargetCategory] = useState('');
  const [reassignConfirmState, setReassignConfirmState] = useState(null);
  const [reassignSaving, setReassignSaving] = useState(false);
  const [activeEvalSubmission, setActiveEvalSubmission] = useState(null);
  const [evalPanelMode, setEvalPanelMode] = useState('dossier'); // 'dossier' | 'scoring'
  const [evalRound, setEvalRound] = useState('ROUND_1');
  const [evalScores, setEvalScores] = useState({});
  const [evalComment, setEvalComment] = useState('');
  const [evalBaselineJson, setEvalBaselineJson] = useState('');
  const [evalShowValidation, setEvalShowValidation] = useState(false);
  const [evalMissingLeafCodes, setEvalMissingLeafCodes] = useState([]);
  const [evalSaving, setEvalSaving] = useState(false);
  const [judgesList, setJudgesList] = useState([]);
  const [newJudgeForm, setNewJudgeForm] = useState({
    email: '',
    fullName: '',
    password: '',
    phone: '',
    institution: '',
    categoryCodes: [], round: 'ROUND_1'
  });
  const [newCategoryForm, setNewCategoryForm] = useState(() => createEmptyCategoryForm());
  const [newLevelForm, setNewLevelForm] = useState({
    code: '',
    nameTh: '',
    nameEn: '',
    eligibleTh: '',
    trophyShortTh: 'ถ้วยรางวัล มจพ.',
    isRoyalTrophy: false,
    totalPrizeAmount: 75000,
    requiresPrototype: true
  });
  const [newYearForm, setNewYearForm] = useState({
    year: 2571,
    submissionDeadline: '2028-02-28T23:59:59+07:00',
    cloneFromYear: 2570
  });
  const [publishRoundForm, setPublishRoundForm] = useState({
    round: 'ROUND_1',
    title: '',
    abstract: ''
  });

  const visibleJudgeCategories =
    user?.role === 'JUDGE' && judgeAssignedCategories.length > 0
      ? judgeDynamicCategories.filter(cat =>
          judgeAssignedCategories.includes(cat.code || cat.id)
        )
      : judgeDynamicCategories;

  const getRoundGate = (sub) =>
    restrictRoundsToAssignments(
      getEligibleEvaluationRounds(sub),
      user?.role === 'JUDGE' ? judgeRoundAssignments : null,
      sub?.categoryCode || sub?.category
    );

  const getPublishQualifyingCount = (roundKey) =>
    judgingSubmissions.filter(sub => {
      if (sub.status === 'DRAFT' || sub.status === 'REJECTED') return false;
      if (roundKey === 'ROUND_1') {
        return (
          sub.round1Status === 'PASSED' ||
          ['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(sub.status)
        );
      }
      if (roundKey === 'ROUND_2') {
        return (
          sub.round2Status === 'PASSED' ||
          ['FINALIST', 'AWARDED'].includes(sub.status)
        );
      }
      if (roundKey === 'ROUND_3') {
        return sub.status === 'AWARDED';
      }
      return false;
    }).length;
  const [deadlineEditValue, setDeadlineEditValue] = useState(DEFAULT_SUBMISSION_DEADLINE_ISO);

  const deadlinePassed = isSubmissionDeadlinePassed(submissionDeadlineIso);
  const [isRegistrationExpired, setIsRegistrationExpired] = useState(() =>
    isSubmissionDeadlinePassed(DEFAULT_SUBMISSION_DEADLINE_ISO)
  );
  useEffect(() => {
    setIsRegistrationExpired(isSubmissionDeadlinePassed(submissionDeadlineIso));
  }, [submissionDeadlineIso]);

  const fetchConfigForYear = (yearParam = null, options = {}) => {
    const query = yearParam ? `?year=${encodeURIComponent(yearParam)}` : '';
    fetch(`${API_BASE}/config${query}`, buildApiFetchOptions({}, ''))
      .then(res => res.json())
      .then(data => {
        const yearsList = data?.years || data?.availableYears;
        if (Array.isArray(yearsList) && yearsList.length > 0) {
          setAvailableYears(yearsList);
        }

        const currentYearEntry = Array.isArray(yearsList)
          ? yearsList.find(y => y.isCurrent || y.isActive)
          : null;
        const resolvedEventStatus =
          data?.event?.status ||
          (Array.isArray(yearsList)
            ? yearsList.find(y => Number(y.year) === Number(yearParam || currentYearEntry?.year || 2570))?.status
            : null);
        if (resolvedEventStatus) {
          setSelectedJudgeYearStatus(resolvedEventStatus);
          setYearStatusDraft(resolvedEventStatus);
        }
        const resolvedCurrentYear = Number(
          currentYearEntry?.year || (!yearParam ? data?.event?.year : activeCompetitionYear) || 2570
        );
        const isPublicActiveYear =
          !yearParam ||
          options.syncPublic === true ||
          Number(yearParam) === resolvedCurrentYear;

        const isRoyalPub = Boolean(data?.event?.royalTrophyPublished);
        setJudgeRoyalTrophyPublished(isRoyalPub);
        if (isPublicActiveYear) {
          setRoyalTrophyPublished(isRoyalPub);
        }

        if (isPublicActiveYear) {
          const nextActiveYear = Number(data?.event?.year || resolvedCurrentYear || 2570);
          setActiveCompetitionYear(nextActiveYear);
          if (!yearParam) {
            setSelectedJudgeYear(nextActiveYear);
          }
          if (data?.event?.submissionDeadline) {
            setSubmissionDeadlineIso(data.event.submissionDeadline);
          }
        }

        if (data?.event?.submissionDeadline) {
          setDeadlineEditValue(data.event.submissionDeadline);
        }

        const categoriesList = data?.categories || data?.masters?.categories;
        const normalizedCats =
          Array.isArray(categoriesList) && categoriesList.length > 0
            ? categoriesList.map((c, idx) => ({
                ...c,
                code: c.code || c.id,
                id: c.id || c.code,
                orderIndex: c.orderIndex ?? idx + 1,
                isActive: c.isActive !== false
              }))
            : null;

        if (normalizedCats) {
          setJudgeDynamicCategories(normalizedCats);
          if (isPublicActiveYear) {
            setDynamicCategories(normalizedCats);
          }
        }

        const resolvedSharedCriteria = normalizeClientSharedCriteria(data?.sharedCriteria);
        setJudgeSharedCriteria(resolvedSharedCriteria);
        if (isPublicActiveYear) {
          setSharedCriteria(resolvedSharedCriteria);
        }

        const levelsList = data?.educationLevels || data?.masters?.educationLevels;
        const normalizedLvls =
          Array.isArray(levelsList) && levelsList.length > 0
            ? levelsList.map(lvl => {
                const parsedTotalPrize =
                  lvl.totalPrizeAmount !== '' &&
                  lvl.totalPrizeAmount !== null &&
                  lvl.totalPrizeAmount !== undefined &&
                  Number.isFinite(Number(lvl.totalPrizeAmount))
                    ? Math.max(0, Number(lvl.totalPrizeAmount))
                    : 0;
                return {
                  ...lvl,
                  code: lvl.code || lvl.id,
                  id: lvl.id || lvl.code,
                  isRoyalTrophy: Boolean(lvl.isRoyalTrophy),
                  trophyShortTh:
                    lvl.trophyShortTh ||
                    (lvl.isRoyalTrophy
                      ? (isRoyalPub ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL)
                      : 'ถ้วยรางวัล มจพ.'),
                  trophyTitleTh:
                    lvl.trophyTitleTh ||
                    (lvl.isRoyalTrophy
                      ? (isRoyalPub ? ROYAL_TROPHY_FULL_LABEL : HONORARY_TROPHY_LABEL)
                      : 'ถ้วยรางวัล มจพ.'),
                  totalPrizeAmount: parsedTotalPrize,
                  requiresPrototype: lvl.requiresPrototype !== false
                };
              })
            : null;

        const resolvedPool =
          typeof data?.totalPrizePool === 'number' && Number.isFinite(data.totalPrizePool)
            ? Math.max(0, data.totalPrizePool)
            : normalizedLvls
            ? normalizedLvls.reduce((acc, item) => acc + (Number(item.totalPrizeAmount) || 0), 0)
            : null;

        const resolvedAwardCount =
          typeof data?.totalAwardCount === 'number' && data.totalAwardCount >= 0
            ? data.totalAwardCount
            : normalizedLvls
            ? normalizedLvls.reduce((sum, item) => {
                const bd = Array.isArray(item.prizeBreakdown) ? item.prizeBreakdown : [];
                if (bd.length > 0) {
                  return sum + bd.reduce((s, p) => s + (Number(p?.count) > 0 ? Number(p.count) : 1), 0);
                }
                const amt = Number(item.totalPrizeAmount) || 0;
                return sum + (amt === 105000 || amt === 75000 ? 6 : 1);
              }, 0)
            : null;

        if (normalizedLvls) {
          setJudgeDynamicLevels(normalizedLvls);
          if (isPublicActiveYear) {
            setDynamicLevels(normalizedLvls);
          }
        }

        if (resolvedPool !== null) {
          setJudgeTotalPrizePool(resolvedPool);
          if (isPublicActiveYear) {
            setTotalPrizePool(resolvedPool);
          }
        }

        if (resolvedAwardCount !== null && isPublicActiveYear) {
          setTotalAwardCount(resolvedAwardCount);
        }

        const rubricList = data?.rubricConfig || data?.rubric?.criteria;
        if (Array.isArray(rubricList) && rubricList.length > 0) {
          setRubricCriteria(rubricList);
        }
      })
      .catch(() => {});
  };

  const fetchJudgingWorkspace = (yearOverride = selectedJudgeYear, tokenOverride = authToken, roleOverride = user?.role) => {
    const activeToken = tokenOverride || authToken;
    const activeRole = roleOverride || user?.role;
    if (!activeToken && !activeRole) return;
    const targetYear = Number(yearOverride || selectedJudgeYear || 2570);
    setJudgingLoading(true);
    setJudgingError('');

    const requestedRound = ['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(judgeRoundFilter)
      ? judgeRoundFilter
      : 'ROUND_1';
    fetch(`${API_BASE}/judging/submissions?year=${targetYear}&round=${requestedRound}`, buildApiFetchOptions({}, activeToken))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingSubmissions(Array.isArray(data.data) ? data.data : []);
          setJudgeAssignedCategories(Array.isArray(data.assignedCategories) ? data.assignedCategories : []);
          const byRound = data.assignedCategoriesByRound || null;
          setJudgeRoundAssignments(byRound);
          if (byRound) {
            setJudgeCategoryFilters((prev) => pruneToAssigned(prev, data.assignedCategories || []));
          }
          if (byRound && !byRound[requestedRound]?.length) {
            const firstAssigned = ['ROUND_1', 'ROUND_2', 'ROUND_3'].find((r) => byRound[r]?.length);
            if (firstAssigned) setJudgeRoundFilter(firstAssigned);
          }
          if (data.categoryCriteriaTrees && typeof data.categoryCriteriaTrees === 'object') {
            setCategoryCriteriaTrees(data.categoryCriteriaTrees);
          } else {
            setCategoryCriteriaTrees({});
          }
          const workspaceRubric = data.rubricConfig || data.rubric?.criteria;
          if (Array.isArray(workspaceRubric) && workspaceRubric.length > 0) {
            setRubricCriteria(workspaceRubric);
          }
        } else {
          setJudgingError(data.message || 'ไม่สามารถดึงรายการผลงานสำหรับประเมินได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ระบบประเมินได้'))
      .finally(() => setJudgingLoading(false));

    if (activeRole === 'ADMIN') {
      fetch(`${API_BASE}/judging/judges?year=${targetYear}`, buildApiFetchOptions({}, activeToken))
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.data)) {
            setJudgesList(data.data);
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    if (user?.role === 'JUDGE' && ['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(judgeRoundFilter)) {
      fetchJudgingWorkspace(selectedJudgeYear, authToken, user.role);
    }
  }, [judgeRoundFilter]);

  const getSubmissionCriteriaTree = (sub) => {
    if (!sub) return null;
    const catCode = sub.categoryCode || sub.category;
    if (catCode && categoryCriteriaTrees?.[catCode]) {
      return categoryCriteriaTrees[catCode];
    }
    const matchedCat = judgeDynamicCategories.find(c => (c.code || c.id) === catCode);
    if (matchedCat?.criteriaTree) {
      return matchedCat.criteriaTree;
    }
    return resolveCategoryCriteriaTree(matchedCat || catCode, selectedJudgeYear);
  };

  const isEvalDirty = Boolean(
    activeEvalSubmission &&
      evalBaselineJson &&
      JSON.stringify({ round: evalRound, scores: evalScores, comment: evalComment }) !== evalBaselineJson
  );

  const hasJudgeScoredRound = (sub, roundKey) => {
    if (!sub?.myEvaluations) return false;
    if (Array.isArray(sub.myEvaluations)) {
      return sub.myEvaluations.some(ev => ev.round === roundKey);
    }
    return Boolean(sub.myEvaluations[roundKey]);
  };

  const refreshPublicAnnouncements = () => {
    fetch(`${API_BASE}/announcements`, buildApiFetchOptions({}, ''))
      .then(r => r.json())
      .then(annData => {
        if (Array.isArray(annData?.data)) {
          setAnnouncementsList(normalizeAnnouncementsList(annData.data));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!activeEvalSubmission?.id) return;
    const latest = judgingSubmissions.find(s => s.id === activeEvalSubmission.id);
    if (latest && latest !== activeEvalSubmission) {
      setActiveEvalSubmission(latest);
    }
  }, [judgingSubmissions, activeEvalSubmission]);

  useEffect(() => {
    if (user?.role === 'JUDGE') {
      if (judgingTab !== 'queue') {
        setJudgingTab('queue');
      }
      if (!['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(judgeRoundFilter)) {
        setJudgeRoundFilter('ROUND_1');
      }
      if (evalPanelMode === 'evaluations') {
        setEvalPanelMode('dossier');
      }
    } else if (user?.role === 'ADMIN' && evalPanelMode === 'scoring') {
      setEvalPanelMode('evaluations');
    }
  }, [user?.role, judgingTab, judgeRoundFilter, evalPanelMode]);

  useEffect(() => {
    setSelectedBulkSubIds([]);
  }, [selectedJudgeYear, judgeRoundFilter]);

  const openEvaluationDrawer = (sub, defaultRound = judgeRoundFilter, mode) => {
    const targetRound = ['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(defaultRound)
      ? defaultRound
      : 'ROUND_1';
    const resolvedMode =
      user?.role === 'ADMIN'
        ? (mode === 'evaluations' ? 'evaluations' : 'dossier')
        : (mode === 'dossier' ? 'dossier' : 'scoring');
    const tree = getSubmissionCriteriaTree(sub);
    setActiveEvalSubmission(sub);
    setEvalPanelMode(resolvedMode);
    setEvalRound(targetRound);
    setEvalShowValidation(false);
    setEvalMissingLeafCodes([]);
    const existing = Array.isArray(sub.myEvaluations)
      ? sub.myEvaluations.find(ev => ev.round === targetRound)
      : sub.myEvaluations?.[targetRound];
    let nextScores = {};
    let nextComment = '';
    if (existing && existing.scores) {
      if (tree) {
        const hasTreeKeys = Object.keys(existing.scores).some(k =>
          tree.leaves?.some(l => l.code === k)
        );
        nextScores = hasTreeKeys
          ? { ...getInitialLeafScoresForRound(tree, targetRound, null), ...existing.scores }
          : getInitialLeafScoresForRound(tree, targetRound, null);
      } else {
        nextScores = existing.scores;
      }
      nextComment = existing.comment || '';
    } else {
      if (tree) {
        nextScores = getInitialLeafScoresForRound(tree, targetRound, null);
      } else {
        nextScores = {};
      }
      nextComment = '';
    }
    setEvalScores(nextScores);
    setEvalComment(nextComment);
    setEvalBaselineJson(JSON.stringify({ round: targetRound, scores: nextScores, comment: nextComment }));
    window.setTimeout(() => {
      document.getElementById('judge-scoring-workspace')?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start'
      });
    }, 60);
  };

  const closeEvalDrawerWithGuard = (onAfterClose = null) => {
    if (!isEvalDirty) {
      setActiveEvalSubmission(null);
      setEvalShowValidation(false);
      setEvalMissingLeafCodes([]);
      if (typeof onAfterClose === 'function') onAfterClose();
      return;
    }
    setConfirmModal({
      title: 'ยังไม่ได้บันทึกคะแนนประเมิน',
      message: `คุณมีการแก้ไขคะแนนหรือความเห็นของผลงาน ${activeEvalSubmission?.trackingCode || ''} ที่ยังไม่ได้บันทึก ต้องการละทิ้งการเปลี่ยนแปลงหรือไม่?`,
      confirmLabel: 'ละทิ้งและปิด',
      cancelLabel: 'กลับไปบันทึก',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        setActiveEvalSubmission(null);
        setEvalShowValidation(false);
        setEvalMissingLeafCodes([]);
        if (typeof onAfterClose === 'function') onAfterClose();
      }
    });
  };

  const focusFirstMissingLeafCard = () => {
    window.setTimeout(() => {
      const workspace = document.getElementById('judge-scoring-workspace');
      const firstMissing = workspace?.querySelector('.is-missing-score');
      if (!firstMissing) return;
      firstMissing.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center'
      });
      const focusTarget = firstMissing.querySelector('[role="radio"], button, input, textarea');
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }
    }, 40);
  };

  const handleQueueOpenDrawer = (sub, defaultRound, mode) => {
    if (!sub) return;
    const resolvedMode =
      user?.role === 'ADMIN'
        ? (mode === 'evaluations' ? 'evaluations' : 'dossier')
        : (mode === 'dossier' ? 'dossier' : 'scoring');
    if (activeEvalSubmission?.id === sub.id) {
      setEvalPanelMode(resolvedMode);
      window.setTimeout(() => {
        document.getElementById('judge-scoring-workspace')?.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start'
        });
      }, 60);
      return;
    }
    closeEvalDrawerWithGuard(() => openEvaluationDrawer(sub, defaultRound, resolvedMode));
  };

  const handleSaveEvaluation = (e, { saveAndNext = false } = {}) => {
    if (e?.preventDefault) e.preventDefault();
    if (!activeEvalSubmission || evalSaving) return;
    if (user?.role === 'ADMIN') {
      setJudgingError('เฉพาะคณะกรรมการ (JUDGE) เท่านั้นที่สามารถให้คะแนนได้ ผู้ดูแลระบบสามารถตรวจสอบและจัดการคะแนนได้เท่านั้น');
      return;
    }
    if (selectedJudgeYearStatus === 'COMPLETED') {
      setJudgingError('ปีการแข่งขันสิ้นสุดแล้ว ไม่สามารถบันทึกหรือแก้ไขคะแนนได้');
      return;
    }
    const roundGate = getRoundGate(activeEvalSubmission);
    if (!roundGate[evalRound]) {
      setJudgingError(roundGate.reasons?.[evalRound] || 'ผลงานนี้ยังไม่ผ่านเกณฑ์สำหรับรอบการประเมินที่เลือก');
      return;
    }
    const activeTree = getSubmissionCriteriaTree(activeEvalSubmission);
    let scoresPayload = evalScores;
    if (activeTree) {
      const leafValidation = validateLeafScores(evalScores, activeTree, evalRound);
      if (!leafValidation.valid) {
        setEvalShowValidation(true);
        setEvalMissingLeafCodes(leafValidation.missingCodes || []);
        setJudgingError(
          `กรุณาให้คะแนนระดับ 0–5 ครบทุกข้อใน${ROUND_LABELS_TH[evalRound] || evalRound} (ขาดข้อ: ${leafValidation.missingCodes.join(', ')})`
        );
        focusFirstMissingLeafCard();
        return;
      }
      setEvalShowValidation(false);
      setEvalMissingLeafCodes([]);
      const activeLeaves = getActiveLeavesForRound(activeTree, evalRound);
      scoresPayload = {};
      for (const leaf of activeLeaves) {
        scoresPayload[leaf.code] = Number(evalScores[leaf.code] ?? evalScores[leaf.id]);
      }
    } else {
      const missingLegacy = rubricCriteria
        .filter((crit) => {
          const v = Number(evalScores?.[crit.id]);
          return !Number.isInteger(v) || v < 1 || v > 5;
        })
        .map((crit) => crit.id);
      if (missingLegacy.length > 0) {
        setEvalShowValidation(true);
        setEvalMissingLeafCodes(missingLegacy);
        setJudgingError('กรุณาให้คะแนนระดับ 1–5 ครบทุกหัวข้อก่อนบันทึกผลการประเมิน');
        focusFirstMissingLeafCard();
        return;
      }
      setEvalShowValidation(false);
      setEvalMissingLeafCodes([]);
    }

    const currentSubId = activeEvalSubmission.id;
    setEvalSaving(true);
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/judging/submissions/${currentSubId}/evaluate`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        round: evalRound,
        scores: scoresPayload,
        comment: evalComment
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const fallbackScore = activeTree
            ? calculateCriteriaTreeScore(scoresPayload, activeTree, evalRound)
            : calculateWeightedRubricScore(scoresPayload, rubricCriteria);
          const savedTotal = data.data?.weightedTotal ?? data.evaluation?.weightedTotal ?? fallbackScore;
          setJudgingNotice(`บันทึกคะแนน${ROUND_LABELS_TH[evalRound] || evalRound} สำเร็จ (คะแนนรวมถ่วงน้ำหนัก ${savedTotal} / 100)`);
          if (saveAndNext) {
            const nextUnscored = judgingSubmissions.find(s => {
              if (s.id === currentSubId) return false;
              if (!matchesMultiValueFilter(s.category, judgeCategoryFilters)) return false;
              if (!matchesMultiValueFilter(s.educationLevel, judgeLevelFilters)) return false;
              if (!getRoundGate(s)[evalRound]) return false;
              return !hasJudgeScoredRound(s, evalRound);
            });
            if (nextUnscored) {
              openEvaluationDrawer(nextUnscored, evalRound);
            } else {
              setActiveEvalSubmission(null);
              setJudgingNotice(`บันทึกคะแนนสำเร็จ (${savedTotal} / 100) — ประเมินครบทุกผลงานในรายการนี้แล้ว!`);
            }
          } else {
            setActiveEvalSubmission(null);
          }
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
          setLeaderboardRefreshKey(prev => prev + 1);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกคะแนนประเมินได้');
        }
      })
      .catch(() => setJudgingError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์'))
      .finally(() => setEvalSaving(false));
  };

  const handleAdminStatusAdvance = (submissionId, payload, successLabel) => {
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/submissions/${submissionId}/status`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(successLabel || 'อัปเดตสถานะโครงการเรียบร้อยแล้ว');
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
          setLeaderboardRefreshKey(prev => prev + 1);
        } else {
          setJudgingError(data.message || 'ไม่สามารถอัปเดตสถานะโครงการได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };

  const handleAdminCategoryReassign = (submissionId, targetCategory, forceClearEvaluations = false) => {
    if (!submissionId || !targetCategory || reassignSaving) return;
    setJudgingError('');
    setJudgingNotice('');
    setReassignSaving(true);
    fetch(`${API_BASE}/submissions/${submissionId}/category`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        category: targetCategory,
        ...(forceClearEvaluations ? { forceClearEvaluations: true } : {})
      })
    }))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        return { status: res.status, data };
      })
      .then(({ status, data }) => {
        if (status === 409 && data?.requiresConfirmation) {
          setReassignConfirmState({
            submissionId,
            targetCategory,
            evaluationsCount: Number(data.evaluationsCount || 0),
            message:
              data.message ||
              `ผลงานนี้มีผลการประเมินจากกรรมการแล้ว ${data.evaluationsCount || 0} รายการ การย้ายหมวดหมู่จะล้างคะแนนเดิมทั้งหมด ยืนยันการดำเนินการหรือไม่`
          });
          return;
        }
        if (data?.success) {
          setReassignConfirmState(null);
          setReassignOpenId('');
          setReassignTargetCategory('');
          setJudgingNotice(
            data.unchanged
              ? 'ผลงานอยู่ในหมวดหมู่ที่เลือกอยู่แล้ว'
              : data.clearedEvaluationsCount > 0
              ? `ย้ายหมวดหมู่เรียบร้อยแล้ว (ล้างผลประเมินเดิม ${data.clearedEvaluationsCount} รายการ)`
              : (data.message || 'ย้ายหมวดหมู่ผลงานเรียบร้อยแล้ว')
          );
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
          setLeaderboardRefreshKey(prev => prev + 1);
        } else {
          setJudgingError(data?.message || 'ไม่สามารถย้ายหมวดหมู่ผลงานได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'))
      .finally(() => setReassignSaving(false));
  };

  const handleDeleteEvaluation = async (evaluationId, ev) => {
    if (!evaluationId || deletingEvalId) return;
    setJudgingError('');
    setJudgingNotice('');
    setDeletingEvalId(evaluationId);
    try {
      const res = await fetch(
        `${API_BASE}/judging/evaluations/${encodeURIComponent(evaluationId)}`,
        buildApiFetchOptions({ method: 'DELETE' })
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        const who = ev?.judgeName ? ` ของ ${ev.judgeName}` : '';
        setJudgingNotice(data.message || `ลบคะแนนประเมิน${who} เรียบร้อยแล้ว`);
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
        setLeaderboardRefreshKey(prev => prev + 1);
      } else {
        setJudgingError(data?.message || 'ไม่สามารถลบคะแนนประเมินได้');
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setDeletingEvalId('');
    }
  };

  const handleBulkStatusChange = async (ids, status, label, feedback = '') => {
    const uniqueIds = Array.isArray(ids) ? [...new Set(ids.filter(Boolean))] : [];
    if (uniqueIds.length === 0 || bulkStatusBusy) return false;
    setJudgingError('');
    setJudgingNotice('');
    setBulkStatusBusy(true);
    try {
      const res = await fetch(
        `${API_BASE}/submissions/bulk-status`,
        buildApiFetchOptions({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submissionIds: uniqueIds,
            status,
            ...(String(feedback || '').trim() ? { feedback: String(feedback).trim() } : {})
          })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        const skippedCount = Array.isArray(data.skippedIds) ? data.skippedIds.length : 0;
        setJudgingNotice(
          data.message ||
            `${label || 'อัปเดตสถานะแบบกลุ่ม'} สำเร็จ ${data.updatedCount ?? uniqueIds.length} รายการ${skippedCount > 0 ? ` (ข้าม ${skippedCount} รายการ)` : ''}`
        );
        setSelectedBulkSubIds([]);
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
        setLeaderboardRefreshKey(prev => prev + 1);
        return true;
      }
      const errMsg = data?.message || 'ไม่สามารถอัปเดตสถานะแบบกลุ่มได้';
      setJudgingError(errMsg);
      return false;
    } catch {
      const errMsg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้';
      setJudgingError(errMsg);
      return false;
    } finally {
      setBulkStatusBusy(false);
    }
  };

  const handleAdminDeleteSubmission = async (sub, force = false) => {
    if (!sub?.id) return;
    setJudgingError('');
    setJudgingNotice('');
    try {
      const res = await fetch(
        `${API_BASE}/submissions/${encodeURIComponent(sub.id)}${force ? '?force=true' : ''}`,
        buildApiFetchOptions({ method: 'DELETE' })
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data?.requiresConfirmation) {
        setConfirmModal({
          title: `ยืนยันการลบผลงาน ${sub.trackingCode}`,
          message:
            data.message ||
            `ผลงานนี้มีผลการประเมินหรือสถานะสำคัญอยู่แล้ว (${data.evaluationsCount || 0} รายการประเมิน) การลบจะลบข้อมูลและรายชื่อในประกาศที่เกี่ยวข้องถาวร ยืนยันหรือไม่?`,
          confirmLabel: 'ยืนยันลบถาวร',
          cancelLabel: 'ยกเลิก',
          tone: 'danger',
          onConfirm: () => {
            setConfirmModal(null);
            handleAdminDeleteSubmission(sub, true);
          }
        });
        return;
      }
      if (res.ok && data?.success) {
        if (activeEvalSubmission?.id === sub.id) {
          setActiveEvalSubmission(null);
        }
        setSelectedBulkSubIds(prev => prev.filter(id => id !== sub.id));
        setJudgingNotice(data.message || `ลบผลงาน ${sub.trackingCode} เรียบร้อยแล้ว`);
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
        setLeaderboardRefreshKey(prev => prev + 1);
      } else {
        setJudgingError(data?.message || 'ไม่สามารถลบผลงานได้');
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    }
  };

  const handleExportQueueCsv = async (type, round = 'ROUND_1') => {
    if (exportingCsv) return;
    setJudgingError('');
    setJudgingNotice('');
    setExportingCsv(type);
    try {
      const url = buildExportQueryUrl(API_BASE, {
        year: selectedJudgeYear,
        type,
        round: type === 'scores' ? round : undefined,
        category: judgeCategoryFilters.length === 1 ? judgeCategoryFilters[0] : undefined,
        educationLevel: judgeLevelFilters.length === 1 ? judgeLevelFilters[0] : undefined,
      });
      const fallbackFilename = `innoaward-${selectedJudgeYear}-${type}${type === 'scores' ? `-${String(round).toLowerCase()}` : ''}.csv`;
      const result = await triggerAuthenticatedCsvDownload(url, fallbackFilename, authToken);
      if (result?.ok) {
        setJudgingNotice(result.message || `ส่งออกไฟล์ ${result.filename || fallbackFilename} เรียบร้อยแล้ว`);
      } else {
        setJudgingError(result?.message || 'ไม่สามารถส่งออกไฟล์ CSV ได้');
      }
    } catch {
      setJudgingError('เกิดข้อผิดพลาดในการส่งออกไฟล์ CSV');
    } finally {
      setExportingCsv('');
    }
  };

  const handleSaveYearStatus = async (nextStatus) => {
    if (!nextStatus || yearStatusSaving) return;
    setJudgingError('');
    setJudgingNotice('');
    setYearStatusSaving(true);
    try {
      const res = await fetch(
        `${API_BASE}/config/year-status`,
        buildApiFetchOptions({
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            year: Number(selectedJudgeYear),
            status: nextStatus
          })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        const updatedStatus = data.status || nextStatus;
        setSelectedJudgeYearStatus(updatedStatus);
        setYearStatusDraft(updatedStatus);
        setAvailableYears(prev =>
          prev.map(y =>
            Number(y.year) === Number(selectedJudgeYear)
              ? { ...y, status: updatedStatus }
              : y
          )
        );
        const statusOpt = COMPETITION_YEAR_STATUS_OPTIONS.find(o => o.value === updatedStatus);
        setJudgingNotice(
          data.message || `อัปเดตสถานะปีการแข่งขัน พ.ศ. ${selectedJudgeYear} เป็น "${statusOpt?.labelTh || updatedStatus}" เรียบร้อยแล้ว`
        );
        fetchConfigForYear(selectedJudgeYear);
      } else {
        setJudgingError(data?.message || 'ไม่สามารถอัปเดตสถานะปีการแข่งขันได้');
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setYearStatusSaving(false);
    }
  };

  const handleCreateOrUpdateJudge = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    setNewJudgeTempPasswordResult(null);
    const fullName = String(newJudgeForm.fullName || '').trim();
    const email = String(newJudgeForm.email || '').trim().toLowerCase();
    const password = String(newJudgeForm.password || '');
    const phone = String(newJudgeForm.phone || '').trim();
    if (!fullName) {
      setJudgingError('กรุณากรอกชื่อ-นามสกุลกรรมการ');
      return;
    }
    if (!email || !isValidEmailFormat(email)) {
      setJudgingError('รูปแบบอีเมลกรรมการไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    if (password.length > 0 && password.length < 8) {
      setJudgingError('รหัสผ่านกรรมการต้องมีอย่างน้อย 8 ตัวอักษร (หรือเว้นว่างเพื่อให้ระบบสุ่มรหัสผ่านชั่วคราว)');
      return;
    }
    fetch(`${API_BASE}/judging/judges`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        fullName,
        password: password || undefined,
        phone: phone || undefined,
        institution: newJudgeForm.institution || undefined,
        categories: newJudgeForm.categoryCodes,
        round: newJudgeForm.round,
        year: selectedJudgeYear
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const tempPw = data.data?.temporaryPassword || data.temporaryPassword;
          if (tempPw) {
            setNewJudgeTempPasswordResult({
              id: data.data?.id || '',
              email: data.data?.email || email,
              fullName: data.data?.fullName || fullName,
              assignedCategories: Array.isArray(data.data?.assignedCategories)
                ? data.data.assignedCategories
                : newJudgeForm.categoryCodes,
              temporaryPassword: tempPw
            });
          }
          setJudgingNotice(data.message || 'บันทึกข้อมูลกรรมการและผูกกลุ่มนวัตกรรมเรียบร้อยแล้ว');
          setNewJudgeForm({ email: '', fullName: '', password: '', phone: '', institution: '', categoryCodes: [], round: 'ROUND_1' });
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกข้อมูลกรรมการได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };

  const handleSendJudgeInvite = async (judge) => {
    if (!judge?.id || sendingJudgeInviteId) return;
    setJudgingError('');
    setJudgingNotice('');
    setSendingJudgeInviteId(judge.id);
    try {
      const res = await fetch(
        `${API_BASE}/judging/judges/${encodeURIComponent(judge.id)}/send-invite`,
        buildApiFetchOptions({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ year: Number(selectedJudgeYear) })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setJudgingNotice(
          data.message || `ส่งอีเมลเชิญไปยัง ${judge.email} เรียบร้อยแล้ว`
        );
      } else {
        setJudgingError(
          data?.message || 'ไม่สามารถส่งอีเมลเชิญกรรมการได้ในขณะนี้'
        );
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อส่งอีเมลเชิญกรรมการได้');
    } finally {
      setSendingJudgeInviteId('');
    }
  };

  const handleUpdateJudge = async (e) => {
    e.preventDefault();
    if (!editingJudge?.id || editingJudgeSaving) return;
    setJudgingError('');
    setJudgingNotice('');
    const fullName = String(editingJudge.fullName || '').trim();
    const password = String(editingJudge.password || '');
    if (!fullName) {
      setJudgingError('กรุณากรอกชื่อ-นามสกุลกรรมการ');
      return;
    }
    if (password.length > 0 && password.length < 8) {
      setJudgingError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    setEditingJudgeSaving(true);
    try {
      const res = await fetch(
        `${API_BASE}/judging/judges/${encodeURIComponent(editingJudge.id)}`,
        buildApiFetchOptions({
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName,
            institution: String(editingJudge.institution || '').trim(),
            phone: String(editingJudge.phone || '').trim(),
            ...(password ? { password } : {})
          })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setJudgingNotice(data.message || `อัปเดตข้อมูลกรรมการ ${fullName} เรียบร้อยแล้ว`);
        setEditingJudge(null);
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
      } else {
        setJudgingError(data?.message || 'ไม่สามารถอัปเดตข้อมูลกรรมการได้');
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setEditingJudgeSaving(false);
    }
  };

  const handleDeleteJudge = async (judge, force = false) => {
    if (!judge?.id) return;
    setJudgingError('');
    setJudgingNotice('');
    try {
      const res = await fetch(
        `${API_BASE}/judging/judges/${encodeURIComponent(judge.id)}${force ? '?force=true' : ''}`,
        buildApiFetchOptions({ method: 'DELETE' })
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data?.requiresConfirmation) {
        setConfirmModal({
          title: `ยืนยันการถอดสิทธิ์กรรมการ ${judge.fullName}`,
          message:
            data.message ||
            `กรรมการท่านนี้มีผลการประเมินในระบบแล้ว ${data.evaluationsCount || 0} รายการ การถอดสิทธิ์จะเก็บประวัติคะแนนเดิมไว้และเปลี่ยนบัญชีกลับเป็นผู้สมัครทั่วไป ยืนยันหรือไม่?`,
          confirmLabel: 'ยืนยันถอดสิทธิ์กรรมการ',
          cancelLabel: 'ยกเลิก',
          tone: 'danger',
          onConfirm: () => {
            setConfirmModal(null);
            handleDeleteJudge(judge, true);
          }
        });
        return;
      }
      if (res.ok && data?.success) {
        setEditingJudge(prev => (prev?.id === judge.id ? null : prev));
        setJudgingNotice(
          data.message ||
            (data.action === 'deleted'
              ? `ลบบัญชีกรรมการ ${judge.fullName} เรียบร้อยแล้ว`
              : `ถอดสิทธิ์กรรมการ ${judge.fullName} เรียบร้อยแล้ว (คงประวัติคะแนนเดิมไว้)`)
        );
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
      } else {
        setJudgingError(data?.message || 'ไม่สามารถถอดสิทธิ์กรรมการได้');
      }
    } catch {
      setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    }
  };


  const handleToggleJudgeCategory = (judge, categoryCode, round = judgeAssignmentRound) => {
    const currentCodes = (judge.assignedCategoriesByRound?.[round] || []).map(c => (typeof c === 'string' ? c : c?.code)).filter(Boolean);
    const nextCodes = currentCodes.includes(categoryCode)
      ? currentCodes.filter(c => c !== categoryCode)
      : [...currentCodes, categoryCode];

    fetch(`${API_BASE}/judging/judges/${judge.id}/categories`, buildApiFetchOptions({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
          round,
        categories: nextCodes
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`อัปเดตกลุ่มนวัตกรรมของ ${judge.fullName} เรียบร้อยแล้ว`);
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
        } else {
          setJudgingError(data.message || 'ไม่สามารถอัปเดตกลุ่มนวัตกรรมของกรรมการได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const handleSaveCategoryCriteriaTree = async (categoryCode, criteriaTree, { force } = {}) => {
    setJudgingError('');
    setJudgingNotice('');
    setCriteriaTreeSaving(true);
    try {
      const res = await fetch(
        `${API_BASE}/config/categories/${encodeURIComponent(categoryCode)}/criteria-tree`,
        buildApiFetchOptions({
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            year: selectedJudgeYear,
            criteriaTree,
            force: Boolean(force)
          })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data?.requiresConfirmation) {
        return {
          requiresConfirmation: true,
          message: data.message,
          affectedEvaluationsCount: Number(data.affectedEvaluationsCount || 0),
          incompatibleCount: Number(data.incompatibleCount || 0)
        };
      }
      if (res.ok && data.success) {
        const savedTree = data.criteriaTree || criteriaTree;
        setCategoryCriteriaTrees(prev => ({
          ...prev,
          [categoryCode]: savedTree
        }));
        const recalcCount = Number(data.recalculatedEvaluationsCount || 0);
        const recalcSuffix = recalcCount > 0 ? ` (คำนวณคะแนนใหม่ ${recalcCount} รายการ)` : '';
        setJudgingNotice(
          `${data.message || `บันทึกต้นไม้เกณฑ์คะแนนหมวด "${categoryCode}" ประจำปี ${selectedJudgeYear} เรียบร้อยแล้ว`}${recalcSuffix}`
        );
        fetchConfigForYear(selectedJudgeYear, {
          syncPublic: Number(selectedJudgeYear) === Number(activeCompetitionYear)
        });
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
        setLeaderboardRefreshKey(prev => prev + 1);
        return {
          ok: true,
          criteriaTree: savedTree,
          recalculatedEvaluationsCount: recalcCount,
          incompatibleEvaluationsCount: Number(data.incompatibleEvaluationsCount || 0)
        };
      }
      const errMsg = data.message || 'ไม่สามารถบันทึกโครงสร้างเกณฑ์คะแนนได้';
      setJudgingError(errMsg);
      throw new Error(errMsg);
    } finally {
      setCriteriaTreeSaving(false);
    }
  };

  const handleResetCategoryCriteriaTree = async (categoryCode, { force } = {}) => {
    setJudgingError('');
    setJudgingNotice('');
    setCriteriaTreeSaving(true);
    try {
      const res = await fetch(
        `${API_BASE}/config/categories/${encodeURIComponent(categoryCode)}/criteria-tree/reset`,
        buildApiFetchOptions({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ year: selectedJudgeYear, force: Boolean(force) })
        })
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data?.requiresConfirmation) {
        return {
          requiresConfirmation: true,
          message: data.message,
          affectedEvaluationsCount: Number(data.affectedEvaluationsCount || 0),
          incompatibleCount: Number(data.incompatibleCount || 0)
        };
      }
      if (res.ok && data.success) {
        const resetTree = data.criteriaTree;
        if (resetTree) {
          setCategoryCriteriaTrees(prev => ({
            ...prev,
            [categoryCode]: resetTree
          }));
        }
        const recalcCount = Number(data.recalculatedEvaluationsCount || 0);
        const recalcSuffix = recalcCount > 0 ? ` (คำนวณคะแนนใหม่ ${recalcCount} รายการ)` : '';
        setJudgingNotice(
          `${data.message || `รีเซ็ตต้นไม้เกณฑ์คะแนนหมวด "${categoryCode}" กลับเป็นค่าเริ่มต้น 2570 เรียบร้อยแล้ว`}${recalcSuffix}`
        );
        fetchConfigForYear(selectedJudgeYear, {
          syncPublic: Number(selectedJudgeYear) === Number(activeCompetitionYear)
        });
        fetchJudgingWorkspace(selectedJudgeYear, authToken);
        setLeaderboardRefreshKey(prev => prev + 1);
        return {
          ok: true,
          criteriaTree: resetTree,
          recalculatedEvaluationsCount: recalcCount,
          incompatibleEvaluationsCount: Number(data.incompatibleEvaluationsCount || 0)
        };
      }
      const errMsg = data.message || 'ไม่สามารถรีเซ็ตโครงสร้างเกณฑ์คะแนนได้';
      setJudgingError(errMsg);
      throw new Error(errMsg);
    } finally {
      setCriteriaTreeSaving(false);
    }
  };

  const handleSaveRubricWeights = (e) => {
    e.preventDefault();
    const weightErr = validateRubricWeights(rubricCriteria);
    if (weightErr) {
      setJudgingError(weightErr);
      return;
    }
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/config/rubric`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        criteria: rubricCriteria
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const updatedRubric = data.rubricConfig || data.data?.criteria;
          if (Array.isArray(updatedRubric)) {
            setRubricCriteria(updatedRubric);
          }
          setJudgingNotice(`บันทึกเกณฑ์รูบริกและค่าน้ำหนักประจำปี ${selectedJudgeYear} เรียบร้อยแล้ว (รวม 100%)`);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกเกณฑ์รูบริกได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const activeDomains = useMemo(
    () =>
      mergeDynamicDomains(dynamicCategories, DOMAIN_CATALOG).map(domain => ({
        ...domain,
        icon: DOMAIN_ICONS[domain.id] || DOMAIN_ICONS_BY_KEY[domain.iconKey] || PrototypeCubeMark
      })),
    [dynamicCategories]
  );

  useEffect(() => {
    setSharedCriteriaForm(cloneSharedCriteriaState(judgeSharedCriteria));
  }, [judgeSharedCriteria]);

  useEffect(() => {
    setRoyalTrophyToggleDraft(Boolean(judgeRoyalTrophyPublished));
  }, [judgeRoyalTrophyPublished]);

  const handleSaveRoyalTrophyVisibility = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    setRoyalTrophySaving(true);
    fetch(`${API_BASE}/config/royal-trophy`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        royalTrophyPublished: Boolean(royalTrophyToggleDraft)
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const nextPublished = Boolean(data.royalTrophyPublished);
          setJudgeRoyalTrophyPublished(nextPublished);
          if (Number(selectedJudgeYear) === Number(activeCompetitionYear)) {
            setRoyalTrophyPublished(nextPublished);
          }
          setJudgingNotice(
            nextPublished
              ? `เปิดเผยแพร่ชื่อถ้วยพระราชทานฯ ประจำปี ${selectedJudgeYear} สู่สาธารณะแล้ว`
              : `ซ่อนชื่อถ้วยพระราชทานฯ ประจำปี ${selectedJudgeYear} ชั่วคราวแล้ว (แสดงเป็น "${HONORARY_TROPHY_LABEL}")`
          );
          fetchConfigForYear(selectedJudgeYear);
          fetch(`${API_BASE}/announcements`, buildApiFetchOptions({}, ''))
            .then(r => r.json())
            .then(annData => {
              if (Array.isArray(annData?.data) && annData.data.length > 0) {
                setAnnouncementsList(normalizeAnnouncementsList(annData.data));
              }
            })
            .catch(() => {});
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกสถานะการเผยแพร่ถ้วยพระราชทานฯ ได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'))
      .finally(() => setRoyalTrophySaving(false));
  };

  const handleSaveSharedCriteria = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    const cleanedRules = (sharedCriteriaForm.admissionRules || [])
      .map((rule, idx) => ({
        key: String(rule.key || '').trim() || `rule_${idx + 1}`,
        badgeTh: String(rule.badgeTh || '').trim(),
        titleTh: String(rule.titleTh || '').trim(),
        detailTh: String(rule.detailTh || '').trim()
      }))
      .filter(rule => rule.titleTh && rule.detailTh);

    if (
      !String(sharedCriteriaForm.headlineTh || '').trim() ||
      !String(sharedCriteriaForm.summaryTh || '').trim() ||
      !String(sharedCriteriaForm.eligibilitySummaryTh || '').trim() ||
      cleanedRules.length === 0
    ) {
      setJudgingError('กรุณากรอกหัวข้อ สรุปเกณฑ์ สิทธิ์การสมัคร และรายการข้อกำหนดกลางอย่างน้อย 1 ข้อให้ครบถ้วน');
      return;
    }

    fetch(`${API_BASE}/config/shared-criteria`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        sharedCriteria: {
          headlineTh: String(sharedCriteriaForm.headlineTh || '').trim(),
          summaryTh: String(sharedCriteriaForm.summaryTh || '').trim(),
          eligibilitySummaryTh: String(sharedCriteriaForm.eligibilitySummaryTh || '').trim(),
          admissionRules: cleanedRules
        }
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`บันทึกคุณสมบัติและเกณฑ์การรับสมัครกลางประจำปี ${selectedJudgeYear} เรียบร้อยแล้ว`);
          fetchConfigForYear(selectedJudgeYear);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกเกณฑ์รับสมัครกลางได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const handleSaveDynamicCategory = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    const cleanedSubTopics = (newCategoryForm.subTopics || [])
      .map(t => ({
        title: String(t?.title || '').trim(),
        detail: String(t?.detail || '').trim()
      }))
      .filter(t => t.title && t.detail);
    const cleanedExampleWorks = (newCategoryForm.exampleWorks || [])
      .map(w => String(w || '').trim())
      .filter(Boolean);
    const cleanedExtraCriteria = (newCategoryForm.extraCriteria || [])
      .map(c => ({
        title: String(c?.title || '').trim(),
        detail: String(c?.detail || '').trim()
      }))
      .filter(c => c.title && c.detail);

    fetch(`${API_BASE}/config/categories`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        code: newCategoryForm.code,
        nameTh: newCategoryForm.nameTh,
        nameEn: newCategoryForm.nameEn || undefined,
        summaryTh: newCategoryForm.summaryTh,
        descriptionTh: newCategoryForm.description || undefined,
        overlapHintTh: newCategoryForm.overlapHintTh,
        subTopics: cleanedSubTopics,
        exampleWorks: cleanedExampleWorks,
        extraCriteria: cleanedExtraCriteria,
        color: newCategoryForm.color || undefined,
        year: selectedJudgeYear,
        isActive: newCategoryForm.isActive !== false
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`เพิ่ม/อัปเดตกลุ่มนวัตกรรม "${newCategoryForm.nameTh}" สำหรับปี ${selectedJudgeYear} สำเร็จ`);
          setNewCategoryForm(createEmptyCategoryForm());
          fetchConfigForYear(selectedJudgeYear);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกกลุ่มนวัตกรรมได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const handleSaveDynamicLevel = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    const isRoyal = Boolean(newLevelForm.isRoyalTrophy);
    const trophyShort = isRoyal
      ? 'ถ้วยพระราชทานฯ'
      : (newLevelForm.trophyShortTh?.trim() || 'ถ้วยรางวัล มจพ.');
    const parsedTotalPrizeAmount =
      newLevelForm.totalPrizeAmount !== '' &&
      newLevelForm.totalPrizeAmount !== null &&
      newLevelForm.totalPrizeAmount !== undefined &&
      Number.isFinite(Number(newLevelForm.totalPrizeAmount))
        ? Math.max(0, Number(newLevelForm.totalPrizeAmount))
        : 75000;
    fetch(`${API_BASE}/config/levels`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        code: newLevelForm.code,
        nameTh: newLevelForm.nameTh,
        nameEn: newLevelForm.nameEn || undefined,
        eligibleTh: newLevelForm.eligibleTh || undefined,
        trophyShortTh: trophyShort,
        isRoyalTrophy: isRoyal,
        totalPrizeAmount: parsedTotalPrizeAmount,
        requiresPrototype: Boolean(newLevelForm.requiresPrototype),
        isActive: true
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`บันทึกประเภทการแข่งขัน "${newLevelForm.nameTh}" สำหรับปี ${selectedJudgeYear} สำเร็จ`);
          setNewLevelForm({
            code: '',
            nameTh: '',
            nameEn: '',
            eligibleTh: '',
            trophyShortTh: 'ถ้วยรางวัล มจพ.',
            isRoyalTrophy: false,
            totalPrizeAmount: 75000,
            requiresPrototype: true
          });
          fetchConfigForYear(selectedJudgeYear);
        } else {
          setJudgingError(data.message || 'ไม่สามารถบันทึกประเภทการแข่งขันได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const handleUpdateDeadline = (e) => {
    e.preventDefault();
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/config/deadline`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        submissionDeadline: deadlineEditValue
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const updatedDeadline = data.submissionDeadline || data.data?.submissionDeadline || deadlineEditValue;
          setDeadlineEditValue(updatedDeadline);
          if (Number(selectedJudgeYear) === Number(activeCompetitionYear)) {
            setSubmissionDeadlineIso(updatedDeadline);
          }
          setJudgingNotice(`อัปเดตวันปิดรับสมัครปี ${selectedJudgeYear} เป็น ${updatedDeadline} สำเร็จ`);
        } else {
          setJudgingError(data.message || 'ไม่สามารถอัปเดตวันปิดรับสมัครได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };


  const executePublishRoundResults = () => {
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/judging/publish-results`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: selectedJudgeYear,
        stage: publishRoundForm.round,
        title: publishRoundForm.title?.trim() || undefined,
        abstract: publishRoundForm.abstract?.trim() || undefined
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`เผยแพร่ประกาศผล${ROUND_LABELS_TH[publishRoundForm.round] || publishRoundForm.round} ประจำปี ${selectedJudgeYear} ขึ้นหน้าเว็บไซต์เรียบร้อยแล้ว`);
          refreshPublicAnnouncements();
          setAnnouncementsRefreshKey(prev => prev + 1);
        } else {
          setJudgingError(data.message || 'ไม่สามารถเผยแพร่ประกาศผลได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };

  const handlePublishRoundResults = (e) => {
    e.preventDefault();
    const roundLabel = ROUND_LABELS_TH[publishRoundForm.round] || publishRoundForm.round;
    const qualifyingCount = getPublishQualifyingCount(publishRoundForm.round);
    setConfirmModal({
      title: qualifyingCount === 0
        ? 'คำเตือน: ยังไม่มีผลงานที่ผ่านเกณฑ์ในรอบนี้'
        : 'ยืนยันการเผยแพร่ประกาศผลสู่สาธารณะ',
      message: qualifyingCount === 0
        ? `รอบ "${roundLabel}" ประจำปี พ.ศ. ${selectedJudgeYear} ยังมีผลงานที่ผ่านเกณฑ์ 0 รายการ — การประกาศผลตอนนี้จะเปลี่ยนสถานะปีการแข่งขันและสร้างประกาศที่ยังไม่มีรายชื่อทีม คุณแน่ใจหรือไม่?`
        : `ต้องการเผยแพร่ประกาศผล "${roundLabel}" ประจำปี พ.ศ. ${selectedJudgeYear} (จำนวน ${qualifyingCount} ผลงานที่ผ่านเกณฑ์) ขึ้นหน้าเว็บไซต์หลักและหน้าประกาศผลทันทีหรือไม่?`,
      confirmLabel: qualifyingCount === 0 ? 'ยืนยันเผยแพร่ทั้งที่ 0 ทีม' : 'ยืนยันเผยแพร่ประกาศผล',
      cancelLabel: 'ยกเลิก',
      tone: qualifyingCount === 0 ? 'danger' : 'primary',
      onConfirm: () => {
        setConfirmModal(null);
        executePublishRoundResults();
      }
    });
  };

  const handleSetJudgeCategories = (judge, categoryCodes, round = judgeAssignmentRound) => {
    fetch(`${API_BASE}/judging/judges/${judge.id}/categories`, buildApiFetchOptions({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: selectedJudgeYear, round, categories: categoryCodes })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setJudgingNotice(`กำหนดสิทธิ์ ${judge.fullName} สำหรับรอบ ${round} เรียบร้อยแล้ว`);
          fetchJudgingWorkspace(selectedJudgeYear, authToken);
        } else {
          setJudgingError(data.message || 'ไม่สามารถอัปเดตสิทธิ์กรรมการได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };

  const executeCreateNextYear = () => {
    setJudgingError('');
    setJudgingNotice('');
    fetch(`${API_BASE}/config/years`, buildApiFetchOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        year: Number(newYearForm.year),
        submissionDeadline: newYearForm.submissionDeadline,
        cloneFromYear: Number(newYearForm.cloneFromYear),
        setAsCurrent: true,
        isActive: true
      })
    }))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const createdYear = Number(data.data?.year || newYearForm.year);
          setActiveCompetitionYear(createdYear);
          setSelectedJudgeYear(createdYear);
          fetchConfigForYear(createdYear, { syncPublic: true });
          fetchJudgingWorkspace(createdYear, authToken);
          setJudgingNotice(`เปิดปีการแข่งขัน พ.ศ. ${createdYear} สำเร็จ (คัดลอกกลุ่มนวัตกรรม ประเภทการแข่งขันและถ้วยรางวัล รวมถึงเกณฑ์คะแนนจากปี ${newYearForm.cloneFromYear} เรียบร้อย)`);
        } else {
          setJudgingError(data.message || 'ไม่สามารถสร้างปีการแข่งขันใหม่ได้');
        }
      })
      .catch(() => setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
  };

  const handleCreateNextYear = (e) => {
    e.preventDefault();
    const nextYr = Number(newYearForm.year);
    if (!Number.isFinite(nextYr) || nextYr < 2568) {
      setJudgingError('กรุณาระบุปี พ.ศ. ตั้งแต่ 2568 ขึ้นไป');
      return;
    }
    setConfirmModal({
      title: `ยืนยันเปิดใช้งานปีการแข่งขัน พ.ศ. ${nextYr}`,
      message: `ระบบจะสร้างปี พ.ศ. ${nextYr} และตั้งเป็นปีที่เปิดรับสมัครปัจจุบัน พร้อมคัดลอกกลุ่มนวัตกรรม ประเภทการแข่งขัน ถ้วยรางวัล และเกณฑ์คะแนนจากปี ${newYearForm.cloneFromYear} ยืนยันดำเนินการหรือไม่?`,
      confirmLabel: `เปิดใช้งานปี ${nextYr}`,
      cancelLabel: 'ยกเลิก',
      tone: 'primary',
      onConfirm: () => {
        setConfirmModal(null);
        executeCreateNextYear();
      }
    });
  };


  const prefillSubmissionFromUser = (prev, userObj) => {
    if (!userObj) return prev;
    const baseMembers = Array.isArray(prev.members) && prev.members.length > 0
      ? prev.members
      : [{ fullName: '', role: 'หัวหน้าทีม', memberStatus: '', idCard: '' }];
    const firstMember = typeof baseMembers[0] === 'string'
      ? { fullName: baseMembers[0], role: 'หัวหน้าทีม', memberStatus: '', idCard: '' }
      : { memberStatus: '', ...baseMembers[0] };
    if (!firstMember.fullName && userObj.fullName) {
      firstMember.fullName = userObj.fullName;
    }
    const nextMembers = [firstMember, ...baseMembers.slice(1)];
    const prevPrimary = prev.primaryCoordinator || {};
    return {
      ...prev,
      affiliation: prev.affiliation || userObj.institution || '',
      members: nextMembers,
      primaryCoordinator: {
        ...prevPrimary,
        name: prevPrimary.name || userObj.fullName || '',
        phone: prevPrimary.phone || userObj.phone || '',
        email: prevPrimary.email || userObj.email || ''
      }
    };
  };

  const fetchMySubmissions = (tokenOverride = authToken, userOverride = user) => {
    const activeToken = tokenOverride || authToken;
    const activeUser = userOverride || user;
    if (!activeToken && !activeUser) {
      setMySubmissions([]);
      return;
    }
    setMySubmissionsLoading(true);
    fetch(`${API_BASE}/submissions/my`, buildApiFetchOptions({}, activeToken))
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setMySubmissions(data.data);
          setSubForm(prev => {
            let nextForm = prev;
            const belongsToCurrentUser = prev.id && data.data.some(s => s.id === prev.id);
            if (prev.id && !belongsToCurrentUser) {
              nextForm = data.data.length > 0
                ? hydrateSubmissionFormFromServer(data.data[0])
                : prefillSubmissionFromUser(createInitialSubmissionForm(), activeUser);
            } else if (data.data.length > 0 && !prev.id && !prev.titleTh) {
              nextForm = hydrateSubmissionFormFromServer(data.data[0]);
            } else if (data.data.length === 0 && !prev.id) {
              nextForm = prefillSubmissionFromUser(prev, activeUser);
            }
            if (nextForm !== prev) {
              setPortalBaselineJson(JSON.stringify(nextForm));
              if (nextForm.id) setShowMyProjectsPanel(false);
            }
            return nextForm;
          });
        }
      })
      .catch(() => {})
      .finally(() => setMySubmissionsLoading(false));
  };
  const fetchMySubmissionsRef = useRef(fetchMySubmissions);
  fetchMySubmissionsRef.current = fetchMySubmissions;
  const fetchConfigForYearRef = useRef(fetchConfigForYear);
  fetchConfigForYearRef.current = fetchConfigForYear;

  // Restore draft submission from localStorage if available
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem('kmutnb_draft_submission');
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed && typeof parsed === 'object') {
          const normalized = normalizeDraftSubmission(parsed);
          setSubForm(normalized);
          setPortalBaselineJson(JSON.stringify(normalized));
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (authToken || user?.id) {
      fetchMySubmissionsRef.current(authToken, user);
    }
  }, [authToken, user]);

  // Navigate Helper
  const navigateTo = (view, subSection = null) => {
    if (view !== 'announcements') {
      setAnnSearch('');
      setAnnCategory('all');
    }
    setCurrentView(view);
    setMobileNavOpen(false);
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (view === 'home') {
      window.location.hash = '#/';
    } else if (subSection) {
      window.location.hash = `#/${view}`;
      setTimeout(() => {
        const el = document.getElementById(subSection);
        if (el) el.scrollIntoView({ behavior });
      }, 100);
    } else {
      window.location.hash = `#/${view}`;
      window.scrollTo({ top: 0, behavior });
    }
  };

  const [detailDomainModal, setDetailDomainModal] = useState(null);
  const [domainModalFromSubmission, setDomainModalFromSubmission] = useState(false);
  const [subError, setSubError] = useState('');
  const [showSecondaryCoord, setShowSecondaryCoord] = useState(false);
  const [shareToast, setShareToast] = useState('');
  const previouslyFocusedRef = useRef(null);
  const wasAnyModalOpenRef = useRef(false);

  const isPortalDirty = Boolean(
    showPortalModal &&
      portalTab === 'submission' &&
      !subSuccess &&
      JSON.stringify(subForm) !== portalBaselineJson
  );

  const saveLocalDraftBackup = (formObj = subForm) => {
    try {
      localStorage.setItem('kmutnb_draft_submission', JSON.stringify(stripIdCardsForStorage(formObj)));
      return true;
    } catch {
      return false;
    }
  };

  const showShareToast = (msg) => {
    setShareToast(msg);
    window.setTimeout(() => setShareToast(''), 3200);
  };

  const handleShareAwards = async ({ title, text, url, channel = 'auto' } = {}) => {
    const targetUrl = url || window.location.href;
    const shareTitle = title || 'KMUTNB Innovation Awards 2027 (ประจำปี 2570)';
    const shareText = text || 'เชิญชวนส่งผลงานนวัตกรรมเข้าประกวด KMUTNB Innovation Awards 2027 เงินรางวัลรวม 255,000 บาท';

    if (channel === 'line') {
      const lineShareUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(targetUrl)}&text=${encodeURIComponent(shareText)}`;
      window.open(lineShareUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (channel === 'auto' && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: targetUrl });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(`${shareText} ${targetUrl}`);
        showShareToast('คัดลอกลิงก์เรียบร้อย — ส่งต่อให้ทีมหรืออาจารย์ได้ทันที');
        return;
      } catch {}
    }

    showShareToast(`ลิงก์สำหรับแชร์: ${targetUrl}`);
  };

  const runWithPortalUnsavedGuard = (onProceed) => {
    if (!isPortalDirty) {
      onProceed();
      return;
    }
    saveLocalDraftBackup(subForm);
    setConfirmModal({
      title: 'มีการแก้ไขที่ยังไม่ได้บันทึกขึ้นระบบ',
      message:
        'ระบบสำรองข้อมูลที่กรอกไว้ในเบราว์เซอร์ให้แล้ว แต่ยังไม่ได้บันทึกลงบัญชีเซิร์ฟเวอร์ ต้องการดำเนินการต่อและละทิ้งการแก้ไขในเซสชันนี้หรือไม่?',
      confirmLabel: 'ดำเนินการต่อ',
      cancelLabel: 'กลับไปแก้ไขต่อ',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        onProceed();
      }
    });
  };

  const closePortalWithGuard = () => {
    if (portalTab === 'submission' && !subSuccess && isPortalDirty) {
      saveLocalDraftBackup(subForm);
      setConfirmModal({
        title: 'ยังไม่ได้บันทึกข้อมูลขึ้นระบบ',
        message:
          'คุณมีการแก้ไขข้อมูลที่ยังไม่ได้กดบันทึกขึ้นระบบ (ระบบสำรองข้อมูลไว้ในเครื่องชั่วคราวแล้ว) ต้องการปิดหน้าต่างนี้หรือไม่?',
        confirmLabel: 'ปิดหน้าต่าง',
        cancelLabel: 'อยู่ต่อเพื่อบันทึก',
        tone: 'danger',
        onConfirm: () => {
          setConfirmModal(null);
          setShowPortalModal(false);
        }
      });
      return;
    }
    if (portalTab === 'submission' && !subSuccess) {
      saveLocalDraftBackup(subForm);
    }
    setShowPortalModal(false);
  };
  const closePortalWithGuardRef = useRef(closePortalWithGuard);
  closePortalWithGuardRef.current = closePortalWithGuard;

  const closeJudgingWithGuard = () => {
    if (activeEvalSubmission && isEvalDirty) {
      closeEvalDrawerWithGuard(() => setShowJudgingModal(false));
      return;
    }
    setShowJudgingModal(false);
  };
  const closeJudgingWithGuardRef = useRef(closeJudgingWithGuard);
  closeJudgingWithGuardRef.current = closeJudgingWithGuard;

  useEffect(() => {
    const handleHashChange = () => {
      const nextResetToken = parseResetTokenFromHash();
      if (nextResetToken) {
        setResetPasswordToken(nextResetToken);
        setAuthError('');
        setResetNotice('');
        setResetForm({ newPassword: '', confirmPassword: '' });
        setPortalTab('reset');
        setShowPortalModal(true);
        setCurrentView('home');
        return;
      }
      const nextView = parseRoute();
      if (nextView !== 'announcements') {
        setAnnSearch('');
        setAnnCategory('all');
      }
      setCurrentView(nextView);
    };
    window.addEventListener('hashchange', handleHashChange);

    fetchConfigForYearRef.current();

    try {
      localStorage.removeItem('innoaward_token');
    } catch {}

    const mountFetchOptions = {
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    };

    fetch(`${API_BASE}/auth/session`, mountFetchOptions)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (res.status === 401 || res.status === 403 || (res.ok && data?.success && !data?.authenticated)) {
          setUser(null);
          setAuthToken('');
          setMySubmissions([]);
          try {
            localStorage.removeItem('innoaward_user');
          } catch {}
          return;
        }
        if (res.ok && data?.success && data?.authenticated && data?.user) {
          setUser(data.user);
          try {
            localStorage.setItem('innoaward_user', JSON.stringify(data.user));
          } catch {}
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/winners`, mountFetchOptions)
      .then(res => res.json())
      .then(data => setWinners(data.data || []))
      .catch(err => console.warn('Using local fallback for winners:', err));

    fetch(`${API_BASE}/announcements`, mountFetchOptions)
      .then(res => res.json())
      .then(data => {
        if (data.data && data.data.length > 0) {
          setAnnouncementsList(normalizeAnnouncementsList(data.data));
        }
      })
      .catch(err => console.warn('Using local fallback for announcements:', err));

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    if (user && portalTab !== 'submission' && !returnToStatusCode) {
      setPortalTab('submission');
    }
  }, [user, portalTab, returnToStatusCode]);

  useEffect(() => {
    const hasOpenModal = Boolean(
      mobileNavOpen ||
        showPortalModal ||
        showStatusModal ||
        selectedWinnerModal ||
        detailDomainModal ||
        showJudgingModal ||
        editingAdminSubmission ||
        confirmModal
    );

    if (hasOpenModal && !wasAnyModalOpenRef.current) {
      previouslyFocusedRef.current = document.activeElement;
    }
    if (!hasOpenModal && wasAnyModalOpenRef.current) {
      const prevEl = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (prevEl && typeof prevEl.focus === 'function' && prevEl.isConnected) {
        window.setTimeout(() => prevEl.focus({ preventScroll: true }), 0);
      }
    }
    wasAnyModalOpenRef.current = hasOpenModal;

    if (!hasOpenModal) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialogs = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
    const modal = dialogs[dialogs.length - 1];
    modal?.focus({ preventScroll: true });

    const handleModalKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (event.defaultPrevented || document.querySelector('[data-editorial-select-popup]')) {
          return;
        }
        if (confirmModal) {
          setConfirmModal(null);
          return;
        }
        if (editingAdminSubmission) {
          setEditingAdminSubmission(null);
          return;
        }
        if (detailDomainModal) {
          setDetailDomainModal(null);
          setDomainModalFromSubmission(false);
          return;
        }
        if (mobileNavOpen) {
          setMobileNavOpen(false);
          return;
        }
        if (showPortalModal) {
          closePortalWithGuardRef.current();
          return;
        }
        if (showJudgingModal) {
          closeJudgingWithGuardRef.current();
          return;
        }
        setShowStatusModal(false);
        setSelectedWinnerModal(null);
        setDetailDomainModal(null);
        setDomainModalFromSubmission(false);
        return;
      }

      if (event.key !== 'Tab' || !modal) return;
      if (document.querySelector('[data-editorial-select-popup]')) return;
      const focusable = Array.from(
        modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter((el) => !el.disabled && el.offsetParent !== null);
      if (focusable.length < 1) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (document.activeElement === modal) {
        if (event.shiftKey) {
          event.preventDefault();
          last.focus();
        }
        return;
      }
      if (focusable.length < 2) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleModalKeyDown);
    return () => {
      document.removeEventListener('keydown', handleModalKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileNavOpen, showPortalModal, showStatusModal, selectedWinnerModal, detailDomainModal, showJudgingModal, editingAdminSubmission, confirmModal]);

  useEffect(() => {
    if (currentView !== 'guidelines') return undefined;

    const sections = ['eligibility', 'domains', 'prizes', 'standards', 'criteria']
      .map(id => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return undefined;

    const sectionFromHash = window.location.hash.split('#')[2];
    if (sections.some(section => section.id === sectionFromHash)) {
      setActiveGuidelineSection(sectionFromHash);
      window.setTimeout(() => {
        document.getElementById(sectionFromHash)?.scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 0);
    }

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) {
          setActiveGuidelineSection(visible.target.id);
        }
      },
      { rootMargin: '-150px 0px -55% 0px', threshold: 0.01 }
    );

    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [currentView]);

  const scrollToGuidelineSection = (sectionId) => {
    setActiveGuidelineSection(sectionId);
    window.location.hash = `#/guidelines#${sectionId}`;
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start'
      });
    }, 0);
  };

  // Filter Announcements
  const filteredAnnouncements = announcementsList.filter(a => {
    if (annCategory !== 'all' && a.category !== annCategory) return false;
    if (annSearch.trim()) {
      const q = annSearch.toLowerCase();
      const matchTitle = a.title.toLowerCase().includes(q);
      const matchAbstract = a.abstract.toLowerCase().includes(q);
      const matchRoster = (a.roster || []).some(r => r.team.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q));
      if (!matchTitle && !matchAbstract && !matchRoster) return false;
    }
    return true;
  });

  // Filter Winners
  const filteredWinners = (winners.length > 0 ? winners : FALLBACK_WINNERS).filter(w => {
    if (selectedYear !== 'all' && String(w.year) !== String(selectedYear)) return false;
    if (!matchesMultiDomainFilter(w.category, selectedDomains, activeDomains)) return false;
    if (!matchesMultiValueFilter(w.educationLevel, selectedLevels)) return false;
    if (winnerSearch.trim()) {
      const q = winnerSearch.toLowerCase();
      const matchTitleTh = (w.titleTh || '').toLowerCase().includes(q);
      const matchTitleEn = (w.titleEn || '').toLowerCase().includes(q);
      const matchTeam = (w.teamName || '').toLowerCase().includes(q);
      const matchInst = (w.institution || '').toLowerCase().includes(q);
      const matchCode = (w.trackingCode || '').toLowerCase().includes(q);
      if (!matchTitleTh && !matchTitleEn && !matchTeam && !matchInst && !matchCode) return false;
    }
    return true;
  });

  const executeLogout = () => {
    const resetYear = activeCompetitionYear || 2570;
    const emptyForm = createInitialSubmissionForm();
    const tokenToRevoke = authToken;
    fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(tokenToRevoke ? { Authorization: `Bearer ${tokenToRevoke}` } : {})
      }
    }).catch(() => {});
    setUser(null);
    setAuthToken('');
    setMySubmissions([]);
    setSubForm(emptyForm);
    setPortalBaselineJson(JSON.stringify(emptyForm));
    setSubSuccess(null);
    setAuthError('');
    setSubError('');
    setInvalidFieldId('');
    setDraftNotice('');
    setReturnToStatusCode('');
    setForgotEmail('');
    setForgotNotice('');
    setResetNotice('');
    setResetPasswordToken('');
    setResetForm({ newPassword: '', confirmPassword: '' });
    setShowResetPassword(false);
    setAdminResetForm({ email: '', customPassword: '' });
    setAdminResetResult(null);
    setPortalTab('login');
    setRegForm({
      email: '',
      password: '',
      fullName: '',
      phone: '',
      institution: '',
      educationLevel: 'general_public'
    });
    setShowRegPassword(false);
    setShowLoginPassword(false);
    setShowJudgingModal(false);
    setJudgingTab('queue');
    setActiveEvalSubmission(null);
    setCategoryCriteriaTrees({});
    setSelectedJudgeYear(resetYear);
    setJudgeRoyalTrophyPublished(royalTrophyPublished);
    setJudgeSharedCriteria(sharedCriteria);
    setJudgeDynamicCategories(dynamicCategories);
    setJudgeDynamicLevels(dynamicLevels);
    setJudgeTotalPrizePool(totalPrizePool);
    setDeadlineEditValue(submissionDeadlineIso);
    try {
      localStorage.removeItem('innoaward_token');
      localStorage.removeItem('innoaward_user');
      localStorage.removeItem('kmutnb_draft_submission');
      localStorage.removeItem('kmutnb_submissions_history');
    } catch {}
  };

  const handleLogout = () => {
    if (isPortalDirty) {
      runWithPortalUnsavedGuard(executeLogout);
      return;
    }
    executeLogout();
  };

  const handleDeleteDraft = (proj) => {
    if (!proj?.id || (!authToken && !user)) return;
    setConfirmModal({
      title: 'ยืนยันการลบฉบับร่าง',
      message: `ต้องการลบฉบับร่างผลงาน "${proj.titleTh || proj.trackingCode}" (${proj.trackingCode}) ออกจากบัญชีหรือไม่? การลบนี้ไม่สามารถกู้คืนได้`,
      confirmLabel: 'ลบฉบับร่างถาวร',
      cancelLabel: 'ยกเลิก',
      tone: 'danger',
      onConfirm: () => {
        setConfirmModal(null);
        setSubmissionLoading(true);
        setSubError('');
        setDraftNotice('');
        fetch(`${API_BASE}/submissions/${encodeURIComponent(proj.id)}`, buildApiFetchOptions({
          method: 'DELETE'
        }))
          .then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
              setMySubmissions(prev => prev.filter(item => item.id !== proj.id));
              if (subForm.id === proj.id) {
                const fresh = prefillSubmissionFromUser(createInitialSubmissionForm(), user);
                setSubForm(fresh);
                setPortalBaselineJson(JSON.stringify(fresh));
                setSubmissionStep(1);
                setShowMyProjectsPanel(true);
                try {
                  localStorage.removeItem('kmutnb_draft_submission');
                } catch {}
              }
              setDraftNotice(`ลบฉบับร่าง ${proj.trackingCode} เรียบร้อยแล้ว`);
              fetchMySubmissions(authToken);
            } else {
              setSubError(data.message || 'ไม่สามารถลบฉบับร่างได้');
            }
          })
          .catch(() => {
            setSubError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบฉบับร่างได้ กรุณาลองใหม่อีกครั้ง');
          })
          .finally(() => setSubmissionLoading(false));
      }
    });
  };

  const handleAuthRegister = (e) => {
    e.preventDefault();
    if (authLoading) return;
    const fullName = String(regForm.fullName || '').trim();
    const email = String(regForm.email || '').trim();
    const phone = String(regForm.phone || '').trim();
    const institution = String(regForm.institution || '').trim();
    const password = String(regForm.password || '');
    if (!fullName) {
      setAuthError('กรุณากรอกชื่อ-นามสกุล ผู้เสนอผลงาน / หัวหน้าทีม');
      return;
    }
    if (!email || !isValidEmailFormat(email)) {
      setAuthError('รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    if (!phone || !isValidThaiPhone(phone)) {
      setAuthError('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก');
      return;
    }
    if (!institution) {
      setAuthError('กรุณากรอกชื่อสถาบัน / โรงเรียน / บริษัท');
      return;
    }
    if (password.length < 8) {
      setAuthError('รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    fetch(`${API_BASE}/auth/register`, buildApiFetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(regForm)
    }, ''))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setUser(data.user);
          setAuthToken(data.token || '');
          setRegForm(prev => ({ ...prev, password: '' }));
          setShowRegPassword(false);
          setShowLoginPassword(false);
          try {
            localStorage.removeItem('innoaward_token');
            localStorage.setItem('innoaward_user', JSON.stringify(data.user));
          } catch {}
          fetchMySubmissions(data.token || '', data.user);
          if (data.user?.role === 'ADMIN' || data.user?.role === 'JUDGE') {
            fetchJudgingWorkspace(selectedJudgeYear, data.token || '', data.user?.role);
          }
          if (data.user?.role === 'ADMIN' || data.user?.role === 'JUDGE') {
            setShowPortalModal(false);
            setShowJudgingModal(true);
          } else {
            setSubForm(prev => {
              if (prev.id) return prev;
              const next = prefillSubmissionFromUser(prev, data.user);
              setPortalBaselineJson(JSON.stringify(next));
              return next;
            });
            setPortalTab('submission');
          }
          if (!prefersReducedMotion()) {
            fireConfetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
          }
        } else {
          setAuthError(data.message || 'ไม่สามารถลงทะเบียนได้ กรุณาตรวจสอบข้อมูลอีกครั้ง');
        }
      })
      .catch(() => {
        setAuthError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ยืนยันตัวตนได้ กรุณาลองใหม่อีกครั้ง');
      })
      .finally(() => setAuthLoading(false));
  };

  const handleAuthLogin = (e) => {
    e.preventDefault();
    if (authLoading) return;
    if (!regForm.email.trim() || !regForm.password) {
      setAuthError('กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน');
      return;
    }
    if (!isValidEmailFormat(regForm.email)) {
      setAuthError('รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    fetch(`${API_BASE}/auth/login`, buildApiFetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regForm.email, password: regForm.password })
    }, ''))
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setUser(data.user);
          setAuthToken(data.token || '');
          setRegForm(prev => ({ ...prev, password: '' }));
          setShowRegPassword(false);
          setShowLoginPassword(false);
          try {
            localStorage.removeItem('innoaward_token');
            localStorage.setItem('innoaward_user', JSON.stringify(data.user));
          } catch {}
          fetchMySubmissions(data.token || '', data.user);
          if (data.user?.role === 'ADMIN' || data.user?.role === 'JUDGE') {
            fetchJudgingWorkspace(selectedJudgeYear, data.token || '', data.user?.role);
          }
          if (returnToStatusCode) {
            const targetCode = returnToStatusCode;
            setReturnToStatusCode('');
            setShowPortalModal(false);
            setShowStatusModal(true);
            setTrackingSearch(targetCode);
            executeStatusSearch(targetCode, data.token || authToken);
          } else if (data.user?.role === 'ADMIN' || data.user?.role === 'JUDGE') {
            setShowPortalModal(false);
            setShowJudgingModal(true);
          } else {
            setSubForm(prev => {
              if (prev.id) return prev;
              const next = prefillSubmissionFromUser(prev, data.user);
              setPortalBaselineJson(JSON.stringify(next));
              return next;
            });
            setPortalTab('submission');
          }
        } else {
          setAuthError(data.message || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง โปรดลองใหม่อีกครั้ง');
        }
      })
      .catch(() => {
        setAuthError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ยืนยันตัวตนได้ กรุณาลองใหม่อีกครั้ง');
      })
      .finally(() => setAuthLoading(false));
  };

  const handleForgotPassword = (e) => {
    e.preventDefault();
    if (authLoading) return;
    const cleanEmail = String(forgotEmail || '').trim();
    if (!cleanEmail || !isValidEmailFormat(cleanEmail)) {
      setAuthError('กรุณากรอกอีเมลที่ถูกต้องสำหรับรับลิงก์ตั้งรหัสผ่านใหม่');
      return;
    }
    setAuthError('');
    setForgotNotice('');
    setAuthLoading(true);
    fetch(`${API_BASE}/auth/forgot-password`, buildApiFetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    }, ''))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setForgotNotice(
            data.message ||
              'หากอีเมลนี้ลงทะเบียนอยู่ในระบบ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยังกล่องจดหมายของคุณแล้ว (ลิงก์มีอายุ 30 นาที)'
          );
        } else {
          setAuthError(data.message || 'ไม่สามารถส่งคำขอตั้งรหัสผ่านใหม่ได้ในขณะนี้');
        }
      })
      .catch(() => {
        setAuthError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
      })
      .finally(() => setAuthLoading(false));
  };

  const handleResetPassword = (e) => {
    e.preventDefault();
    if (authLoading) return;
    if (!resetPasswordToken || resetPasswordToken.length < 16) {
      setAuthError('ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้อง กรุณาขอลิงก์ใหม่อีกครั้ง');
      return;
    }
    if (!resetForm.newPassword || resetForm.newPassword.length < 8) {
      setAuthError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setAuthError('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setAuthError('');
    setResetNotice('');
    setAuthLoading(true);
    fetch(`${API_BASE}/auth/reset-password`, buildApiFetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: resetPasswordToken,
        newPassword: resetForm.newPassword
      })
    }, ''))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setResetNotice(data.message || 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่');
          setResetForm({ newPassword: '', confirmPassword: '' });
          setResetPasswordToken('');
          if (window.location.hash.startsWith('#/reset-password')) {
            window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/`);
          }
          setPortalTab('login');
        } else {
          setAuthError(data.message || 'ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว');
        }
      })
      .catch(() => {
        setAuthError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
      })
      .finally(() => setAuthLoading(false));
  };

  const handleAdminResetUserPassword = (e) => {
    e.preventDefault();
    if (adminResetLoading) return;
    const cleanEmail = String(adminResetForm.email || '').trim();
    const customPass = String(adminResetForm.customPassword || '').trim();
    if (!cleanEmail || !isValidEmailFormat(cleanEmail)) {
      setJudgingError('กรุณากรอกอีเมลผู้ใช้ที่ต้องการรีเซ็ตรหัสผ่านให้ถูกต้อง');
      return;
    }
    if (customPass && customPass.length < 8) {
      setJudgingError('หากกำหนดรหัสผ่านเอง ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    setJudgingError('');
    setJudgingNotice('');
    setAdminResetResult(null);
    setAdminResetLoading(true);
    fetch(`${API_BASE}/auth/admin/reset-password`, buildApiFetchOptions({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        ...(customPass ? { newPassword: customPass } : {})
      })
    }))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && data.data) {
          setAdminResetResult(data.data);
          setAdminResetForm({ email: '', customPassword: '' });
          setJudgingNotice(data.message || `รีเซ็ตรหัสผ่านสำหรับ ${data.data.email} สำเร็จ`);
        } else {
          setJudgingError(data.message || 'ไม่สามารถรีเซ็ตรหัสผ่านผู้ใช้ได้');
        }
      })
      .catch(() => {
        setJudgingError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
      })
      .finally(() => setAdminResetLoading(false));
  };

  const canEditSubmissionRecord = (rec) => {
    if (!rec || !rec.id) return false;
    if (user?.role === 'ADMIN') return true;
    if (deadlinePassed) return false;
    const recYear = Number(rec.year || activeCompetitionYear);
    if (recYear !== Number(activeCompetitionYear)) return false;
    return rec.status === 'DRAFT' || rec.status === 'SUBMITTED';
  };

  const selectedSubmissionTier = dynamicLevels.find(
    l => (l.code || l.id) === subForm.educationLevel
  );
  const selectedTierRequiresPrototype = selectedSubmissionTier
    ? selectedSubmissionTier.requiresPrototype !== false
    : true;

  const focusFirstInvalidSubmissionField = (step, errMsg) => {
    const msg = String(errMsg || '');
    let targetId = '';
    if (step === 1) {
      if (msg.includes('ชื่อผลงาน')) targetId = 'submission-title-th';
      else if (msg.includes('ชื่อทีม')) targetId = 'submission-team';
      else if (msg.includes('สังกัด')) targetId = 'submission-affiliation';
      else if (msg.includes('สรุปผลงาน')) targetId = 'submission-abstract';
      else if (msg.includes('พัฒนาเพิ่มเติม') || msg.includes('ต่อยอด')) targetId = 'submission-development-note';
      else if (msg.includes('ชื่อรางวัล') || (msg.includes('ประวัติการได้รับรางวัล') && subForm.priorAwardStatus === 'AWARDED')) targetId = 'submission-prior-award-detail';
      else if (msg.includes('สถานะการพัฒนา')) targetId = 'screening-group-dev';
      else if (msg.includes('ประวัติการได้รับรางวัล')) targetId = 'screening-group-award';
      else if (msg.includes('ระดับความพร้อม')) targetId = 'screening-group-proto';
      else if (msg.includes('กลุ่มเป้าหมาย')) targetId = 'screening-group-target';
      else if (msg.includes('ทรัพย์สินทางปัญญา')) targetId = 'screening-group-ip';
    } else if (step === 2) {
      if (msg.includes('สมาชิก')) targetId = 'submission-members-box';
      else if (msg.includes('อาจารย์ที่ปรึกษา')) {
        if (!String(subForm.advisorName || '').trim()) targetId = 'submission-advisor-name';
        else if (!String(subForm.advisorAffiliation || '').trim()) targetId = 'submission-advisor-affiliation';
        else if (!String(subForm.advisorPhone || '').trim()) targetId = 'submission-advisor-phone';
        else targetId = 'submission-advisor-email';
      } else if (msg.includes('ผู้ประสานงาน') || msg.includes('อีเมล') || msg.includes('โทรศัพท์') || msg.includes('เบอร์')) {
        if (!String(subForm.primaryCoordinator?.name || '').trim() && msg.includes('ชื่อ')) targetId = 'primary-coord-name';
        else if (!String(subForm.primaryCoordinator?.email || '').trim() || msg.includes('อีเมล')) targetId = 'primary-coord-email';
        else targetId = 'primary-coord-phone';
      }
    } else if (step === 3) {
      if (msg.includes('ข้อเสนอโครงการ') || msg.includes('PDF')) targetId = 'submission-document-url';
      else if (msg.includes('วิดีโอ') || msg.includes('VDO')) targetId = 'submission-video';
      else if (msg.includes('รูปภาพ') || msg.includes('Image')) targetId = 'submission-cover-image';
      else if (msg.includes('Prototype') || msg.includes('ต้นแบบ')) targetId = 'submission-prototype-confirmed';
      else if (msg.includes('ทรัพย์สินทางปัญญา')) targetId = 'submission-ip-originality-confirmed';
      else if (msg.includes('เผยแพร่')) targetId = 'submission-publication-consent-confirmed';
    }
    setInvalidFieldId(targetId);
    if (targetId) {
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
          if (typeof el.focus === 'function' && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName)) {
            el.focus({ preventScroll: true });
          } else {
            el.querySelector('input, textarea, select, button')?.focus({ preventScroll: true });
          }
        }
      }, 60);
    }
  };

  const scrollPortalErrorIntoView = () => {
    window.setTimeout(() => {
      const container = document.querySelector('.modal-box .modal-scroll-body');
      container?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }, 40);
  };

  const handleSubmission = (isDraft = false) => {
    if (submissionLoading) return;

    if (deadlinePassed && user?.role !== 'ADMIN') {
      setSubError('ปิดรับสมัครและสิ้นสุดเวลาแก้ไขข้อมูลใบสมัครแล้ว (หากต้องการแนบโปสเตอร์หรือสไลด์นำเสนอ กรุณากดดูแฟ้มสถานะของโครงการ)');
      scrollPortalErrorIntoView();
      return;
    }

    if (!subForm.id && currentYearMySubmissions.length >= MAX_PROJECTS_PER_ACCOUNT && user?.role !== 'ADMIN') {
      setSubError(`บัญชีของคุณสร้างผลงานปี ${activeCompetitionYear} ครบโควตาสูงสุด ${MAX_PROJECTS_PER_ACCOUNT} โครงการแล้ว (กรุณาเลือกแก้ไขโครงการเดิมจากรายการผลงานของฉันด้านบน)`);
      scrollPortalErrorIntoView();
      return;
    }

    if (isDraft) {
      const draftErr = validateSubmissionStep(subForm, 0, true);
      if (draftErr) {
        setSubmissionStep(1);
        setSubError(draftErr);
        focusFirstInvalidSubmissionField(1, draftErr);
        return;
      }
      saveLocalDraftBackup(subForm);

      if (authToken || user) {
        setSubmissionLoading(true);
        setSubError('');
        setInvalidFieldId('');
        const draftPayload = buildSubmissionApiPayload(subForm, true, user?.id || 'guest-user');
        fetch(`${API_BASE}/submissions`, buildApiFetchOptions({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(draftPayload)
        }))
          .then(res => res.json())
          .then(data => {
            if (data.success && data.data) {
              const hydrated = hydrateSubmissionFormFromServer(data.data);
              setSubForm(hydrated);
              setPortalBaselineJson(JSON.stringify(hydrated));
              fetchMySubmissions(authToken);
              setDraftNotice(`บันทึกแบบร่างขึ้นระบบบัญชีสำเร็จ (${data.data.trackingCode})! คุณสามารถล็อกอินกลับมาแก้ไขต่อได้จนถึงวันปิดรับสมัคร`);
            } else {
              setSubError(data.message || 'ไม่สามารถบันทึกแบบร่างได้');
              scrollPortalErrorIntoView();
            }
          })
          .catch(() => {
            setSubError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกแบบร่างขึ้นบัญชีได้ (สำรองข้อมูลไว้ในเบราว์เซอร์ชั่วคราวแล้ว) กรุณาลองใหม่อีกครั้ง');
            scrollPortalErrorIntoView();
          })
          .finally(() => setSubmissionLoading(false));
        return;
      }

      setPortalBaselineJson(JSON.stringify(subForm));
      setDraftNotice('บันทึกแบบร่างสำเร็จเรียบร้อยแล้ว! ข้อมูลถูกเก็บไว้ในเครื่องของคุณและสามารถแก้ไขหรือส่งต่อได้ตลอดเวลา');
      setSubError('');
      setInvalidFieldId('');
      return;
    }

    // Validate all 3 steps in order
    for (const s of [1, 2, 3]) {
      const stepErr = validateSubmissionStep(subForm, s, false, {
        requiresPrototype: selectedTierRequiresPrototype
      });
      if (stepErr) {
        setSubmissionStep(s);
        setSubError(stepErr);
        focusFirstInvalidSubmissionField(s, stepErr);
        return;
      }
    }

    if (!user && !authToken) {
      saveLocalDraftBackup(subForm);
      setAuthError('กรุณาเข้าสู่ระบบหรือลงทะเบียนบัญชีผู้สมัครก่อนส่งผลงานเข้าประกวด (ข้อมูลแบบร่างถูกสำรองไว้ในเครื่องแล้ว)');
      setPortalTab('login');
      return;
    }

    const apiPayload = buildSubmissionApiPayload(subForm, false, user?.id || 'guest-user');
    const isEditingSubmitted = Boolean(
      subForm.id &&
        mySubmissions.some((p) => p.id === subForm.id && p.status === 'SUBMITTED')
    );

    const executeFinalSubmission = () => {
      setSubError('');
      setInvalidFieldId('');
      setDraftNotice('');
      setSubmissionLoading(true);

      const finishSuccessSubmission = (code, serverData = null) => {
        const submissionRecord = normalizeStatusDossier({
          ...apiPayload,
          ...(serverData || {}),
          userId: user?.id || serverData?.userId || '',
          canEditArtifacts: true,
          trackingCode: code,
          submittedAt: new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }),
          status: 'SUBMITTED',
          rounds: {
            round1: { label: 'รอบคัดเลือกเอกสาร', status: serverData?.round1Status || 'PENDING' },
            round2: { label: 'รอบการประกวดออนไลน์', status: serverData?.round2Status || 'PENDING' },
            round3: { label: 'รอบตัดสิน', status: serverData?.round3Status || 'PENDING', result: serverData?.round3Result || 'รอประกาศผล' }
          },
          feedback: 'เอกสารข้อเสนอโครงการได้รับการบันทึกในระบบเรียบร้อยแล้ว อยู่ระหว่างการตรวจสอบคุณสมบัติและเอกสารโดยคณะกรรมการ'
        });

        try {
          const history = JSON.parse(localStorage.getItem('kmutnb_submissions_history') || '[]');
          const safeRecord = stripIdCardsForStorage(submissionRecord);
          const filtered = Array.isArray(history)
            ? history.filter(item => item?.trackingCode !== code).map(stripIdCardsForStorage)
            : [];
          localStorage.setItem('kmutnb_submissions_history', JSON.stringify([safeRecord, ...filtered]));
          localStorage.removeItem('kmutnb_draft_submission');
        } catch {}

        if (authToken || user) {
          fetchMySubmissions(authToken);
        }
        const emptyNext = createInitialSubmissionForm();
        setSubSuccess(submissionRecord);
        setSubForm(emptyNext);
        setPortalBaselineJson(JSON.stringify(emptyNext));
        setSubmissionStep(1);
        if (!prefersReducedMotion()) {
          fireConfetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        }
      };

      fetch(`${API_BASE}/submissions`, buildApiFetchOptions({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(apiPayload)
      }))
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data?.trackingCode) {
            finishSuccessSubmission(data.data.trackingCode, data.data);
          } else {
            setSubError(data.message || 'ไม่สามารถบันทึกการส่งผลงานได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง');
            scrollPortalErrorIntoView();
          }
        })
        .catch(() => {
          setSubError('ไม่สามารถเชื่อมต่อระบบเซิร์ฟเวอร์ได้ กรุณากด “บันทึกแบบร่าง” เพื่อสำรองข้อมูลไว้ในเครื่องและลองส่งใหม่อีกครั้ง');
          scrollPortalErrorIntoView();
        })
        .finally(() => setSubmissionLoading(false));
    };

    const matchedCat = activeDomains.find(d => d.id === subForm.category);
    const matchedLvl = dynamicLevels.find(l => (l.code || l.id) === subForm.educationLevel);
    setConfirmModal({
      type: 'submission_review',
      title: isEditingSubmitted
        ? 'ตรวจสอบข้อมูลก่อนบันทึกการแก้ไข'
        : 'ตรวจสอบข้อมูลก่อนส่งผลงานฉบับสมบูรณ์',
      message: isEditingSubmitted
        ? `ยืนยันบันทึกการแก้ไขข้อมูลผลงาน "${subForm.titleTh}" และส่งอีเมลยืนยันฉบับอัปเดตไปยังบัญชีของคุณหรือไม่?`
        : 'กรุณาตรวจสอบความถูกต้องของข้อมูล อีเมลติดต่อ และไฟล์ประกอบ ก่อนยืนยันส่งผลงานเข้าประกวด',
      reviewSummary: {
        trackingCode: subForm.trackingCode || '',
        titleTh: subForm.titleTh,
        categoryName: matchedCat?.titleTh || subForm.category,
        levelName: matchedLvl?.nameTh || subForm.educationLevel,
        teamName: subForm.teamName || 'ทีมสร้างสรรค์นวัตกรรม',
        memberCount: Array.isArray(subForm.members) ? subForm.members.length : 1,
        accountEmail: user?.email || '',
        coordEmail: subForm.primaryCoordinator?.email || '',
        coordPhone: subForm.primaryCoordinator?.phone || '',
        hasProposalPdf: Boolean(subForm.documentUrl),
        hasVideo: Boolean(subForm.videoUrl),
        hasCoverImage: Boolean(subForm.coverImage),
      },
      confirmLabel: isEditingSubmitted ? 'ยืนยันบันทึกการแก้ไขผลงาน' : 'ยืนยันส่งผลงานฉบับสมบูรณ์',
      cancelLabel: 'กลับไปแก้ไข',
      tone: 'primary',
      onConfirm: () => {
        setConfirmModal(null);
        executeFinalSubmission();
      }
    });
  };

  const executeStatusSearch = (rawQuery, tokenOverride = authToken) => {
    const query = String(rawQuery || '').trim();
    if (!query) {
      setStatusError('กรุณากรอกรหัสติดตามผลงาน (เช่น KMUTNB-2570-XXXX) ก่อนกดค้นหา');
      window.setTimeout(() => {
        document.getElementById('status-search')?.focus();
      }, 0);
      return;
    }

    const activeToken = tokenOverride || authToken;
    setStatusLoading(true);
    setStatusError('');
    setStatusResult(null);
    setShowLateArtifactEditor(false);
    setLateArtifactNotice('');
    setLateArtifactError('');

    const applyStatusDossier = (rawDossier) => {
      const normalized = normalizeStatusDossier(rawDossier);
      setStatusResult(normalized);
      setLateArtifactsForm({
        posterUrl: normalized.artifacts?.posterUrl || '',
        presentationUrl: normalized.artifacts?.presentationUrl || ''
      });
    };

    const checkFallback = () => {
      // 1. Check local submissions history (for previously submitted works on this browser)
      try {
        const history = JSON.parse(localStorage.getItem('kmutnb_submissions_history') || '[]');
        const matched = history.find(item => item.trackingCode.toLowerCase() === query.toLowerCase());
        if (matched) {
          applyStatusDossier(matched);
          return;
        }
      } catch {}

      // 2. Built-in 2569 official winners fallback (KMUTNB-2569-0001 .. KMUTNB-2569-0006)
      const qUpper = query.toUpperCase();
      const match2569 = qUpper.match(/^KMUTNB-2569-000([1-6])$/);
      if (match2569) {
        applyStatusDossier({ trackingCode: `KMUTNB-2569-000${match2569[1]}` });
      } else {
        setStatusError('ไม่พบรหัสติดตามผลงานนี้ในระบบ (กรุณาตรวจสอบรหัสในรูปแบบ KMUTNB-2570-XXXX หรือทดลองค้นหา KMUTNB-2569-0001)');
      }
    };

    fetch(`${API_BASE}/submissions/status/${encodeURIComponent(query)}`, buildApiFetchOptions({}, activeToken))
      .then(res => res.json())
      .then(data => {
        setStatusLoading(false);
        if (data.success && data.data) {
          applyStatusDossier(data.data);
        } else {
          checkFallback();
        }
      })
      .catch(() => {
        setStatusLoading(false);
        checkFallback();
      });
  };

  const handleStatusCheck = (e) => {
    e.preventDefault();
    executeStatusSearch(trackingSearch);
  };

  const handleSaveLateArtifacts = (e) => {
    e.preventDefault();
    if (!statusResult?.trackingCode || lateArtifactSaving) return;
    setLateArtifactSaving(true);
    setLateArtifactNotice('');
    setLateArtifactError('');

    const code = statusResult.trackingCode;
    fetch(`${API_BASE}/submissions/tracking/${encodeURIComponent(code)}/artifacts`, buildApiFetchOptions({
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        posterUrl: lateArtifactsForm.posterUrl.trim(),
        presentationUrl: lateArtifactsForm.presentationUrl.trim()
      })
    }))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && data.data) {
          const updatedDossier = normalizeStatusDossier(data.data);
          setStatusResult(updatedDossier);
          try {
            const history = JSON.parse(localStorage.getItem('kmutnb_submissions_history') || '[]');
            const nextHistory = Array.isArray(history)
              ? history.map(item =>
                  stripIdCardsForStorage(
                    item?.trackingCode?.toUpperCase() === code.toUpperCase() ? updatedDossier : item
                  )
                )
              : [];
            localStorage.setItem('kmutnb_submissions_history', JSON.stringify(nextHistory));
          } catch {}
          if (authToken || user) {
            fetchMySubmissions(authToken);
          }
          setLateArtifactNotice('บันทึกไฟล์ Poster และ Presentation เพิ่มเติมเรียบร้อยแล้ว');
          setShowLateArtifactEditor(false);
        } else {
          setLateArtifactError(
            data.message || 'ไม่สามารถบันทึกไฟล์เพิ่มเติมได้ กรุณาตรวจสอบลิงก์หรือสิทธิ์เจ้าของผลงานแล้วลองใหม่อีกครั้ง'
          );
        }
      })
      .catch(() => {
        setLateArtifactError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกไฟล์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกด “บันทึกไฟล์เพิ่มเติม” ใหม่อีกครั้ง');
      })
      .finally(() => setLateArtifactSaving(false));
  };

  const openSubmissionWithDomain = (domainId) => {
    setDomainModalFromSubmission(false);
    setSubForm(prev => {
      const next = { ...prev, category: domainId };
      return user && !next.id ? prefillSubmissionFromUser(next, user) : next;
    });
    setShowPortalModal(true);
    if (user) setPortalTab('submission');
  };

  const [activeHighlightChapter, setActiveHighlightChapter] = useState('hook');
  const [activePromoChapter, setActivePromoChapter] = useState('promo_hook');
  const [highlightSeekTime, setHighlightSeekTime] = useState(0);
  const [heroPreviewPaused, setHeroPreviewPaused] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [heroAudioMuted, setHeroAudioMuted] = useState(false);
  const [heroAwaitingGestureUnmute, setHeroAwaitingGestureUnmute] = useState(false);
  const userMutedHeroRef = useRef(false);
  const heroVideoRef = useRef(null);
  const highlightInlineVideoRef = useRef(null);
  const modalVideoRef = useRef(null);
  const anyHeroBlockingModalOpen = Boolean(
    showPortalModal || showStatusModal || selectedWinnerModal || detailDomainModal || showJudgingModal
  );

  useEffect(() => {
    const videoEl = heroVideoRef.current;
    if (!videoEl || currentView !== 'home') return undefined;

    let isVisibleInViewport = true;
    const syncPlayback = () => {
      if (heroPreviewPaused || document.hidden || !isVisibleInViewport || anyHeroBlockingModalOpen) {
        videoEl.pause();
      } else {
        const targetMuted = userMutedHeroRef.current ? true : heroAudioMuted;
        videoEl.muted = targetMuted;
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (!targetMuted) {
                setHeroAwaitingGestureUnmute(false);
              }
            })
            .catch(() => {
              if (!targetMuted && !userMutedHeroRef.current) {
                videoEl.muted = true;
                setHeroAudioMuted(true);
                setHeroAwaitingGestureUnmute(true);
                videoEl.play().catch(() => {});
              }
            });
        }
      }
    };

    let observer;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            isVisibleInViewport = entry.isIntersecting;
            syncPlayback();
          }
        },
        { threshold: 0.25 }
      );
      observer.observe(videoEl);
    }

    const handleVisibilityChange = () => syncPlayback();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    syncPlayback();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (observer) observer.disconnect();
    };
  }, [heroPreviewPaused, heroAudioMuted, currentView, anyHeroBlockingModalOpen]);

  useEffect(() => {
    if (!heroAwaitingGestureUnmute || heroPreviewPaused || currentView !== 'home' || anyHeroBlockingModalOpen) {
      return undefined;
    }

    const handleFirstInteraction = (event) => {
      if (userMutedHeroRef.current || document.hidden || !heroVideoRef.current) return;
      if (event.type === 'pointerdown' && event.target instanceof Element) {
        if (
          event.target.closest(
            '.hero-cinema-controls, .hero-cinema-video, .hero-cinema-watch-btn, .header-btn-cta, .header-btn-status, .header-btn-admin, .btn-ghost-auth, .mobile-nav-toggle-btn'
          )
        ) {
          return;
        }
      }
      if (
        event.type === 'keydown' &&
        ['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Escape'].includes(event.key)
      ) {
        return;
      }

      const videoEl = heroVideoRef.current;
      videoEl.muted = false;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setHeroAudioMuted(false);
            setHeroAwaitingGestureUnmute(false);
          })
          .catch(() => {
            videoEl.muted = true;
          });
      }
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, { capture: true });
      window.removeEventListener('keydown', handleFirstInteraction, { capture: true });
    };
  }, [heroAwaitingGestureUnmute, heroPreviewPaused, currentView, anyHeroBlockingModalOpen]);

  const handleToggleHeroAudio = () => {
    const videoEl = heroVideoRef.current;
    const nextMuted = !heroAudioMuted;
    userMutedHeroRef.current = nextMuted;
    setHeroAwaitingGestureUnmute(false);
    setHeroAudioMuted(nextMuted);
    if (videoEl) {
      videoEl.muted = nextMuted;
      if (!nextMuted) {
        setHeroPreviewPaused(false);
        videoEl.play().catch(() => {});
      }
    }
  };

  const activeHighlightItem = useMemo(
    () => getPublicHighlightItem(royalTrophyPublished),
    [royalTrophyPublished]
  );
  const activeHighlightChapters = useMemo(
    () => getHighlightChapters(royalTrophyPublished),
    [royalTrophyPublished]
  );
  const activeTopTrophyShort = royalTrophyPublished ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL;
  const judgeTopTrophyShort = judgeRoyalTrophyPublished ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL;

  const getHighlightChapterByTime = (seconds) => {
    if (seconds >= 55.6) return 'royal_climax';
    if (seconds >= 27.6) return 'prototypes';
    if (seconds >= 12.0) return 'arena';
    return 'hook';
  };

  const openWinnerModal = (w) => {
    setPlayingCardId(null);
    if (isPromo2570Item(w)) {
      setActivePromoChapter('promo_hook');
    }
    setSelectedWinnerModal(w);
  };

  const handleJumpToHighlightChapter = (chapter, { inModal = false } = {}) => {
    setActiveHighlightChapter(chapter.id);
    setHighlightSeekTime(chapter.time);

    if (inModal && modalVideoRef.current) {
      modalVideoRef.current.currentTime = chapter.time;
      modalVideoRef.current.play().catch(() => {});
      return;
    }

    if (playingCardId === activeHighlightItem.id && highlightInlineVideoRef.current) {
      highlightInlineVideoRef.current.currentTime = chapter.time;
      highlightInlineVideoRef.current.play().catch(() => {});
    } else {
      setPlayingCardId(activeHighlightItem.id);
    }
  };

  useEffect(() => {
    if (playingCardId === activeHighlightItem.id && highlightInlineVideoRef.current) {
      const videoEl = highlightInlineVideoRef.current;
      if (highlightSeekTime > 0 && videoEl.readyState >= 1 && Math.abs(videoEl.currentTime - highlightSeekTime) > 0.5) {
        videoEl.currentTime = highlightSeekTime;
      }
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
      }
    }
  }, [playingCardId, activeHighlightItem.id, highlightSeekTime]);

  const renderEventHighlightShowcase = ({ isHallOfFame = false } = {}) => {
    const posterUrl = getWinnerPosterUrl(activeHighlightItem);
    const videoInfo = getWinnerVideoInfo(activeHighlightItem);
    const isPlayingInline = playingCardId === activeHighlightItem.id;

    const handleActivateInline = (e) => {
      if (e) e.stopPropagation();
      setHighlightSeekTime(0);
      setActiveHighlightChapter('hook');
      if (playingCardId === activeHighlightItem.id && highlightInlineVideoRef.current) {
        highlightInlineVideoRef.current.currentTime = 0;
        highlightInlineVideoRef.current.play().catch(() => {});
      } else {
        setPlayingCardId(activeHighlightItem.id);
      }
    };

    return (
      <section
        aria-label="ประมวลภาพบรรยากาศวันจัดงานจริง ประจำปี 2569"
        className={`event-highlight-showcase ${isHallOfFame ? 'is-halloffame' : ''}`}
      >
        <div className="event-highlight-grid">
          {/* Left 60%: Cinema 16:9 Stage + 4 Interactive Chapter Jumps */}
          <div className="event-highlight-stage-col">
            <div
              className={`event-highlight-video-frame ${isPlayingInline ? 'is-playing' : ''}`}
              onClick={!isPlayingInline ? handleActivateInline : undefined}
            >
              {isPlayingInline ? (
                <video
                  key={`inline-player-${videoInfo.src}`}
                  ref={highlightInlineVideoRef}
                  src={videoInfo.src}
                  poster={posterUrl}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  className="winner-card-video-player"
                  onLoadedMetadata={(e) => {
                    if (highlightSeekTime > 0) {
                      e.currentTarget.currentTime = highlightSeekTime;
                    }
                    e.currentTarget.play().catch(() => {});
                  }}
                  onTimeUpdate={(e) => {
                    const ch = getHighlightChapterByTime(e.currentTarget.currentTime);
                    if (ch !== activeHighlightChapter) {
                      setActiveHighlightChapter(ch);
                    }
                  }}
                  onEnded={() => setPlayingCardId(null)}
                />
              ) : (
                <>
                  <img
                    src={posterUrl}
                    alt={activeHighlightItem.titleTh}
                    width={getImageDimensions(posterUrl).width}
                    height={getImageDimensions(posterUrl).height}
                    loading="lazy"
                    decoding="async"
                    className="winner-card-image"
                  />
                  <div className="winner-video-stage-scrim" aria-hidden="true" />

                  <div className="winner-video-stage-topbar">
                    <span className="badge-royal is-honor">
                      <HonorCrestMark className="w-3.5 h-3.5" />
                      <span>ประมวลภาพไฮไลท์ • 2569</span>
                    </span>
                    <span className="winner-video-badge">
                      <Film className="w-3.5 h-3.5" />
                      <span>{videoInfo.duration}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    className="winner-video-play-btn"
                    aria-label="เล่นวิดีโอประมวลภาพบรรยากาศวันจัดงานจริง ประจำปี 2569"
                    onClick={handleActivateInline}
                  >
                    <span className="event-highlight-play-circle">
                      <Play className="w-7 h-7" style={{ fill: 'currentColor', marginLeft: '2px' }} />
                    </span>
                  </button>
                </>
              )}
            </div>

            {/* Interactive Chapter Chips */}
            <div className="event-highlight-chapters" role="group" aria-label="เลือกช่วงเวลาสำคัญในวิดีโอไฮไลท์">
              {activeHighlightChapters.map((ch) => {
                const isActive = isPlayingInline && activeHighlightChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleJumpToHighlightChapter(ch)}
                    className={`event-chapter-chip ${isActive ? 'active' : ''}`}
                    title={`ข้ามไปยังช่วง ${ch.label} (${ch.timeLabel})`}
                  >
                    <span className="event-chapter-time">
                      <Play className="w-3 h-3" style={{ fill: 'currentColor' }} />
                      <span>{ch.timeLabel}</span>
                    </span>
                    <span className="event-chapter-label">{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 40%: Highlight Badge + Editorial Narrative + Highlight Metrics & Actions */}
          <div className="event-highlight-story-col">
            <div>
              <div className="event-highlight-badge-pill">
                <Play className="w-3.5 h-3.5" />
                <span>วิดีโอสรุปไฮไลท์</span>
                <span className="event-mode-tab-badge">01:29</span>
              </div>

              <h2 className="event-highlight-title">
                {royalTrophyPublished
                  ? 'ประมวลภาพบรรยากาศการประกวดและพิธีมอบถ้วยพระราชทานฯ ปี 2569'
                  : 'ประมวลภาพบรรยากาศการประกวดและพิธีมอบรางวัลเกียรติยศ ปี 2569'}
              </h2>
              <div className="event-highlight-en">
                {royalTrophyPublished
                  ? 'KMUTNB INNOVATION AWARDS 2026 • 6 AWARDED INNOVATIONS & CEREMONY'
                  : 'KMUTNB INNOVATION AWARDS 2026 • 6 AWARDED INNOVATIONS & STAGE'}
              </div>

              <p className="event-highlight-desc">
                {royalTrophyPublished
                  ? 'รวมภาพการทำงานจริงของ 6 ผลงานนวัตกรรมที่คว้ารางวัลประจำปี 2569 สลับกับบรรยากาศเวทีนำเสนอผลงานรอบชิงชนะเลิศและวินาทีแห่งความภาคภูมิใจในพิธีรับถ้วยพระราชทานฯ ณ อาคารอุทยานเทคโนโลยี มจพ.'
                  : 'รวมภาพการทำงานจริงของ 6 ผลงานนวัตกรรมที่คว้ารางวัลประจำปี 2569 สลับกับบรรยากาศเวทีนำเสนอผลงานรอบชิงชนะเลิศและวินาทีแห่งความภาคภูมิใจในพิธีมอบรางวัลเกียรติยศ ณ อาคารอุทยานเทคโนโลยี มจพ.'}
              </p>
            </div>

            <div>
              <div className="event-highlight-metrics" style={{ marginBottom: '16px' }}>
                <div className="event-highlight-metric-box">
                  <span className="event-highlight-metric-val">
                    {royalTrophyPublished ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL}
                  </span>
                  <span className="event-highlight-metric-lbl">
                    {royalTrophyPublished ? 'รางวัลสูงสุดเกียรติยศระดับประเทศ' : 'ไฮไลท์พิธีมอบรางวัลปี 2569'}
                  </span>
                </div>
                <div className="event-highlight-metric-box">
                  <span className="event-highlight-metric-val">6 ผลงานต้นแบบ</span>
                  <span className="event-highlight-metric-lbl">โชว์ศักยภาพจริง 5 สาขานวัตกรรม</span>
                </div>
                <div className="event-highlight-metric-box">
                  <span className="event-highlight-metric-val">26 มิ.ย. 2569</span>
                  <span className="event-highlight-metric-lbl">ณ อาคารอุทยานเทคโนโลยี มจพ.</span>
                </div>
              </div>

              <div className="event-highlight-actions">
                {!isPlayingInline && (
                  <button
                    type="button"
                    onClick={handleActivateInline}
                    className="btn-gold-cinema"
                  >
                    <Play className="w-4 h-4" style={{ fill: 'currentColor' }} />
                    <span>เล่นไฮไลท์</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openWinnerModal(activeHighlightItem)}
                  className="btn-outline-on-dark"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>ดูเต็มจอ</span>
                </button>

                {!isHallOfFame && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedYear('2569');
                      navigateTo('halloffame');
                    }}
                    className="btn-outline-on-dark"
                  >
                    <span>คลังผลงานปี 2569</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderWinnerVideoCard = (w, { isFeatured = false } = {}) => {
    const cardKey = w.id || w.trackingCode;
    const posterUrl = getWinnerPosterUrl(w);
    const videoInfo = getWinnerVideoInfo(w);
    const isPlayingInline = playingCardId === cardKey && (videoInfo.type === 'file' || videoInfo.type === 'embed');

    const handleVideoStageActivate = (e) => {
      e.stopPropagation();
      if (videoInfo.type === 'file' || videoInfo.type === 'embed') {
        setPlayingCardId(cardKey);
      } else {
        openWinnerModal(w);
      }
    };

    return (
      <article
        key={cardKey}
        className={`winner-card winner-video-card ${isFeatured ? 'winner-card-featured' : ''} ${isPlayingInline ? 'is-playing' : ''}`}
      >
        <div
          className="winner-card-image-wrap winner-card-video-stage"
          onClick={!isPlayingInline ? handleVideoStageActivate : undefined}
        >
          {isPlayingInline ? (
            videoInfo.type === 'file' ? (
              <video
                key={`inline-player-${cardKey}-${videoInfo.src}`}
                src={videoInfo.src}
                poster={posterUrl}
                controls
                autoPlay
                playsInline
                preload="auto"
                className="winner-card-video-player"
                onLoadedMetadata={(e) => {
                  e.currentTarget.play().catch(() => {});
                }}
                onEnded={() => setPlayingCardId(null)}
              />
            ) : (
              <iframe
                src={videoInfo.src}
                title={w.titleTh}
                className="winner-card-video-player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )
          ) : (
            <>
              <img
                src={posterUrl}
                alt={w.titleTh}
                width={getImageDimensions(posterUrl).width}
                height={getImageDimensions(posterUrl).height}
                loading="lazy"
                decoding="async"
                className="winner-card-image"
              />

              <div className="winner-video-stage-scrim" aria-hidden="true" />

              {/* Top Overlay Row: Award Badge + Video Format Duration Pill */}
              <div className="winner-video-stage-topbar">
                <div>{renderAwardBadge(w)}</div>
                <span className="winner-video-badge">
                  <Film className="w-3.5 h-3.5" />
                  <span>{videoInfo.duration}</span>
                </span>
              </div>

              {/* Center Cinema Play Button */}
              <button
                type="button"
                className="winner-video-play-btn"
                aria-label={`เล่นวิดีโอผลงาน ${w.titleTh}`}
                onClick={handleVideoStageActivate}
              >
                <span className="winner-video-play-circle">
                  <Play className="w-6 h-6" style={{ fill: 'currentColor', marginLeft: '2px' }} />
                </span>
              </button>
            </>
          )}
        </div>

        <div className="winner-card-body">
          <div>
            <div className="winner-card-badges" style={{ marginBottom: '8px' }}>
              <span className="badge-category">
                ปี {w.year || '2569'}
              </span>
              <span className="badge-category">
                {w.categoryNameTh || getCategoryNameTh(w)}
              </span>
              <span style={{ fontSize: '0.76rem', opacity: 0.78, alignSelf: 'center' }}>
                {w.educationLevelNameTh || getLevelNameTh(w, w.year)}
              </span>
            </div>

            <h3
              onClick={() => openWinnerModal(w)}
              style={{ cursor: 'pointer' }}
            >
              {w.titleTh}
            </h3>
            <div className="winner-card-en">{w.titleEn}</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: '6px', marginBottom: '8px', opacity: 0.92 }}>
              ทีม {w.teamName} <span style={{ opacity: 0.75, fontWeight: 400 }}>• {w.institution}</span>
            </div>
            <p>{w.abstractTh}</p>
          </div>

          <div className="winner-card-footer">
            <div className="winner-card-actions">
              {(videoInfo.type === 'file' || videoInfo.type === 'embed') && !isPlayingInline && (
                <button
                  type="button"
                  onClick={handleVideoStageActivate}
                  className="winner-action-play-inline"
                >
                  <Play className="w-3.5 h-3.5" style={{ fill: 'currentColor' }} />
                  <span>เล่นวิดีโอ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openWinnerModal(w)}
                className="winner-cta-btn"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>รับชมวิดีโอ &amp; รายละเอียด</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div>
      
      {/* ============================================================
          GLOBAL EDITORIAL HEADER & MOBILE DRAWER
          ============================================================ */}
      <header className="pro-header">
        <div className="pro-container">
          <div className="pro-header-inner">
            {/* Brand Logo */}
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="pro-brand"
              aria-label="หน้าแรก KMUTNB Innovation Awards 2027"
            >
              <img
                className="pro-brand-logo"
                src={getAssetUrl('/logo-68.png')}
                alt="KMUTNB Techno Park"
                width={262}
                height={99}
              />
              <span className="pro-brand-divider" aria-hidden="true" />
              <span className="pro-brand-text">
                <span className="brand-heading">
                  <strong className="brand-heading-kmutnb">KMUTNB</strong>{' '}
                  <span className="brand-heading-sub">INNOVATION AWARDS</span>
                </span>
                <span className="pro-brand-subtitle">อุทยานเทคโนโลยี มจพ.</span>
              </span>
            </button>

            {/* 6 Desktop Nav Links */}
            <nav className="pro-nav" aria-label="เมนูหลักของเว็บไซต์">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className={`pro-nav-link ${currentView === 'home' ? 'active' : ''}`}
                aria-current={currentView === 'home' ? 'page' : undefined}
              >
                หน้าแรก
              </button>
              <button
                type="button"
                onClick={() => navigateTo('guidelines')}
                className={`pro-nav-link ${currentView === 'guidelines' ? 'active' : ''}`}
                aria-current={currentView === 'guidelines' ? 'page' : undefined}
              >
                กติกาและรางวัล
              </button>
              <button
                type="button"
                onClick={() => navigateTo('schedule')}
                className={`pro-nav-link ${currentView === 'schedule' ? 'active' : ''}`}
                aria-current={currentView === 'schedule' ? 'page' : undefined}
              >
                กำหนดการ
              </button>
              <button
                type="button"
                onClick={() => navigateTo('announcements')}
                className={`pro-nav-link ${currentView === 'announcements' ? 'active' : ''}`}
                aria-current={currentView === 'announcements' ? 'page' : undefined}
              >
                ประกาศผล
              </button>
              <button
                type="button"
                onClick={() => navigateTo('halloffame')}
                className={`pro-nav-link ${currentView === 'halloffame' ? 'active' : ''}`}
                aria-current={currentView === 'halloffame' ? 'page' : undefined}
              >
                คลังผลงาน
              </button>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className={`pro-nav-link ${currentView === 'contact' ? 'active' : ''}`}
                aria-current={currentView === 'contact' ? 'page' : undefined}
              >
                ติดต่อ
              </button>
            </nav>

            {/* Header Action Buttons */}
            <div className={`pro-header-actions${(user?.role === 'ADMIN' || user?.role === 'JUDGE') ? ' header-has-admin' : ''}`}>
              <button
                type="button"
                aria-label="ตรวจสอบสถานะผลงาน"
                title="ตรวจสอบสถานะผลงาน"
                onClick={() => setShowStatusModal(true)}
                className="header-btn-status"
              >
                <Search className="w-4 h-4" />
                <span>ตรวจสถานะ</span>
              </button>

              {(user?.role === 'ADMIN' || user?.role === 'JUDGE') && (
                <button
                  type="button"
                  onClick={() => {
                    setShowJudgingModal(true);
                    fetchJudgingWorkspace(selectedJudgeYear, authToken, user?.role);
                  }}
                  className="btn-solid-primary header-btn-admin"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{user?.role === 'ADMIN' ? 'แอดมิน & กรรมการ' : 'ประเมินผลงาน'}</span>
                </button>
              )}

              {user ? (
                <div className="user-profile-pill">
                  <div className="user-avatar-badge" aria-hidden="true">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <span className="user-name-label" title={user.fullName || 'ผู้เข้าแข่งขัน'}>
                    {user.fullName || 'ผู้เข้าแข่งขัน'}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="ออกจากระบบ"
                    aria-label="ออกจากระบบ"
                    className="user-logout-btn"
                  >
                    ออก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="เข้าสู่ระบบ"
                  onClick={() => {
                    setPortalTab('login');
                    setShowPortalModal(true);
                  }}
                  className="btn-ghost-auth"
                >
                  <LogIn className="w-4 h-4" />
                  <span>เข้าสู่ระบบ</span>
                </button>
              )}

              {user?.role !== 'ADMIN' && user?.role !== 'JUDGE' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPortalModal(true);
                    if (user) setPortalTab('submission');
                    else setPortalTab('register');
                  }}
                  className="btn-solid-primary header-btn-cta"
                >
                  <span>{user ? 'ยื่นผลงาน' : 'สมัครประกวด'}</span>
                  <EditorialArrowUpRight className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileNavOpen(!mobileNavOpen)}
                className="mobile-nav-toggle-btn"
                aria-label="เมนูหลัก"
                aria-expanded={mobileNavOpen}
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileNavOpen && (
            <div className="mobile-nav-drawer" role="dialog" aria-modal="true" tabIndex={-1} aria-label="เมนูการนำทางบนมือถือ">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', paddingBottom: '10px', borderBottom: '1px solid var(--border-hairline)' }}>
                <strong style={{ fontSize: '0.94rem', color: 'var(--ink-primary)' }}>เมนูนำทางเว็บไซต์</strong>
              </div>
              <div className="mobile-nav-links">
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className={`mobile-nav-item ${currentView === 'home' ? 'active' : ''}`}
                  aria-current={currentView === 'home' ? 'page' : undefined}
                >
                  หน้าแรก
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('guidelines')}
                  className={`mobile-nav-item ${currentView === 'guidelines' ? 'active' : ''}`}
                  aria-current={currentView === 'guidelines' ? 'page' : undefined}
                >
                  กติกาและรางวัล
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('schedule')}
                  className={`mobile-nav-item ${currentView === 'schedule' ? 'active' : ''}`}
                  aria-current={currentView === 'schedule' ? 'page' : undefined}
                >
                  กำหนดการ
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('announcements')}
                  className={`mobile-nav-item ${currentView === 'announcements' ? 'active' : ''}`}
                  aria-current={currentView === 'announcements' ? 'page' : undefined}
                >
                  ประกาศผล
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('halloffame')}
                  className={`mobile-nav-item ${currentView === 'halloffame' ? 'active' : ''}`}
                  aria-current={currentView === 'halloffame' ? 'page' : undefined}
                >
                  คลังผลงาน
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className={`mobile-nav-item ${currentView === 'contact' ? 'active' : ''}`}
                  aria-current={currentView === 'contact' ? 'page' : undefined}
                >
                  ติดต่อ &amp; ดาวน์โหลดเอกสาร
                </button>
              </div>

              <div className="mobile-nav-actions">
                {(user?.role === 'ADMIN' || user?.role === 'JUDGE') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      setShowJudgingModal(true);
                      fetchJudgingWorkspace(selectedJudgeYear, authToken, user?.role);
                    }}
                    className="btn-solid-primary"
                    style={{ width: '100%' }}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{user?.role === 'ADMIN' ? 'แอดมิน & กรรมการ' : 'ประเมินผลงาน (Judge)'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShowStatusModal(true);
                  }}
                  className="btn-outline-editorial"
                  style={{ width: '100%' }}
                >
                  <Search className="w-4 h-4" />
                  <span>ตรวจสอบสถานะผลงาน</span>
                </button>
                {!user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      setPortalTab('login');
                      setShowPortalModal(true);
                    }}
                    className="btn-ghost-auth"
                    style={{ width: '100%' }}
                  >
                    <LogIn className="w-4 h-4" />
                    <span>เข้าสู่ระบบ</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setMobileNavOpen(false);
                    }}
                    className="btn-ghost-auth"
                    style={{ width: '100%' }}
                  >
                    <LogIn className="w-4 h-4 rotate-180" />
                    <span>ออกจากระบบ ({user.fullName || 'ผู้เข้าแข่งขัน'})</span>
                  </button>
                )}
                {user?.role !== 'ADMIN' && user?.role !== 'JUDGE' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      setShowPortalModal(true);
                      if (user) setPortalTab('submission');
                      else setPortalTab('register');
                    }}
                    className="btn-solid-primary"
                    style={{ width: '100%' }}
                  >
                    <span>{user ? 'ยื่นผลงาน' : 'สมัครประกวด'}</span>
                    <EditorialArrowUpRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {shareToast && (
        <div role="status" aria-live="polite" className="share-toast-banner">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{shareToast}</span>
        </div>
      )}

      {/* ============================================================
          VIEW 1: หน้าแรก (EDITORIAL PRESTIGE — 5 CURATED SECTIONS)
          ============================================================ */}
      {currentView === 'home' && (
        <main>
          {/* SECTION 1: Dark Ceremonial Hero Stage */}
          <section className="hero-stage">
            <div className="hero-stage-backdrop" aria-hidden="true">
              <img
                src={getAssetUrl('/hero-stage-keyvisual.jpg')}
                alt=""
                width={1920}
                height={1080}
                className="hero-stage-bg-img"
                fetchPriority="high"
                decoding="async"
              />
              <div className="hero-stage-scrim" />
            </div>
            <div className="pro-container hero-stage-content">
              <div className="hero-split-grid">
                <div>
                  <div className="hero-trophy-pill">
                    <HonorCrestMark className="w-4 h-4" />
                    <span className="hero-seal-divider" aria-hidden="true" />
                    <span>
                      {royalTrophyPublished
                        ? `ชิง${ROYAL_TROPHY_FULL_LABEL} และถ้วยรางวัล มจพ.`
                        : `ชิง${HONORARY_TROPHY_LABEL} และถ้วยรางวัล มจพ.`}
                    </span>
                  </div>

                  <h1 className="hero-editorial-h1">
                    <span className="sr-only">KMUTNB INNOVATION AWARDS 2027</span>
                    <img
                      src={getAssetUrl('/hero-wordmark-2027.png')}
                      alt=""
                      aria-hidden="true"
                      width={880}
                      height={205}
                      className="hero-wordmark-img"
                      decoding="async"
                      fetchPriority="high"
                    />
                  </h1>
                  <div className="hero-wordmark-rule" aria-hidden="true" />
                  <p className="hero-editorial-lead">
                    เวทีประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570
                  </p>
                  <p className="hero-editorial-eligibility">
                    เปิดรับประชาชนทั่วไป นิสิตนักศึกษา และนักเรียนมัธยมศึกษา/อาชีวศึกษา ที่มีชิ้นงานต้นแบบ (Prototype) เข้าชิงรางวัลระดับประเทศ
                  </p>

                  <div className="hero-metrics-strip">
                    <div className="hero-metric-cell">
                      <span className="hero-metric-value">{totalPrizePool.toLocaleString('en-US')} บาท</span>
                      <span className="hero-metric-label">เงินรางวัลรวม ({totalAwardCount} รางวัล)</span>
                    </div>
                    <div className="hero-metric-cell">
                      <span className="hero-metric-value">{dynamicLevels.length} ประเภท</span>
                      <span className="hero-metric-label">บุคคลทั่วไป • อุดมศึกษา • มัธยม/อาชีวะ</span>
                    </div>
                    <div className="hero-metric-cell">
                      <span className="hero-metric-value">{activeDomains.length} หมวดนวัตกรรม</span>
                      <span className="hero-metric-label">เกษตร • แพทย์ • AI • พลังงาน • คุณภาพชีวิต</span>
                    </div>
                  </div>

                  <HeroCountdown
                    deadlineIso={submissionDeadlineIso}
                    expiredLabel="ปิดรับสมัครประจำปี 2570 แล้ว"
                    onExpiredChange={setIsRegistrationExpired}
                  />

                  <div className="hero-cta-row">
                    {(user?.role === 'ADMIN' || user?.role === 'JUDGE') ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowJudgingModal(true);
                          fetchJudgingWorkspace(selectedJudgeYear, authToken, user?.role);
                        }}
                        className="btn-solid-primary"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{user?.role === 'ADMIN' ? 'เปิดพื้นที่แอดมิน & กรรมการ' : 'เข้าสู่หน้าประเมินผลงาน'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPortalModal(true);
                          if (user) setPortalTab('submission');
                          else setPortalTab('register');
                        }}
                        className="btn-solid-primary"
                        disabled={isRegistrationExpired}
                      >
                        <span>{isRegistrationExpired ? 'ปิดรับสมัครแล้ว' : (user ? 'เข้าสู่หน้ายื่นผลงาน' : 'สมัครส่งผลงานฟรี')}</span>
                        <EditorialArrowUpRight className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => navigateTo('contact')}
                      className="btn-outline-on-dark"
                    >
                      <Download className="w-4 h-4" />
                      <span>ดาวน์โหลดคู่มือและแบบฟอร์ม</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShareAwards({})}
                      className="btn-outline-on-dark"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>แชร์ให้ทีม / อาจารย์</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Live Stage Cinema Loop + Quick Links */}
                <div className="hero-stage-side">
                  <div className="hero-cinema-stage">
                    <div className="hero-cinema-viewport">
                      <video
                        ref={heroVideoRef}
                        src={getAssetUrl('/hero-promo-2570-preview.mp4')}
                        poster={getAssetUrl('/promo-2570-poster.jpg')}
                        muted={heroAudioMuted}
                        loop
                        playsInline
                        preload="metadata"
                        className="hero-cinema-video"
                      />
                      <div className="hero-cinema-stage-scrim" aria-hidden="true" />

                      <div className="hero-cinema-stage-top">
                        <span className="hero-cinema-live-tag">
                          <span className="live-status-dot" aria-hidden="true" />
                          <span>วิดีโอประชาสัมพันธ์ ปี 2570</span>
                        </span>
                        <div className="hero-cinema-controls">
                          <button
                            type="button"
                            className={`hero-cinema-audio-btn ${heroAudioMuted ? 'is-muted' : ''}`}
                            aria-label={heroAudioMuted ? 'เปิดเสียงวิดีโอประชาสัมพันธ์' : 'ปิดเสียงวิดีโอประชาสัมพันธ์'}
                            aria-pressed={!heroAudioMuted}
                            title={heroAwaitingGestureUnmute ? 'เบราว์เซอร์บล็อกเสียงอัตโนมัติ — แตะที่ใดก็ได้หรือกดปุ่มนี้เพื่อเปิดเสียง' : undefined}
                            onClick={handleToggleHeroAudio}
                          >
                            {heroAudioMuted ? (
                              <>
                                <VolumeX className="w-4 h-4" />
                                <span>เปิดเสียง</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-4 h-4" />
                                <span>ปิดเสียง</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="hero-cinema-pause-btn"
                            aria-label={heroPreviewPaused ? 'เล่นวิดีโอต่อ' : 'หยุดวิดีโอชั่วคราว'}
                            aria-pressed={heroPreviewPaused}
                            onClick={() => setHeroPreviewPaused(prev => !prev)}
                          >
                            {heroPreviewPaused ? (
                              <Play className="w-4 h-4" style={{ fill: 'currentColor', marginLeft: '1px' }} />
                            ) : (
                              <Pause className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="hero-cinema-stage-bar">
                      <div className="hero-cinema-stage-copy">
                        <strong>เตรียมตัวให้พร้อม • เวทีปี 2570 กำลังกลับมา</strong>
                        <span>เงินรางวัลรวม 255,000 บาท • เปิดรับถึง 28 ก.พ. 2570</span>
                      </div>
                      <button
                        type="button"
                        className="hero-cinema-watch-btn"
                        onClick={() => openWinnerModal(getPublicPromo2570Item(royalTrophyPublished))}
                      >
                        <Maximize2 className="w-4 h-4" />
                        <span>ชมเต็มจอ 00:42</span>
                      </button>
                    </div>
                  </div>

                  <div className="hero-stage-footlinks">
                    <button
                      type="button"
                      className="hero-stage-footlink"
                      onClick={() => document.getElementById('home-domains')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}
                    >
                      <Layers className="w-4 h-4" />
                      <span>ดู {activeDomains.length} หมวดนวัตกรรม</span>
                    </button>
                    <button
                      type="button"
                      className="hero-stage-footlink"
                      onClick={() => document.getElementById('home-tiers')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}
                    >
                      <TrophyChaliceMark className="w-4 h-4" />
                      <span>ประเภทและเงินรางวัล</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Latest Official Announcement Bar */}
              <div className="hero-announcement-strip">
                <button
                  type="button"
                  onClick={() => navigateTo('announcements')}
                  className="hero-announcement-pill"
                >
                  <div className="announcement-pill-left">
                    <span className="announcement-pill-badge">
                      <span className="announcement-diamond" aria-hidden="true" />
                      <span>ประกาศล่าสุด</span>
                    </span>
                    <span className="announcement-pill-text">
                      เปิดรับสมัครข้อเสนอโครงการ KMUTNB Innovation Awards 2027 (ประจำปี 2570) จนถึง 28 ก.พ. 2570
                    </span>
                  </div>
                  <span className="announcement-pill-action">
                    <span>ดูประกาศทั้งหมด</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* SECTION 2: 3-Tier Architectural Hairline Ledger */}
          <section id="home-tiers" className="section-wrapper">
            <div className="pro-container">
              <div className="section-header-row">
                <div className="section-header" style={{ marginBottom: 0 }}>
                  <h2>เปิดรับ {dynamicLevels.length} ประเภทการแข่งขัน ชิงถ้วยเกียรติยศและเงินรางวัลรวม {totalPrizePool.toLocaleString('en-US')} บาท</h2>
                  <p>
                    ทุกประเภทต้องมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำที่สามารถสาธิตการทำงานหรือแสดงผลการทดสอบจริงได้
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('guidelines', 'prizes')}
                  className="btn-outline-editorial"
                >
                  <span>ดูกติกาและรางวัลฉบับเต็ม</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className={`ledger-grid${dynamicLevels.length === 2 ? ' levels-count-2' : ''}`}>
                {dynamicLevels.map((lvl, idx) => {
                  const lvlCode = lvl.code || lvl.id;
                  const isHonor = Boolean(lvl.isRoyalTrophy);
                  const trophyShort = lvl.trophyShortTh || (isHonor ? activeTopTrophyShort : 'ถ้วยรางวัล มจพ.');
                  const lvlTotalPrize = Number(lvl.totalPrizeAmount) || 0;
                  const breakdown = Array.isArray(lvl.prizeBreakdown) ? lvl.prizeBreakdown : [];
                  const awardCount = breakdown.length > 0
                    ? breakdown.reduce((s, item) => s + (Number(item?.count) > 0 ? Number(item.count) : 1), 0)
                    : (lvlTotalPrize === 105000 || lvlTotalPrize === 75000 ? 6 : 1);

                  return (
                    <article
                      key={lvlCode}
                      className={`ledger-column${isHonor ? ' is-honor-tier' : ''}`}
                    >
                      <span className="ledger-tier-badge">
                        {isHonor ? <HonorCrestMark className="w-3.5 h-3.5" /> : <AcademyMark className="w-3.5 h-3.5" />}
                        <span>
                          {lvlCode === 'below_higher'
                            ? 'นักเรียนมัธยม/อาชีวะสมัครได้'
                            : `ประเภทที่ ${idx + 1} • ชิง${trophyShort}`}
                        </span>
                      </span>

                      <h3>{lvl.nameTh}</h3>

                      <div className="ledger-prize-row">
                        <span className="ledger-prize-amount">{lvlTotalPrize.toLocaleString('en-US')} บาท</span>
                        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          รวม {awardCount} รางวัล
                        </span>
                      </div>

                      <p className="ledger-eligible-copy">{lvl.eligible}</p>

                      <ul className="ledger-meta-list">
                        <li>
                          <TrophyChaliceMark className="w-4 h-4 shrink-0" style={{ color: 'var(--kmutnb-vermilion)' }} />
                          <span>รางวัลชนะเลิศ: ชิง{trophyShort} พร้อมเกียรติบัตร</span>
                        </li>
                        {lvl.requiresPrototype !== false && (
                          <li>
                            <PrototypeCubeMark className="w-4 h-4 shrink-0" style={{ color: 'var(--kmutnb-vermilion)' }} />
                            <span>ต้องมีชิ้นงานต้นแบบ (Prototype) เป็นขั้นต่ำ</span>
                          </li>
                        )}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 3: 5 Innovation Domains (Clean Full-Bleed Spread, Zero Nested Cards) */}
          <section id="home-domains" className="section-wrapper section-wrapper-surface">
            <div className="pro-container">
              <div className="section-header-row">
                <div className="section-header" style={{ marginBottom: 0 }}>
                  <h2>{activeDomains.length} หมวดนวัตกรรมเป้าหมาย</h2>
                  <p>
                    เลือกหมวดหมู่ที่สอดคล้องกับขอบเขตสิ่งประดิษฐ์หรืองานวิจัยของคุณ คลิกเพื่อดูขอบเขต ตัวอย่างผลงาน และเกณฑ์เฉพาะหมวด
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('guidelines', 'domains')}
                  className="btn-outline-editorial"
                >
                  <span>ดูขอบเขตทุกหมวด</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="domains-grid">
                {activeDomains.map((domain, idx) => {
                  const dim = getImageDimensions(domain.bgImage, { width: 1376, height: 768 });
                  return (
                    <article key={domain.id} className="domain-card">
                      <span className="domain-card-index">{String(idx + 1).padStart(2, '0')}</span>
                      <img
                        src={getAssetUrl(domain.bgImage)}
                        alt=""
                        width={dim.width}
                        height={dim.height}
                        className="domain-card-bg"
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="domain-card-overlay" aria-hidden="true" />
                      <div className="domain-card-content">
                        <h3>{domain.nameTh}</h3>
                        <div className="domain-card-domain-label">{domain.titleEn}</div>
                        <p>{domain.summaryTh || domain.desc}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setDomainModalFromSubmission(false);
                            setDetailDomainModal(domain);
                          }}
                          className="domain-card-btn"
                        >
                          <span>ดูขอบเขตและตัวอย่างผลงาน</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 4: Dark Ceremonial Cinema Band (2569 Event Highlight + All 6 Real 2569 Winners) */}
          <section className="section-wrapper section-wrapper-stage">
            <div className="stage-top-backdrop" aria-hidden="true">
              <img
                src={getAssetUrl('/hero-stage-keyvisual.jpg')}
                alt=""
                width={1920}
                height={1080}
                className="stage-top-backdrop-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="pro-container stage-foreground">
              {renderEventHighlightShowcase({ isHallOfFame: false })}

              <div className="section-header-row" style={{ marginTop: '48px' }}>
                <div className="section-header" style={{ marginBottom: 0 }}>
                  <h2>ผลงานผู้ได้รับรางวัลประจำปี 2569 (6 ผลงานต้นแบบ)</h2>
                  <p>
                    รับชมคลิปวิดีโอนำเสนอผลงานจริงของทีมที่คว้ารางวัลจากเวที KMUTNB Innovation Awards 2026
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('halloffame')}
                  className="btn-outline-on-dark"
                >
                  <Film className="w-4 h-4" />
                  <span>เข้าสู่คลังผลงานทั้งหมด</span>
                </button>
              </div>

              <div className="winner-grid">
                {(winners.length > 0 ? winners : FALLBACK_WINNERS).slice(0, 6).map((w, idx) =>
                  renderWinnerVideoCard(w, { isFeatured: idx === 0 })
                )}
              </div>
            </div>
          </section>

          {/* SECTION 5: 4-Step Prep & Direct Downloads */}
          <section className="section-wrapper">
            <div className="pro-container">
              <div id="checklist" className="prep-checklist-banner">
                <div className="prep-checklist-header">
                  <div>
                    <h2>
                      <span>เตรียม 4 สิ่งนี้ให้พร้อมก่อนเริ่มกรอกใบสมัคร</span>
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPortalModal(true);
                      if (user) setPortalTab('submission');
                      else setPortalTab('register');
                    }}
                    className="btn-solid-primary"
                  >
                    <span>{user ? 'เข้าสู่หน้ายื่นผลงาน' : 'เริ่มกรอกใบสมัครออนไลน์'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="prep-checklist-grid">
                  <div className="prep-step-card">
                    <div className="prep-step-num">01</div>
                    <h3>ข้อมูลผู้สมัครและสมาชิกทีม</h3>
                    <p>ชื่อ-นามสกุล สังกัดสถาบันหรือหน่วยงาน อีเมล เบอร์ติดต่อ และชื่ออาจารย์ที่ปรึกษาสำหรับระดับมัธยมหรืออาชีวศึกษา</p>
                  </div>

                  <div className="prep-step-card">
                    <div className="prep-step-num">02</div>
                    <h3>แบบฟอร์มข้อเสนอโครงการ (PDF)</h3>
                    <p>กรอกตามแบบฟอร์มมาตรฐานความยาวไม่เกิน 20 หน้า A4 และแปลงเป็น PDF</p>
                    <div className="prep-download-links">
                      <a
                        href={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                        download="Proposal_Template_2570.docx"
                        className="prep-download-link"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>แบบฟอร์มเสนอผลงาน (.docx)</span>
                      </a>
                      <a
                        href={getAssetUrl('/docs/Proposal_Template_2570.pdf')}
                        download="Proposal_Template_2570.pdf"
                        className="prep-download-link"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>ตัวอย่างแบบฟอร์มข้อเสนอโครงการ (.pdf)</span>
                      </a>
                      <a
                        href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf')}
                        download="KMUTNB_Innovation_Awards_2027_Guidelines.pdf"
                        className="prep-download-link"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>คู่มือและกติกาการประกวด 2570 (.pdf)</span>
                      </a>
                      <a
                        href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                        download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
                        className="prep-download-link"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
                      </a>
                    </div>
                  </div>

                  <div className="prep-step-card">
                    <div className="prep-step-num">03</div>
                    <h3>คลิปวิดีโอแนะนำผลงาน (2–3 นาที)</h3>
                    <p>อัปโหลดไฟล์ MP4 เข้าระบบโดยตรง หรือวางลิงก์ YouTube / Google Drive ที่เปิดสิทธิ์สาธารณะ</p>
                  </div>

                  <div className="prep-step-card">
                    <div className="prep-step-num">04</div>
                    <h3>ภาพถ่ายชิ้นงานต้นแบบ (Prototype)</h3>
                    <p>ต้องมีชิ้นงานต้นแบบที่สาธิตการทำงานหรือแสดงผลทดสอบจริง ไม่รับเฉพาะแนวคิด (Idea)</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CLOSING CEREMONIAL CTA BAND */}
          <section className="home-closing-stage">
            <div className="home-closing-backdrop" aria-hidden="true">
              <img
                src={getAssetUrl('/technopark-bg.jpg')}
                alt=""
                width={1024}
                height={1024}
                className="home-closing-bg-img"
                loading="lazy"
                decoding="async"
              />
              <div className="home-closing-scrim" />
            </div>
            <div className="pro-container home-closing-inner">
              <div>
                <h2>พร้อมนำชิ้นงานต้นแบบของคุณขึ้นเวทีระดับชาติแล้วหรือยัง?</h2>
                <p>
                  เปิดรับข้อเสนอโครงการถึง 28 ก.พ. 2570 • สมัครฟรีไม่มีค่าใช้จ่าย • ชิงเงินรางวัลรวม {totalPrizePool.toLocaleString('en-US')} บาท
                </p>
              </div>
              <div className="home-closing-actions">
                <button
                  type="button"
                  onClick={() => {
                    setShowPortalModal(true);
                    if (user) setPortalTab('submission');
                    else setPortalTab('register');
                  }}
                  className="btn-solid-primary"
                  disabled={isRegistrationExpired}
                >
                  <span>{isRegistrationExpired ? 'ปิดรับสมัครแล้ว' : (user ? 'เข้าสู่หน้ายื่นผลงาน' : 'สมัครส่งผลงานฟรี')}</span>
                  <EditorialArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="btn-outline-on-dark"
                >
                  <Download className="w-4 h-4" />
                  <span>ดาวน์โหลดคู่มือและแบบฟอร์ม</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ============================================================
          VIEW 2: รายละเอียดการแข่งขัน (COMPETITION GUIDELINES)
          ============================================================ */}
      {currentView === 'guidelines' && (
        <main>
          <section className="section-wrapper" style={{ paddingBottom: '28px' }}>
            <div className="pro-container">
              <div className="section-header" style={{ marginBottom: 0 }}>
                <h1>รายละเอียดและกติกาการแข่งขัน</h1>
                <p>
                  รวบรวมข้อกำหนด คุณสมบัติผู้สมัคร 5 หมวดนวัตกรรม รางวัลการประกวด มาตรฐานผลงาน และเกณฑ์การตัดสิน 100 คะแนนฉบับสมบูรณ์
                </p>
              </div>
            </div>
          </section>

          {/* Sticky Sub-Navigation Tabs */}
          <div className="subnav-sticky-wrapper">
            <div className="pro-container">
              <div className="subnav-tabs-container">
                <a
                  href="#eligibility"
                  onClick={(e) => { e.preventDefault(); scrollToGuidelineSection('eligibility'); }}
                  className={`subnav-tab-btn ${activeGuidelineSection === 'eligibility' ? 'active' : ''}`}
                  aria-current={activeGuidelineSection === 'eligibility' ? 'location' : undefined}
                >
                  <span>1. คุณสมบัติและเงื่อนไข</span>
                </a>
                <a
                  href="#domains"
                  onClick={(e) => { e.preventDefault(); scrollToGuidelineSection('domains'); }}
                  className={`subnav-tab-btn ${activeGuidelineSection === 'domains' ? 'active' : ''}`}
                  aria-current={activeGuidelineSection === 'domains' ? 'location' : undefined}
                >
                  <span>2. หมวดของผลงาน ({activeDomains.length} สาขา)</span>
                </a>
                <a
                  href="#prizes"
                  onClick={(e) => { e.preventDefault(); scrollToGuidelineSection('prizes'); }}
                  className={`subnav-tab-btn ${activeGuidelineSection === 'prizes' ? 'active' : ''}`}
                  aria-current={activeGuidelineSection === 'prizes' ? 'location' : undefined}
                >
                  <span>3. รางวัลการประกวด</span>
                </a>
                <a
                  href="#standards"
                  onClick={(e) => { e.preventDefault(); scrollToGuidelineSection('standards'); }}
                  className={`subnav-tab-btn ${activeGuidelineSection === 'standards' ? 'active' : ''}`}
                  aria-current={activeGuidelineSection === 'standards' ? 'location' : undefined}
                >
                  <span>4. มาตรฐานผลงาน</span>
                </a>
                <a
                  href="#criteria"
                  onClick={(e) => { e.preventDefault(); scrollToGuidelineSection('criteria'); }}
                  className={`subnav-tab-btn ${activeGuidelineSection === 'criteria' ? 'active' : ''}`}
                  aria-current={activeGuidelineSection === 'criteria' ? 'location' : undefined}
                >
                  <span>5. หลักเกณฑ์การพิจารณา</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pro-container" style={{ display: 'flex', flexDirection: 'column', gap: '56px', paddingTop: '36px', paddingBottom: '72px' }}>
            {/* SUB-SECTION 1: คุณสมบัติและเงื่อนไข */}
            <section id="eligibility">
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <h2>1. คุณสมบัติและเงื่อนไขผู้เข้าร่วมประกวด</h2>
                <p>สรุปประเภทการแข่งขัน {dynamicLevels.length} ระดับที่เปิดรับ คุณสมบัติผู้สมัคร และข้อกำหนดกลางสำหรับทุกทีม</p>
              </div>

              <div className="general-rules-box" style={{ marginBottom: '20px', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', minWidth: '640px' }}>
                  <caption className="sr-only">ตารางสรุปประเภทการแข่งขัน คุณสมบัติ และรางวัลประจำปี {activeCompetitionYear}</caption>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-strong)', textAlign: 'left', color: 'var(--ink-primary)' }}>
                      <th scope="col" style={{ padding: '10px 12px' }}>ประเภทการแข่งขัน</th>
                      <th scope="col" style={{ padding: '10px 12px' }}>คุณสมบัติผู้สมัคร</th>
                      <th scope="col" style={{ padding: '10px 12px' }}>เกณฑ์ชิ้นงานต้นแบบ</th>
                      <th scope="col" style={{ padding: '10px 12px', textAlign: 'right' }}>รางวัลรวม / ชนะเลิศ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dynamicLevels.map((lvl, idx) => {
                      const lvlCode = lvl.code || lvl.id;
                      const meta = resolveTierDisplayMeta(lvl, royalTrophyPublished, activeTopTrophyShort);
                      return (
                        <tr key={lvlCode} style={{ borderBottom: '1px solid var(--border-hairline)', verticalAlign: 'top' }}>
                          <td style={{ padding: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: meta.isRoyal ? 'var(--honor-gold)' : 'var(--ink-primary)' }}>
                              {meta.isRoyal ? <HonorCrestMark className="w-4 h-4 shrink-0" /> : <AcademyMark className="w-4 h-4 shrink-0" />}
                              <span>{idx + 1}. {lvl.nameTh}</span>
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                              ชิง{meta.trophyTitle}
                            </div>
                          </td>
                          <td style={{ padding: '12px', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                            {lvl.eligible}
                          </td>
                          <td style={{ padding: '12px', color: 'var(--ink-secondary)' }}>
                            {lvl.requiresPrototype !== false
                              ? 'ต้องมีชิ้นงานต้นแบบ (Prototype) เป็นขั้นต่ำ'
                              : 'เปิดรับตามเกณฑ์เฉพาะประเภท'}
                          </td>
                          <td style={{ padding: '12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            <strong style={{ color: 'var(--kmutnb-vermilion)', display: 'block' }}>
                              {meta.totalPrize.toLocaleString('en-US')} บาท ({meta.awardCount} รางวัล)
                            </strong>
                            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                              ชนะเลิศ {meta.championPrize.toLocaleString('en-US')} บาท
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* General Rules Box */}
              <div className="general-rules-box">
                <h3 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <ShieldCheck className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>กติกาและข้อกำหนดกลางสำหรับการสมัคร</span>
                </h3>
                {sharedCriteria.eligibilitySummaryTh && (
                  <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', margin: '0 0 16px 0', lineHeight: 1.7 }}>
                    {sharedCriteria.eligibilitySummaryTh}
                  </p>
                )}
                <ul className="general-rules-grid">
                  {sharedCriteria.admissionRules.map((rule, idx) => (
                    <li key={rule.key || idx} className="general-rule-item">
                      <div className="general-rule-index">{String(idx + 1).padStart(2, '0')}</div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                          <h4>{rule.titleTh}</h4>
                          {rule.badgeTh && rule.badgeTh !== rule.titleTh && (
                            <span className="shared-rule-badge">{rule.badgeTh}</span>
                          )}
                        </div>
                        <p>{rule.detailTh}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* SUB-SECTION 2: หมวดของผลงาน (INNOVATION DOMAINS) */}
            <section id="domains">
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <h2>2. หมวดของผลงานนวัตกรรมเป้าหมาย ({activeDomains.length} หมวด)</h2>
                <p>
                  ผู้สมัครทั้ง {dynamicLevels.length} ประเภทการแข่งขัน สามารถเลือกส่งผลงานได้ทุกหมวด กดปุ่มเพื่อดูขอบเขต ตัวอย่างผลงาน และเกณฑ์เฉพาะหมวด
                </p>
              </div>

              <div className="general-rules-box" style={{ padding: '8px 20px' }}>
                {activeDomains.map((domain, idx) => (
                  <div
                    key={domain.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '16px',
                      flexWrap: 'wrap',
                      padding: '16px 0',
                      borderTop: idx > 0 ? '1px solid var(--border-hairline)' : 'none',
                    }}
                  >
                    <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '2px',
                            background: domain.color || 'var(--kmutnb-vermilion)',
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)', fontVariantNumeric: 'tabular-nums' }}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 style={{ fontSize: '1.05rem', margin: 0, color: 'var(--ink-primary)' }}>{domain.nameTh}</h3>
                        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>({domain.titleEn})</span>
                      </div>
                      <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', margin: 0, lineHeight: 1.6, maxWidth: '72ch' }}>
                        {domain.summaryTh || domain.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDomainModalFromSubmission(false);
                        setDetailDomainModal(domain);
                      }}
                      className="btn-outline-editorial"
                      style={{ minHeight: '44px', flexShrink: 0 }}
                    >
                      <span>ดูขอบเขตและตัวอย่างผลงาน</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* SUB-SECTION 3: รางวัลการประกวด (PRIZES & AWARDS) */}
            <section id="prizes">
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <h2>3. รางวัลการประกวดและเกียรติยศ (เงินรางวัลรวม {totalPrizePool.toLocaleString('en-US')} บาท)</h2>
                <p>
                  แบ่งการตัดสินตาม {dynamicLevels.length} ประเภทการแข่งขัน รวมทั้งสิ้น {totalAwardCount} รางวัล โดยประเภทบุคคลทั่วไปชิง{activeTopTrophyShort} และประเภทอุดมศึกษา / ต่ำกว่าอุดมศึกษาชิงถ้วยรางวัล มจพ. พร้อมเงินรางวัลและเกียรติบัตร
                </p>
              </div>

              <div className="prizes-container">
                {dynamicLevels.map((lvl) => {
                  const lvlCode = lvl.code || lvl.id;
                  const TierHeadingIcon = lvlCode === 'general_public' ? Building2 : AcademyMark;
                  const meta = resolveTierDisplayMeta(lvl, royalTrophyPublished, activeTopTrophyShort);
                  const { isRoyal, trophyShort, breakdown, awardCount: tierAwardCount } = meta;

                  return (
                    <div key={lvlCode} className="prizes-tier-card">
                      <h3
                        style={{
                          fontSize: '1.15rem',
                          color: isRoyal ? 'var(--honor-gold)' : 'var(--ink-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <TierHeadingIcon
                          className="w-5 h-5"
                          style={{ color: isRoyal ? 'var(--honor-gold)' : 'var(--kmutnb-vermilion)' }}
                        />
                        <span>
                          รางวัลประเภท{lvl.nameTh} (รวม {tierAwardCount} รางวัล •{' '}
                          {Number(lvl.totalPrizeAmount || 0).toLocaleString('en-US')} บาท)
                        </span>
                      </h3>

                      <div className="prizes-tier-grid">
                        {breakdown.map((prize, pIdx) => {
                          const isChampion = prize.tier === 'GRAND_WINNER' || pIdx === 0;
                          const isHonorable = prize.tier === 'HONORABLE_MENTION' || Number(prize.count) > 1;
                          const count = Number(prize.count) > 0 ? Number(prize.count) : 1;
                          const amountEach = Number(prize.amountEach) || 0;
                          const totalAmt = Number(prize.totalAmount) || amountEach * count;
                          const honorText =
                            prize.honorTextTh ||
                            (isChampion ? `${trophyShort} + เกียรติบัตร` : 'เกียรติบัตร');
                          const rawLabel = String(prize.labelTh || 'รางวัล');
                          const displayHeading = rawLabel.startsWith('รางวัล') || rawLabel.startsWith('รอง')
                            ? `${rawLabel.startsWith('ชนะเลิศ') ? `รางวัล${rawLabel}` : rawLabel} (${count} รางวัล)`
                            : `รางวัล${rawLabel} (${count} รางวัล)`;

                          return (
                            <div
                              key={prize.tier || pIdx}
                              className={`prize-card ${
                                isChampion ? (isRoyal ? 'gold-champion' : 'tier-champion') : ''
                              }`}
                            >
                              <h4 style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                <span aria-hidden="true" style={{ display: 'inline-flex', color: isChampion ? (isRoyal ? 'var(--honor-gold)' : 'var(--kmutnb-vermilion)') : 'var(--ink-muted)' }}>
                                  {isChampion ? <HonorCrestMark className="w-4 h-4" /> : <LaurelMedalMark className="w-4 h-4" />}
                                </span>
                                <span>{displayHeading}</span>
                              </h4>
                              <div className="prize-cash-amount">
                                {amountEach.toLocaleString('en-US')} บาท
                              </div>
                              <span>
                                {isHonorable
                                  ? `รางวัลละ ${amountEach.toLocaleString('en-US')} บาท (รวม ${totalAmt.toLocaleString('en-US')} บาท) • ${honorText}`
                                  : honorText}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SUB-SECTION 4: เอกสารและผลงานที่ต้องเตรียมส่ง */}
            <section id="standards">
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <h2>4. เอกสารและผลงานที่ต้องเตรียมส่ง</h2>
                <p>องค์ประกอบหลัก 3 ส่วนที่ผู้สมัครต้องจัดเตรียมตามแบบฟอร์มทางการ</p>
              </div>

              <div className="standards-grid">
                <div className="standard-card">
                  <h3 style={{ fontSize: '1.05rem' }}>เอกสารข้อเสนอโครงการ (PDF)</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                    เขียนตามแบบฟอร์มที่โครงการกำหนด ความยาวรวมไม่เกิน 20 หน้ากระดาษ A4 แล้วบันทึกเป็นไฟล์ PDF
                  </p>
                  <ul className="standard-req-list">
                    <li><span aria-hidden="true">•</span><span>สรุปย่อผลงานและที่มาของปัญหา</span></li>
                    <li><span aria-hidden="true">•</span><span>หลักการทำงานและเทคโนโลยีที่ใช้</span></li>
                    <li><span aria-hidden="true">•</span><span>ผลการทดสอบและประโยชน์เชิงเศรษฐกิจหรือสังคม</span></li>
                  </ul>
                </div>

                <div className="standard-card">
                  <h3 style={{ fontSize: '1.05rem' }}>คลิปวิดีโอแนะนำผลงาน (2–3 นาที)</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                    แนะนำความละเอียด 1080p อัปโหลดไฟล์ MP4 เข้าระบบโดยตรง หรือวางลิงก์ YouTube / Google Drive
                  </p>
                  <ul className="standard-req-list">
                    <li><span aria-hidden="true">•</span><span>แนะนำสมาชิกทีมและแรงบันดาลใจ</span></li>
                    <li><span aria-hidden="true">•</span><span>สาธิตการทำงานจริงของชิ้นงานต้นแบบ</span></li>
                    <li><span aria-hidden="true">•</span><span>เสียงบรรยายชัดเจน พร้อมภาพประกอบการใช้งาน</span></li>
                  </ul>
                </div>

                <div className="standard-card">
                  <h3 style={{ fontSize: '1.05rem' }}>ชิ้นงานต้นแบบและภาพถ่าย</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                    ผลงานทุกประเภทต้องอยู่ในระดับชิ้นงานต้นแบบเป็นอย่างน้อย ไม่รับเฉพาะแนวคิด
                  </p>
                  <ul className="standard-req-list">
                    <li><span aria-hidden="true">•</span><span>สายฮาร์ดแวร์และวิศวกรรม: ชิ้นงานหรืออุปกรณ์ที่ทำงานได้จริง</span></li>
                    <li><span aria-hidden="true">•</span><span>สายซอฟต์แวร์และ AI: ระบบต้นแบบที่ทดลองใช้งานได้จริง</span></li>
                    <li><span aria-hidden="true">•</span><span>สายเกษตร สุขภาพ และวัสดุ: ตัวอย่างผลิตภัณฑ์พร้อมผลการทดสอบ</span></li>
                  </ul>
                </div>
              </div>

              <div className="general-rules-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', marginBottom: '2px' }}>ดาวน์โหลดแบบฟอร์มส่งผลงาน คู่มือ และเกณฑ์ภาพรวม</h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>เลือกดาวน์โหลดแบบฟอร์ม (.docx/.pdf) คู่มือการประกวด และเกณฑ์การตัดสินภาพรวมทั้ง 5 หมวด</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <a
                    href={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                    download="Proposal_Template_2570.docx"
                    className="btn-solid-primary"
                  >
                    <Download className="w-4 h-4" />
                    <span>แบบฟอร์มเสนอผลงาน (.docx)</span>
                  </a>
                  <a
                    href={getAssetUrl('/docs/Proposal_Template_2570.pdf')}
                    download="Proposal_Template_2570.pdf"
                    className="btn-outline-editorial"
                  >
                    <FileText className="w-4 h-4" />
                    <span>ตัวอย่างแบบฟอร์มข้อเสนอโครงการ (.pdf)</span>
                  </a>
                  <a
                    href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf')}
                    download="KMUTNB_Innovation_Awards_2027_Guidelines.pdf"
                    className="btn-outline-editorial"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>คู่มือและกติกาการประกวด 2570 (.pdf)</span>
                  </a>
                  <a
                    href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                    download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
                    className="btn-outline-editorial"
                  >
                    <FileText className="w-4 h-4" />
                    <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
                  </a>
                </div>
              </div>
            </section>

            {/* SUB-SECTION 5: หลักเกณฑ์การพิจารณา (PER-CATEGORY EAS LEAF-WEIGHTING EXPLORER) */}
            <section id="criteria">
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <h2>5. หลักเกณฑ์การพิจารณาตัดสินและสัดส่วนคะแนน</h2>
                <p>
                  {Number(activeCompetitionYear) >= 2570
                    ? 'เกณฑ์พิจารณา 5 ด้านหลักแยกสัดส่วนน้ำหนักตามลักษณะเฉพาะของทั้ง 5 หมวดนวัตกรรม (รวม 100 คะแนนเต็มทุกหมวด)'
                    : 'คณะกรรมการพิจารณาให้คะแนนจาก 5 ด้านหลัก รวม 100 คะแนนเต็ม'}
                </p>
              </div>

              <PublicCriteriaExplorer
                categories={dynamicCategories}
                year={activeCompetitionYear}
                royalTrophyPublished={royalTrophyPublished}
                royalTrophyLabel={royalTrophyPublished ? ROYAL_TROPHY_SHORT_LABEL : HONORARY_TROPHY_LABEL}
                criteriaOverviewPdfUrl={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                proposalTemplateDocxUrl={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                rubricCriteria={rubricCriteria}
              />
            </section>
          </div>
        </main>
      )}

      {/* ============================================================
          VIEW 3: กำหนดการ (TIMELINE & SCHEDULE)
          ============================================================ */}
      {currentView === 'schedule' && (() => {
        const nowMs = Date.now();
        const deadlineMs = Date.parse(submissionDeadlineIso) || Date.parse(DEFAULT_SUBMISSION_DEADLINE_ISO);
        const schedulePhase =
          !isRegistrationExpired && nowMs <= deadlineMs
            ? 1
            : nowMs < Date.parse('2027-04-01T00:00:00+07:00')
            ? 2
            : nowMs < Date.parse('2027-04-20T00:00:00+07:00')
            ? 3
            : nowMs < Date.parse('2027-05-15T00:00:00+07:00')
            ? 4
            : nowMs < Date.parse('2027-06-15T00:00:00+07:00')
            ? 5
            : 6;

        const phaseMetaMap = {
          1: {
            badge: 'ช่วงเวลานี้ • เปิดรับสมัครผลงาน',
            title: 'ช่วงเปิดรับข้อเสนอผลงาน (บัดนี้ – 28 กุมภาพันธ์ 2570)',
            desc: 'ผู้สมัครลงทะเบียน กรอกข้อเสนอโครงการ และอัปโหลดหรือแนบลิงก์คลิปวิดีโอผ่านระบบออนไลน์ได้จนถึงวันที่ 28 กุมภาพันธ์ 2570 เวลา 23:59 น.',
            caption: 'ช่วงรับสมัครออนไลน์ • ปิดรับ 28 ก.พ. 2570 เวลา 23:59 น.',
          },
          2: {
            badge: 'ช่วงเวลานี้ • พิจารณาคัดเลือก รอบที่ 1',
            title: 'ปิดรับสมัครแล้ว — กำลังประเมินผลและประกาศผลรอบคัดเลือก (มีนาคม 2570)',
            desc: 'คณะกรรมการผู้ทรงคุณวุฒิกำลังพิจารณาข้อเสนอโครงการรอบที่ 1 ผู้สมัครสามารถตรวจสอบสถานะด้วยรหัสติดตามผลงานได้ตลอดเวลา',
            caption: 'ปิดรับสมัครแล้ว • อยู่ระหว่างพิจารณารอบคัดเลือกเอกสาร',
          },
          3: {
            badge: 'ช่วงเวลานี้ • จัดส่งโปสเตอร์รอบที่ 2',
            title: 'ผู้ผ่านรอบคัดเลือกจัดส่งไฟล์โปสเตอร์นำเสนอผลงาน (เมษายน 2570)',
            desc: 'ทีมที่ผ่านการคัดเลือกรอบที่ 1 สามารถอัปโหลดหรือแนบลิงก์โปสเตอร์และสไลด์เพิ่มเติมผ่านหน้าตรวจสอบสถานะผลงานได้ทันที',
            caption: 'รอบที่ 2 • ผู้ผ่านคัดเลือกอัปโหลดโปสเตอร์นำเสนอผลงาน',
          },
          4: {
            badge: 'ช่วงเวลานี้ • ประเมินผลงาน รอบที่ 2',
            title: 'คณะกรรมการประเมินผลงานรอบที่ 2 (เมษายน – พฤษภาคม 2570)',
            desc: 'คณะกรรมการผู้ทรงคุณวุฒิประเมินผลงานในรอบที่ 2 เพื่อคัดเลือกผลงานเข้าสู่รอบชิงชนะเลิศ',
            caption: 'รอบที่ 2 • ประเมินผลงานและโปสเตอร์โดยคณะกรรมการ',
          },
          5: {
            badge: 'ช่วงเวลานี้ • เตรียมนำเสนอรอบชิงชนะเลิศ',
            title: 'ประกาศผลผู้ผ่านเข้าสู่รอบชิงชนะเลิศ (พฤษภาคม 2570)',
            desc: 'ประกาศรายชื่อผลงานที่ผ่านเข้าสู่รอบชิงชนะเลิศทางเว็บไซต์อย่างเป็นทางการเพื่อเตรียมจัดแสดงชิ้นงานต้นแบบ',
            caption: 'เตรียมความพร้อมรอบชิงชนะเลิศ ณ อุทยานเทคโนโลยี มจพ.',
          },
          6: {
            badge: 'ช่วงเวลานี้ • รอบชิงชนะเลิศและพิธีมอบรางวัล',
            title: 'จัดงานประกวดรอบชิงชนะเลิศและพิธีมอบรางวัล (25 มิถุนายน 2570)',
            desc: 'นำเสนอผลงานรอบชิงชนะเลิศ จัดแสดงนิทรรศการชิ้นงานต้นแบบ และพิธีมอบรางวัล ณ อาคารอุทยานเทคโนโลยี มจพ.',
            caption: 'วันตัดสินและพิธีมอบรางวัล • 25 มิ.ย. 2570',
          },
        };
        const activePhaseMeta = phaseMetaMap[schedulePhase];

        return (
        <main>
          <section className="section-wrapper">
            <div className="pro-container">
              <div className="section-header">
                <h1>กำหนดการสำคัญ ประจำปี 2570</h1>
                <p>
                  ขั้นตอนการดำเนินโครงการตั้งแต่เปิดรับสมัคร การพิจารณาคัดเลือก จนถึงวันนำเสนอผลงานและพิธีมอบรางวัล
                </p>
              </div>

              {/* Active Phase Banner */}
              <div className="active-phase-banner">
                <div className="active-phase-content">
                  <div>
                    <div className="active-phase-badge">
                      <span>{activePhaseMeta.badge}</span>
                    </div>
                    <h2 style={{ fontSize: '1.25rem', marginTop: '10px', marginBottom: '6px' }}>
                      {activePhaseMeta.title}
                    </h2>
                    <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                      {activePhaseMeta.desc}
                    </p>
                  </div>

                  {!isRegistrationExpired ? (
                    <button
                      type="button"
                      disabled={isRegistrationExpired}
                      onClick={() => {
                        setShowPortalModal(true);
                        if (user) setPortalTab('submission');
                        else setPortalTab('register');
                      }}
                      className="btn-solid-primary"
                    >
                      <span>{user ? 'ยื่นผลงาน' : 'สมัครประกวด'}</span>
                      <EditorialArrowUpRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isRegistrationExpired}
                      className="btn-solid-primary"
                    >
                      <span>ปิดรับสมัครแล้ว</span>
                    </button>
                  )}
                </div>

                <div className="active-phase-media">
                  <img
                    src={getAssetUrl('/schedule-submission-workshop.jpg?v=4')}
                    alt="ทีมผู้เข้าประกวดกำลังลงทะเบียนและอัปโหลดข้อเสนอโครงการพร้อมคลิปวิดีโอสาธิตผลงานผ่านระบบออนไลน์"
                    width={1344}
                    height={756}
                    decoding="async"
                  />
                  <div className="schedule-media-caption">
                    {activePhaseMeta.caption}
                  </div>
                </div>
              </div>

              {/* Step-by-Step 6 Milestones */}
              <div className="stepper-grid">
                <div className={`step-card ${schedulePhase === 1 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">01</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <Send className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">บัดนี้ – 28 ก.พ. 2570</div>
                  <h3>เปิดรับสมัครและส่งผลงานออนไลน์</h3>
                  <p>เปิดรับส่งผลงานผ่านระบบออนไลน์และตรวจสอบความครบถ้วนของเอกสาร</p>
                </div>

                <div className={`step-card ${schedulePhase === 2 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">02</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <UserCheck className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">มีนาคม 2570</div>
                  <h3>ประเมินผลและประกาศผลรอบคัดเลือก</h3>
                  <p>คณะกรรมการพิจารณาประเมินผลงานรอบคัดเลือกและประกาศรายชื่อผู้ผ่านเข้ารอบ</p>
                </div>

                <div className={`step-card ${schedulePhase === 3 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">03</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <Layers className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">เมษายน 2570</div>
                  <h3>ผู้ผ่านเข้ารอบจัดส่งโปสเตอร์</h3>
                  <p>ผู้ผ่านรอบคัดเลือกจัดทำและส่งโปสเตอร์นำเสนอผลงานตามรูปแบบที่โครงการกำหนด</p>
                </div>

                <div className={`step-card ${schedulePhase === 4 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">04</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <CheckSquare className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">เมษายน – พฤษภาคม 2570</div>
                  <h3>ประเมินผลงาน รอบที่ 2</h3>
                  <p>คณะกรรมการผู้ทรงคุณวุฒิประเมินผลงานในรอบที่ 2 เพื่อคัดเลือกผลงานเข้าสู่รอบชิงชนะเลิศ</p>
                </div>

                <div className={`step-card ${schedulePhase === 5 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">05</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <FileText className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">พฤษภาคม 2570</div>
                  <h3>ประกาศผลผู้ผ่านรอบชิงชนะเลิศ</h3>
                  <p>ประกาศรายชื่อผลงานที่ผ่านเข้าสู่รอบชิงชนะเลิศทางเว็บไซต์อย่างเป็นทางการเพื่อเตรียมนำเสนอในวันจัดงาน</p>
                </div>

                <div className={`step-card step-card-finale ${schedulePhase === 6 ? 'active' : ''}`}>
                  <div className="step-card-top">
                    <div className="step-number">06 • วันตัดสินและมอบรางวัล</div>
                    <span className="step-icon-box" aria-hidden="true">
                      <TrophyChaliceMark className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="step-date">25 มิถุนายน 2570</div>
                  <h3>จัดงานประกวดและพิธีมอบรางวัล</h3>
                  <p>นำเสนอผลงานรอบชิงชนะเลิศ จัดแสดงนิทรรศการ และพิธีมอบ{activeTopTrophyShort} พร้อมถ้วยรางวัล มจพ. ณ อุทยานเทคโนโลยี มจพ.</p>
                </div>
              </div>

              {/* Finals & Exhibition Highlight Band */}
              <div className="schedule-finale-band">
                <div className="schedule-finale-media">
                  <img
                    src={getAssetUrl('/schedule-finals-stage.jpg?v=3')}
                    alt="บรรยากาศการจัดแสดงนิทรรศการชิ้นงานต้นแบบและการนำเสนอผลงานรอบชิงชนะเลิศ"
                    width={1344}
                    height={756}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="schedule-finale-body">
                  <h2>วันประกวดรอบชิงชนะเลิศและพิธีมอบรางวัล</h2>
                  <div className="schedule-finale-date">
                    <Calendar className="w-4 h-4" />
                    <span>25 มิถุนายน 2570 • ณ อาคารอุทยานเทคโนโลยี มจพ.</span>
                  </div>
                  <p className="schedule-finale-lead">
                    ทีมผู้ผ่านเข้าสู่รอบชิงชนะเลิศจะร่วมจัดแสดงชิ้นงานต้นแบบจริง นำเสนอผลงานต่อคณะกรรมการผู้ทรงคุณวุฒิ และร่วมพิธีมอบ{activeTopTrophyShort}
                  </p>
                  <div className="schedule-finale-highlights">
                    <div className="schedule-finale-row">
                      <PrototypeCubeMark className="w-4 h-4" />
                      <div>
                        <strong>จัดแสดงนิทรรศการชิ้นงานต้นแบบ</strong>
                        <span>สาธิตการทำงานจริงของผลงานที่ผ่านเข้ารอบชิงชนะเลิศ</span>
                      </div>
                    </div>
                    <div className="schedule-finale-row">
                      <CompassMark className="w-4 h-4" />
                      <div>
                        <strong>นำเสนอผลงานต่อคณะกรรมการผู้ทรงคุณวุฒิ</strong>
                        <span>นำเสนอแนวคิดและตอบข้อซักถามรอบตัดสิน</span>
                      </div>
                    </div>
                    <div className="schedule-finale-row">
                      <TrophyChaliceMark className="w-4 h-4" />
                      <div>
                        <strong>พิธีประกาศผลและมอบรางวัล</strong>
                        <span>มอบ{activeTopTrophyShort} ถ้วยรางวัล มจพ. และเงินรางวัล</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Venue & Travel Visual Cards */}
              <div className="venue-section">
                <h2 className="venue-section-heading">
                  <MapPin className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>สถานที่จัดงานรอบชิงชนะเลิศและพิธีมอบรางวัล</span>
                </h2>
                <div className="venue-visual-grid">
                  <article className="venue-feature-card">
                    <div className="venue-card-media">
                      <img
                        src={getAssetUrl('/schedule-technopark-building.jpg?v=3')}
                        alt="อาคารอุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (Techno Park)"
                        width={1344}
                        height={756}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="venue-card-tag">สถานที่จัดงาน</span>
                    </div>
                    <div className="venue-card-body">
                      <h3 className="venue-card-title">
                        <Building2 className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <span>อาคารอุทยานเทคโนโลยี มจพ. (Techno Park)</span>
                      </h3>
                      <p className="venue-card-desc">
                        มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ เลขที่ 1518 ถนนประชาราษฎร์ 1 แขวงวงศ์สว่าง เขตบางซื่อ กรุงเทพฯ 10800
                      </p>
                      <div className="venue-meta-note">
                        <Clock className="w-4 h-4" />
                        <span>แนะนำให้ทีมผู้เข้าประกวดมาถึงก่อนเวลาลงทะเบียนอย่างน้อย 30 นาที เพื่อเตรียมจัดตั้งชิ้นงานต้นแบบ</span>
                      </div>
                      <div className="venue-entrance-warning" role="note">
                        <TriangleAlert className="w-4 h-4" aria-hidden="true" />
                        <div>
                          <strong>ข้อควรระวังเส้นทางเข้า-ออก:</strong>{' '}
                          เข้าได้ทาง<strong>ประตูมหาวิทยาลัย (ถนนประชาราษฎร์ 1) ทางเดียวเท่านั้น</strong> โปรดระวังแผนที่นำทางมักพาไปทาง<strong>ซอยวงศ์สว่าง 11</strong> ซึ่งเป็นซอยตันและไม่มีทางเข้าสู่อาคาร
                        </div>
                      </div>
                      <a
                        href="https://maps.google.com/?q=KMUTNB+Techno+Park+1518+Pracharat+1+Rd+Bangkok"
                        target="_blank"
                        rel="noreferrer"
                        className="btn-outline-editorial venue-map-link"
                      >
                        <span>เปิดแผนที่ Google Maps</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </article>

                  <article className="venue-feature-card">
                    <div className="venue-card-media">
                      <img
                        src={getAssetUrl('/schedule-mrt-transit.jpg')}
                        alt="รถไฟฟ้า MRT สำหรับการเดินทางมายังมหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ"
                        width={1400}
                        height={787}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="venue-card-tag">รถไฟฟ้า MRT &amp; รถโดยสาร</span>
                    </div>
                    <div className="venue-card-body">
                      <h3 className="venue-card-title">
                        <TrainFront className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <span>การเดินทางสู่ มจพ. (รถไฟฟ้า MRT และรถประจำทาง)</span>
                      </h3>
                      <div className="transit-route-list">
                        <div className="transit-route-item">
                          <span className="mrt-line-pill mrt-purple">
                            <span className="mrt-line-dot" aria-hidden="true" />
                            <span>MRT สายสีม่วง</span>
                          </span>
                          <strong>สถานีวงศ์สว่าง (Wong Sawang)</strong>
                          <p>ต่อรถโดยสารประจำทางเข้าสู่หน้ามหาวิทยาลัย</p>
                        </div>
                        <div className="transit-route-item">
                          <span className="mrt-line-pill mrt-bus">
                            <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>รถโดยสารประจำทาง</span>
                          </span>
                          <strong>สาย 32, 33, 49, 90, 117</strong>
                          <p>ลงป้ายหน้ามหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ</p>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </section>
        </main>
        );
      })()}

      {/* ============================================================
          VIEW 4: ประกาศผล (ANNOUNCEMENTS & RESULTS HUB)
          ============================================================ */}
      {currentView === 'announcements' && (
        <main>
          <section className="section-wrapper">
            <div className="pro-container">
              <div className="section-header">
                <h1>ประกาศผลการตัดสินและข่าวสารทางการ</h1>
                <p>
                  ศูนย์รวมประกาศรายชื่อผู้ผ่านการคัดเลือก ผลการตัดสินรางวัล และเอกสารประกาศคำสั่งอย่างเป็นทางการ
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '28px' }}>
                <div className="announcement-search-bar">
                  <Search className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <input
                    type="text"
                    className="announcement-search-input"
                    aria-label="ค้นหาด้วยชื่อทีม สถาบัน รหัสผลงาน หรือหัวข้อประกาศ"
                    placeholder="ค้นหาด้วยชื่อทีม สถาบัน รหัสผลงาน หรือหัวข้อประกาศ..."
                    value={annSearch}
                    onChange={e => setAnnSearch(e.target.value)}
                  />
                  {annSearch && (
                    <button
                      type="button"
                      aria-label="ล้างคำค้นหาประกาศ"
                      onClick={() => setAnnSearch('')}
                      className="search-clear-btn"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="announcement-tabs" role="group" aria-label="กรองประเภทประกาศ">
                  <button
                    type="button"
                    aria-pressed={annCategory === 'all'}
                    onClick={() => setAnnCategory('all')}
                    className={`subnav-tab-btn ${annCategory === 'all' ? 'active' : ''}`}
                  >
                    ทั้งหมด ({announcementsList.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={annCategory === 'finalists'}
                    onClick={() => setAnnCategory('finalists')}
                    className={`subnav-tab-btn ${annCategory === 'finalists' ? 'active' : ''}`}
                  >
                    ผู้ผ่านเข้ารอบชิงชนะเลิศ
                  </button>
                  <button
                    type="button"
                    aria-pressed={annCategory === 'winners'}
                    onClick={() => setAnnCategory('winners')}
                    className={`subnav-tab-btn ${annCategory === 'winners' ? 'active' : ''}`}
                  >
                    ผลรางวัลชนะเลิศ
                  </button>
                  <button
                    type="button"
                    aria-pressed={annCategory === 'general'}
                    onClick={() => setAnnCategory('general')}
                    className={`subnav-tab-btn ${annCategory === 'general' ? 'active' : ''}`}
                  >
                    ข่าวสารโครงการ
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {filteredAnnouncements.map(ann => {
                  const resolvedAnnPdf = ann.pdfUrl && ann.pdfUrl !== '#' ? getAssetUrl(ann.pdfUrl) : '';
                  return (
                    <article key={ann.id} className="announcement-card">
                      <div className="announcement-card-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span className={ann.badgeClass}>{ann.badgeText}</span>
                          <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{ann.date}</span>
                        </div>
                        {resolvedAnnPdf && (
                          <a
                            href={resolvedAnnPdf}
                            download
                            aria-label={`ดาวน์โหลดประกาศ PDF: ${ann.title}`}
                            className="btn-outline-editorial"
                            style={{ padding: '6px 14px', fontSize: '0.82rem' }}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>ดาวน์โหลดประกาศ (PDF)</span>
                          </a>
                        )}
                      </div>

                      <h2 style={{ fontSize: '1.2rem', marginBottom: '6px' }}>{ann.title}</h2>
                      <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>{ann.abstract}</p>

                      {ann.roster.length > 0 && (
                        <div className="announcement-roster-box">
                          <strong style={{ color: 'var(--kmutnb-vermilion)', fontSize: '0.86rem' }}>
                            รายชื่อทีมที่ได้รับการคัดเลือก:
                          </strong>
                          {ann.roster.map((r, idx) => (
                            <div key={idx} className="roster-row">
                              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--kmutnb-vermilion)', fontWeight: 700 }}>
                                {r.code}
                              </span>
                              <div>
                                <strong style={{ color: 'var(--ink-primary)' }}>{r.title}</strong>
                                <span style={{ color: 'var(--ink-muted)', marginLeft: '8px' }}>({r.team})</span>
                              </div>
                              <span className="badge-royal is-honor">{r.level}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}

                {filteredAnnouncements.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--ink-muted)', background: 'var(--bg-surface)', borderRadius: '16px', border: '1px solid var(--border-hairline)' }}>
                    <p style={{ marginBottom: (annSearch.trim() || annCategory !== 'all') ? '16px' : 0, color: 'var(--ink-secondary)' }}>
                      {!annSearch.trim() && annCategory === 'finalists'
                        ? 'ยังไม่มีประกาศรายชื่อผู้ผ่านเข้ารอบในขณะนี้ (ติดตามประกาศผลรอบคัดเลือก มีนาคม 2570 และรอบชิงชนะเลิศ พฤษภาคม 2570)'
                        : 'ไม่พบข้อมูลประกาศที่ตรงกับคำค้นหา'}
                    </p>
                    {(annSearch.trim() || annCategory !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnnSearch('');
                          setAnnCategory('all');
                        }}
                        className="btn-outline-editorial"
                      >
                        ล้างคำค้นหาและตัวกรอง
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="general-rules-box" style={{ marginTop: '36px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <h2 style={{ fontSize: '1.1rem', marginBottom: '4px' }}>
                    ต้องการตรวจสอบผลการพิจารณาเฉพาะของทีมคุณหรือไม่?
                  </h2>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                    กรอกรหัสติดตามผลงาน (เช่น KMUTNB-2569-0001) เพื่อดูสถานะและความเห็นจากคณะกรรมการ
                  </p>
                </div>
                <button type="button" onClick={() => setShowStatusModal(true)} className="btn-solid-primary">
                  <Search className="w-4 h-4" />
                  <span>ตรวจสอบสถานะส่วนบุคคล</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ============================================================
          VIEW 5: คลังผลงาน (HALL OF FAME)
          ============================================================ */}
      {currentView === 'halloffame' && (() => {
        const allWinnerItems = winners.length > 0 ? winners : FALLBACK_WINNERS;
        const winnerYears = Array.from(
          new Set(allWinnerItems.map(w => String(w.year)).filter(Boolean))
        ).sort((a, b) => Number(b) - Number(a));
        const hasLegacyHigherAndAbove = allWinnerItems.some(w => w.educationLevel === 'higher_and_above');

        return (
          <main>
            <section className="section-wrapper">
              <div className="pro-container">
                <div className="section-header" style={{ marginBottom: '20px' }}>
                  <h1>คลังผลงานและทำเนียบเกียรติยศ</h1>
                  <p>
                    สืบค้นผลงานนวัตกรรมและสิ่งประดิษฐ์ที่ได้รับรางวัลเกียรติยศในแต่ละปีการประกวด
                  </p>
                </div>

                <div className="filter-bar">
                  <div className="search-input-wrap">
                    <Search className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    <input
                      type="text"
                      aria-label="ค้นหาชื่อผลงาน ทีม หรือสถาบันที่เคยได้รับรางวัล"
                      placeholder="ค้นหาชื่อผลงาน ทีม หรือสถาบัน..."
                      value={winnerSearch}
                      onChange={e => setWinnerSearch(e.target.value)}
                      className="search-input"
                    />
                    {winnerSearch && (
                      <button
                        type="button"
                        aria-label="ล้างคำค้นหาผลงาน"
                        onClick={() => setWinnerSearch('')}
                        className="search-clear-btn"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <EditorialSelect
                    searchable
                    clearable
                    clearValue="all"
                    ariaLabel="เลือกปีการประกวด"
                    className="filter-select-year"
                    placeholder="ทุกปีการประกวด"
                    value={selectedYear}
                    onChange={val => setSelectedYear(val || 'all')}
                    options={winnerYears.map(yr => ({
                      value: String(yr),
                      label: `ประจำปี ${yr}`,
                    }))}
                  />

                  <EditorialSelect
                    multiple
                    searchable
                    clearable
                    ariaLabel="เลือกหมวดหมู่นวัตกรรม"
                    className="filter-select-domain"
                    placeholder="ทุกหมวดหมู่นวัตกรรม"
                    value={selectedDomains}
                    onChange={setSelectedDomains}
                    options={activeDomains.map(d => ({
                      value: d.code || d.id,
                      label: d.nameTh,
                      searchText: d.nameEn || '',
                    }))}
                  />

                  <EditorialSelect
                    multiple
                    searchable
                    clearable
                    ariaLabel="เลือกประเภทการแข่งขัน"
                    className="filter-select-level"
                    placeholder="ทุกประเภทการแข่งขัน"
                    value={selectedLevels}
                    onChange={setSelectedLevels}
                    options={[
                      ...dynamicLevels.map(lvl => ({
                        value: lvl.code || lvl.id,
                        label: lvl.nameTh,
                      })),
                      ...(hasLegacyHigherAndAbove && !dynamicLevels.some(l => (l.code || l.id) === 'higher_and_above')
                        ? [{ value: 'higher_and_above', label: `${LEVEL_LABELS_TH.higher_and_above} (ปี 2569)` }]
                        : []),
                    ]}
                  />

                  {(selectedYear !== 'all' || selectedDomains.length > 0 || selectedLevels.length > 0 || winnerSearch) && (
                    <button
                      type="button"
                      onClick={() => { setSelectedYear('all'); setSelectedDomains([]); setSelectedLevels([]); setWinnerSearch(''); }}
                      className="btn-outline-editorial"
                    >
                      ล้างตัวกรองทั้งหมด
                    </button>
                  )}
                </div>

                {selectedYear === 'all' &&
                  selectedDomains.length === 0 &&
                  selectedLevels.length === 0 &&
                  !winnerSearch.trim() && (
                    renderEventHighlightShowcase({ isHallOfFame: true })
                  )}

                <div className="winner-grid">
                  {filteredWinners.length === 0 ? (
                    <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 24px', background: 'var(--bg-surface)', borderRadius: '16px', border: '1px solid var(--border-hairline)' }}>
                      <TrophyChaliceMark className="w-12 h-12" style={{ margin: '0 auto 14px', color: 'var(--kmutnb-vermilion)' }} />
                      <h2 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>ไม่พบผลงานตามเงื่อนไขที่ค้นหา</h2>
                      <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem', marginBottom: '16px' }}>
                        ลองปรับเปลี่ยนตัวเลือกปีการประกวด หมวดหมู่ หรือคำค้นหาใหม่อีกครั้ง
                      </p>
                      <button
                        type="button"
                        onClick={() => { setSelectedYear('all'); setSelectedDomains([]); setSelectedLevels([]); setWinnerSearch(''); }}
                        className="btn-outline-editorial"
                      >
                        แสดงผลงานทั้งหมด
                      </button>
                    </div>
                  ) : (
                    filteredWinners.map((w, idx) =>
                      renderWinnerVideoCard(w, {
                        isFeatured:
                          idx === 0 &&
                          selectedYear === 'all' &&
                          selectedDomains.length === 0 &&
                          selectedLevels.length === 0 &&
                          !winnerSearch.trim()
                      })
                    )
                  )}
                </div>
              </div>
            </section>
          </main>
        );
      })()}

      {/* ============================================================
          VIEW 6: ติดต่อ (CONTACT & DOWNLOADS)
          ============================================================ */}
      {currentView === 'contact' && (
        <main>
          <section className="section-wrapper">
            <div className="pro-container">
              <div className="section-header">
                <h1>ติดต่อสอบถามและศูนย์ดาวน์โหลดเอกสาร</h1>
                <p>
                  ช่องทางการติดต่อฝ่ายประสานงานโครงการ และดาวน์โหลดแบบฟอร์มเอกสารฉบับทางการ
                </p>
              </div>

              <div className="contact-layout">
                <div>
                  <h2 style={{ fontSize: '1.3rem', marginBottom: '8px' }}>เอกสารประกอบการสมัคร</h2>
                  <p style={{ fontSize: '0.9rem', marginBottom: '18px', color: 'var(--ink-secondary)' }}>
                    ดาวน์โหลดแบบฟอร์มข้อเสนอโครงการ และเกณฑ์การตัดสินภาพรวมทั้ง 5 หมวด
                  </p>

                  <div className="contact-download-list">
                    <a
                      href={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                      download="Proposal_Template_2570.docx"
                      aria-label="ดาวน์โหลดแบบฟอร์มข้อเสนอโครงการ ประจำปี 2570 (.docx)"
                      className="contact-download-item"
                      style={{ textDecoration: 'none' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <FileText className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <div>
                          <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>แบบฟอร์มข้อเสนอโครงการ ประจำปี 2570 (.docx)</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>เอกสารแบบฟอร์ม Word สำหรับกรอกส่งผลงาน • คลิกเพื่อดาวน์โหลด</div>
                        </div>
                      </div>
                      <Download className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    </a>

                    <a
                      href={getAssetUrl('/docs/Proposal_Template_2570.pdf')}
                      download="Proposal_Template_2570.pdf"
                      aria-label="ดาวน์โหลดตัวอย่างแบบฟอร์มข้อเสนอโครงการ ประจำปี 2570 (.pdf)"
                      className="contact-download-item"
                      style={{ textDecoration: 'none' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <FileText className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <div>
                          <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>ตัวอย่างแบบฟอร์มข้อเสนอโครงการ (.pdf)</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>ไฟล์ PDF ดูตัวอย่างหัวข้อและรูปแบบเอกสาร • คลิกเพื่อดาวน์โหลด</div>
                        </div>
                      </div>
                      <Download className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    </a>

                    <a
                      href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf')}
                      download="KMUTNB_Innovation_Awards_2027_Guidelines.pdf"
                      aria-label="ดาวน์โหลดคู่มือและกติกาการประกวด ประจำปี 2570 (.pdf)"
                      className="contact-download-item"
                      style={{ textDecoration: 'none' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <BookOpen className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <div>
                          <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>คู่มือและกติกาการประกวด ประจำปี 2570 (.pdf)</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>รายละเอียดคุณสมบัติ เงื่อนไข และกำหนดการฉบับสมบูรณ์ • คลิกเพื่อดาวน์โหลด</div>
                        </div>
                      </div>
                      <Download className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    </a>

                    <a
                      href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                      download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
                      aria-label="ดาวน์โหลดเกณฑ์การตัดสินภาพรวม 5 หมวด ประจำปี 2570 (PDF)"
                      className="contact-download-item"
                      style={{ textDecoration: 'none' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <FileText className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                        <div>
                          <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>เกณฑ์การตัดสินภาพรวม 5 หมวด (4 หน้า .pdf)</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>สรุปสัดส่วนคะแนน 5 ด้านหลักแยกตามหมวดสำหรับผู้สมัคร • คลิกเพื่อดาวน์โหลด</div>
                        </div>
                      </div>
                      <Download className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    </a>
                  </div>
                </div>

                <div>
                  <h2 style={{ fontSize: '1.3rem', marginBottom: '8px' }}>อุทยานเทคโนโลยี มจพ.</h2>
                  <p style={{ fontSize: '0.9rem', marginBottom: '18px', color: 'var(--ink-secondary)' }}>
                    อาคารอุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (KMUTNB Techno Park)
                  </p>

                  <div className="contact-info-list">
                    <a href="tel:+6625552000" className="contact-info-card" style={{ textDecoration: 'none', justifyContent: 'flex-start' }}>
                      <Phone className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                      <div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>เบอร์โทรศัพท์ติดต่อและสายด่วน:</div>
                        <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>+66 2 555-2000 ต่อ 1789, 1775</div>
                      </div>
                    </a>

                    <a href="https://lin.ee/M4J1KKs" target="_blank" rel="noreferrer" className="contact-info-card" style={{ textDecoration: 'none', justifyContent: 'flex-start' }}>
                      <LineLogo size={26} />
                      <div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>LINE Official Account:</div>
                        <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>@KMUTNB.inno.award (คลิกเพื่อเพิ่มเพื่อน)</div>
                      </div>
                    </a>

                    <a href="https://www.facebook.com/profile.php?id=61580844579823" target="_blank" rel="noreferrer" className="contact-info-card" style={{ textDecoration: 'none', justifyContent: 'flex-start' }}>
                      <FacebookLogo size={26} />
                      <div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>Facebook Fanpage:</div>
                        <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>KMUTNB Innovation Awards (คลิกเพื่อเข้าชม)</div>
                      </div>
                    </a>

                    <a
                      href="mailto:innoawards@technopark.kmutnb.ac.th"
                      className="contact-info-card"
                      style={{ textDecoration: 'none', justifyContent: 'flex-start' }}
                    >
                      <Mail className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                      <div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>อีเมลสอบถามข้อมูล:</div>
                        <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>innoawards@technopark.kmutnb.ac.th</div>
                      </div>
                    </a>

                    <a
                      href="https://technopark.kmutnb.ac.th/innoawards"
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-card"
                      style={{ textDecoration: 'none', justifyContent: 'flex-start' }}
                    >
                      <Globe className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                      <div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>เว็บไซต์ทางการ:</div>
                        <div style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>https://technopark.kmutnb.ac.th/innoawards</div>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* GLOBAL FOOTER */}
      <footer className="site-footer">
        <div className="pro-container">
          <div className="site-footer-grid">
            <div>
              <img
                src={getAssetUrl('/hero-wordmark-2027.png')}
                alt="KMUTNB INNOVATION AWARDS 2027"
                width={880}
                height={205}
                className="footer-wordmark-img"
                decoding="async"
                loading="lazy"
              />
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-on-dark-muted)', maxWidth: '46ch', marginBottom: '14px' }}>
                โครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570 ณ อุทยานเทคโนโลยี มจพ.
              </p>
              <nav aria-label="ลิงก์ด่วนท้ายเว็บไซต์" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
                {[
                  { view: 'home', label: 'หน้าแรก' },
                  { view: 'guidelines', label: 'กติกาและรางวัล' },
                  { view: 'schedule', label: 'กำหนดการ' },
                  { view: 'announcements', label: 'ประกาศผล' },
                  { view: 'halloffame', label: 'คลังผลงาน' },
                  { view: 'contact', label: 'ติดต่อ & ดาวน์โหลดเอกสาร' },
                ].map(item => (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => navigateTo(item.view)}
                    className="site-footer-contact-item"
                    style={{ background: 'transparent', border: 'none', padding: '6px 0', minHeight: '44px', cursor: 'pointer', color: currentView === item.view ? 'var(--honor-gold-bright)' : 'var(--ink-on-dark-muted)', fontWeight: currentView === item.view ? 700 : 500 }}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="site-footer-contact">
              <a
                href="https://www.facebook.com/profile.php?id=61580844579823"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook: KMUTNB Innovation Awards"
                className="site-footer-contact-item"
              >
                <FacebookLogo size={22} />
                <span>KMUTNB Innovation Awards</span>
              </a>
              <a
                href="https://lin.ee/M4J1KKs"
                target="_blank"
                rel="noreferrer"
                aria-label="LINE: KMUTNB Innovation Awards"
                className="site-footer-contact-item"
              >
                <LineLogo size={22} />
                <span>@KMUTNB.inno.award</span>
              </a>
              <a href="tel:+6625552000" className="site-footer-contact-item">
                <Phone className="w-4 h-4" style={{ color: 'var(--honor-gold-bright)' }} />
                <span>+66 2 555-2000 ต่อ 1789, 1775</span>
              </a>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className="site-footer-contact-item"
                style={{ cursor: 'pointer' }}
              >
                <Download className="w-4 h-4" style={{ color: 'var(--honor-gold-bright)' }} />
                <span>ศูนย์ดาวน์โหลด &amp; ติดต่อ</span>
              </button>
            </div>
          </div>

          <div className="site-footer-bottom">
            © 2570 (2027) อุทยานเทคโนโลยี มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ
          </div>
        </div>
      </footer>

      {/* --- MODAL 1: EDITORIAL AUTH & SUBMISSION PORTAL --- */}
      {showPortalModal && (
        <div className="modal-overlay">
          <div
            className="modal-box"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-labelledby="portal-modal-title"
            style={{ maxWidth: portalTab === 'submission' ? '860px' : '640px', width: '95vw' }}
          >
            <div className="modal-header-bar">
              <div className="modal-header-main">
                <h2 id="portal-modal-title" style={{ fontSize: '1.35rem', margin: 0 }}>
                  {!user && portalTab === 'login'
                    ? 'เข้าสู่ระบบ (ผู้สมัคร / กรรมการ / เจ้าหน้าที่)'
                    : !user && (portalTab === 'forgot' || portalTab === 'reset')
                      ? 'กู้คืนและตั้งรหัสผ่านใหม่'
                      : 'บัญชีผู้สมัครและยื่นผลงานประกวด'}
                </h2>
              </div>
              <button
                aria-label={!user && portalTab === 'login' ? 'ปิดหน้าต่างเข้าสู่ระบบ' : 'ปิดหน้าต่างสมัครและส่งผลงาน'}
                className="modal-close-btn"
                onClick={closePortalWithGuard}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="modal-scroll-body">
            <p className="modal-reassurance-line">
              {!user && portalTab === 'login'
                ? 'ใช้อีเมลและรหัสผ่านที่ลงทะเบียนไว้เพื่อเข้าใช้งานระบบตามสิทธิ์บัญชีของคุณ'
                : !user && portalTab === 'forgot'
                  ? 'กรอกอีเมลที่ใช้ลงทะเบียนเพื่อรับลิงก์ตั้งรหัสผ่านใหม่ทางอีเมล (ลิงก์มีอายุ 30 นาที)'
                  : !user && portalTab === 'reset'
                    ? 'กำหนดรหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) เพื่อกลับเข้าใช้งานบัญชีของคุณ'
                    : 'กรอกครบ 3 ขั้นตอนหรือบันทึกแบบร่างไว้แก้ไขต่อได้จนถึงวันปิดรับสมัคร — สมัครฟรีไม่มีค่าใช้จ่าย'}
            </p>

            <div className="modal-tabs">
              {!user && (
                <>
                  <button
                    type="button"
                    aria-pressed={portalTab === 'register'}
                    onClick={() => { setAuthError(''); setForgotNotice(''); setPortalTab('register'); }}
                    className={`modal-tab-btn ${portalTab === 'register' ? 'active' : ''}`}
                  >
                    ลงทะเบียนบัญชีใหม่
                  </button>
                  <button
                    type="button"
                    aria-pressed={portalTab === 'login' || portalTab === 'forgot' || portalTab === 'reset'}
                    onClick={() => { setAuthError(''); setForgotNotice(''); setPortalTab('login'); }}
                    className={`modal-tab-btn ${['login', 'forgot', 'reset'].includes(portalTab) ? 'active' : ''}`}
                  >
                    เข้าสู่ระบบ
                  </button>
                </>
              )}
              {user && (
                <button
                  type="button"
                  aria-pressed={portalTab === 'submission'}
                  onClick={() => setPortalTab('submission')}
                  className={`modal-tab-btn ${portalTab === 'submission' ? 'active' : ''}`}
                >
                  ผลงานของฉัน &amp; ยื่นใบสมัคร ({currentYearMySubmissions.length}/{MAX_PROJECTS_PER_ACCOUNT})
                </button>
              )}
            </div>

            {!user && authError && ['register', 'login', 'forgot', 'reset'].includes(portalTab) && (
              <div role="alert" className="editorial-alert-error">
                {authError}
              </div>
            )}
            {!user && resetNotice && portalTab === 'login' && (
              <div role="status" className="editorial-alert-success" style={{ marginBottom: '12px' }}>
                {resetNotice}
              </div>
            )}

            {/* TAB: REGISTER */}
            {!user && portalTab === 'register' && (
              <form noValidate onSubmit={handleAuthRegister}>
                <div className="form-group">
                  <label htmlFor="reg-full-name" className="form-label">ชื่อ-นามสกุล ผู้เสนอผลงาน / หัวหน้าทีม *</label>
                  <input
                    id="reg-full-name" type="text" required autoComplete="name"
                    className="form-input"
                    placeholder="เช่น นายสมชาย วิชาการ"
                    value={regForm.fullName}
                    onChange={e => setRegForm({...regForm, fullName: e.target.value})}
                  />
                </div>
                <div className="form-grid-weighted form-row-gap">
                  <div className="form-group">
                    <label htmlFor="reg-email" className="form-label">อีเมล (สำหรับรับผลการคัดเลือก) *</label>
                    <input
                      id="reg-email" type="email" required autoComplete="email"
                      className="form-input"
                      placeholder="name@example.com"
                      value={regForm.email}
                      onChange={e => setRegForm({...regForm, email: e.target.value})}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="reg-phone" className="form-label">เบอร์โทรศัพท์ติดต่อ *</label>
                    <input
                      id="reg-phone" type="tel" required autoComplete="tel"
                      className="form-input"
                      placeholder="02-555-2000"
                      value={regForm.phone}
                      onChange={e => setRegForm({...regForm, phone: e.target.value})}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="reg-institution" className="form-label">สถาบัน / โรงเรียน / บริษัท *</label>
                  <input
                    id="reg-institution" type="text" required autoComplete="organization"
                    className="form-input"
                    placeholder="เช่น มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ"
                    value={regForm.institution}
                    onChange={e => setRegForm({...regForm, institution: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-password" className="form-label">กำหนดรหัสผ่าน (อย่างน้อย 8 ตัวอักษร) *</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className="form-input"
                      style={{ paddingRight: '48px' }}
                      placeholder="••••••••"
                      value={regForm.password}
                      onChange={e => setRegForm({...regForm, password: e.target.value})}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(prev => !prev)}
                      aria-label={showRegPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      aria-pressed={showRegPassword}
                      style={{
                        position: 'absolute',
                        right: '4px',
                        minWidth: '44px',
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--ink-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={authLoading} className="btn-solid-primary" style={{ width: '100%', marginTop: '8px' }}>
                  <UserPlus className="w-4 h-4" />
                  <span>{authLoading ? 'กำลังดำเนินการ...' : 'สร้างบัญชีและดำเนินการต่อ'}</span>
                </button>
              </form>
            )}

            {/* TAB: LOGIN */}
            {!user && portalTab === 'login' && (
              <form noValidate onSubmit={handleAuthLogin}>
                {returnToStatusCode && (
                  <div role="status" className="editorial-alert-success" style={{ marginBottom: '12px' }}>
                    เข้าสู่ระบบแล้วระบบจะพาคุณกลับไปยังแฟ้มผลงาน <strong>{returnToStatusCode}</strong> โดยอัตโนมัติ
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="login-email" className="form-label">กรอกอีเมลที่ใช้ลงทะเบียน *</label>
                  <input
                    id="login-email" type="email" required autoComplete="email"
                    className="form-input"
                    placeholder="name@example.com"
                    value={regForm.email}
                    onChange={e => setRegForm({...regForm, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="login-password" className="form-label">รหัสผ่าน *</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      className="form-input"
                      style={{ paddingRight: '48px' }}
                      placeholder="••••••••"
                      value={regForm.password}
                      onChange={e => setRegForm({...regForm, password: e.target.value})}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(prev => !prev)}
                      aria-label={showLoginPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      aria-pressed={showLoginPassword}
                      style={{
                        position: 'absolute',
                        right: '4px',
                        minWidth: '44px',
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--ink-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={authLoading} className="btn-solid-primary" style={{ width: '100%', marginTop: '8px' }}>
                  <LogIn className="w-4 h-4" />
                  <span>{authLoading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
                </button>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setForgotNotice('');
                      setForgotEmail(regForm.email || '');
                      setPortalTab('forgot');
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: '6px 0',
                      minHeight: '44px',
                      color: 'var(--kmutnb-vermilion)',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textDecoration: 'underline'
                    }}
                  >
                    ลืมรหัสผ่าน?
                  </button>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    หากมีปัญหาเข้าสู่ระบบ ติดต่อเจ้าหน้าที่โครงการได้
                  </span>
                </div>
              </form>
            )}

            {/* TAB: FORGOT PASSWORD */}
            {!user && portalTab === 'forgot' && (
              <form noValidate onSubmit={handleForgotPassword}>
                {forgotNotice && (
                  <div role="status" className="editorial-alert-success" style={{ marginBottom: '12px' }}>
                    {forgotNotice}
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="forgot-email" className="form-label">อีเมลที่ใช้ลงทะเบียน *</label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    className="form-input"
                    placeholder="name@example.com"
                    value={forgotEmail}
                    onChange={e => setForgotEmail(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
                  <button type="submit" disabled={authLoading} className="btn-solid-primary" style={{ flex: '1 1 200px', minHeight: '44px' }}>
                    <Send className="w-4 h-4" />
                    <span>{authLoading ? 'กำลังส่งคำขอ...' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setForgotNotice('');
                      setPortalTab('login');
                    }}
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px' }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>กลับหน้าเข้าสู่ระบบ</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB: RESET PASSWORD */}
            {!user && portalTab === 'reset' && (
              <form noValidate onSubmit={handleResetPassword}>
                <div className="form-group">
                  <label htmlFor="reset-new-password" className="form-label">รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) *</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      id="reset-new-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className="form-input"
                      style={{ paddingRight: '48px' }}
                      placeholder="••••••••"
                      value={resetForm.newPassword}
                      onChange={e => setResetForm(prev => ({ ...prev, newPassword: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(prev => !prev)}
                      aria-label={showResetPassword ? 'ซ่อนรหัสผ่านใหม่' : 'แสดงรหัสผ่านใหม่'}
                      aria-pressed={showResetPassword}
                      style={{
                        position: 'absolute',
                        right: '4px',
                        minWidth: '44px',
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--ink-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="reset-confirm-password" className="form-label">ยืนยันรหัสผ่านใหม่อีกครั้ง *</label>
                  <input
                    id="reset-confirm-password"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="form-input"
                    placeholder="••••••••"
                    value={resetForm.confirmPassword}
                    onChange={e => setResetForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
                  <button type="submit" disabled={authLoading} className="btn-solid-primary" style={{ flex: '1 1 200px', minHeight: '44px' }}>
                    <KeyRound className="w-4 h-4" />
                    <span>{authLoading ? 'กำลังบันทึกรหัสผ่าน...' : 'ยืนยันตั้งรหัสผ่านใหม่'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setPortalTab('forgot');
                    }}
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px' }}
                  >
                    <span>ขอลิงก์ใหม่</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB: SUBMISSION */}
            {portalTab === 'submission' && (
              <div>
                {/* Contestant Account Bar & My Projects Workspace (Max 2 Projects) */}
                {user && (
                  <div style={{ marginBottom: '20px', padding: '14px 16px', borderRadius: '12px', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: showMyProjectsPanel ? '12px' : '0' }}>
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                          บัญชีผู้สมัคร: {user.fullName || user.email}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                          {user.email} • โควตาปี {activeCompetitionYear}:{' '}
                          <strong style={{ color: 'var(--kmutnb-vermilion)' }}>{currentYearMySubmissions.length} / {MAX_PROJECTS_PER_ACCOUNT} โครงการ</strong>
                          {mySubmissions.length > currentYearMySubmissions.length && (
                            <span> (รวมผลงานปีก่อนหน้า {mySubmissions.length} รายการ)</span>
                          )}
                          {subForm.id && (
                            <span> • กำลังแก้ไข: <strong style={{ fontFamily: 'var(--font-mono)' }}>{subForm.trackingCode || subForm.titleTh}</strong></span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {mySubmissions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowMyProjectsPanel(prev => !prev)}
                            aria-expanded={showMyProjectsPanel}
                            className="btn-outline-editorial"
                            style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                          >
                            <span>{showMyProjectsPanel ? 'ซ่อนรายการผลงาน' : `แสดงรายการผลงาน (${mySubmissions.length})`}</span>
                          </button>
                        )}
                        {(!deadlinePassed || user?.role === 'ADMIN') && currentYearMySubmissions.length < MAX_PROJECTS_PER_ACCOUNT && (
                          <button
                            type="button"
                            onClick={() => {
                              runWithPortalUnsavedGuard(() => {
                                const next = prefillSubmissionFromUser(createInitialSubmissionForm(), user);
                                setSubSuccess(null);
                                setSubError('');
                                setInvalidFieldId('');
                                setDraftNotice('');
                                setSubForm(next);
                                setPortalBaselineJson(JSON.stringify(next));
                                setShowSecondaryCoord(false);
                                setSubmissionStep(1);
                                setShowMyProjectsPanel(false);
                              });
                            }}
                            className="btn-outline-editorial"
                            style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>สร้างโครงการใหม่</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="user-logout-btn"
                        >
                          ออกจากระบบ
                        </button>
                      </div>
                    </div>

                    {showMyProjectsPanel && (
                      mySubmissionsLoading ? (
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>กำลังโหลดรายการผลงานของคุณ...</div>
                      ) : mySubmissions.length > 0 ? (
                        <div className="my-projects-scroll-list">
                          {mySubmissions.map((proj, idx) => {
                            const isSelected = subForm.id === proj.id;
                            const projStatusMeta = getSubmissionStatusMeta(proj.status);
                            return (
                              <div
                                key={proj.id || idx}
                                style={{
                                  padding: '12px 14px',
                                  borderRadius: '10px',
                                  background: isSelected ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                                  border: isSelected ? '1px solid var(--kmutnb-vermilion)' : '1px solid var(--border-hairline)',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: '10px'
                                }}
                              >
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', fontWeight: 700, color: 'var(--kmutnb-vermilion)' }}>
                                      {proj.trackingCode}
                                    </span>
                                    <span style={{
                                      fontSize: '0.72rem',
                                      padding: '2px 8px',
                                      borderRadius: '999px',
                                      background: proj.status === 'DRAFT' ? 'var(--status-warn-bg)' : 'var(--status-success-bg)',
                                      color: proj.status === 'DRAFT' ? 'var(--status-warn-ink)' : 'var(--status-success-ink)',
                                      fontWeight: 700
                                    }}>
                                      {projStatusMeta.label}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                                    {proj.titleTh || 'ยังไม่ได้ระบุชื่อผลงาน'}
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
                                    รอบที่ 1: {proj.rounds?.round1?.status === 'PASSED' ? 'ผ่าน' : proj.rounds?.round1?.status === 'FAILED' ? 'ไม่ผ่าน' : 'รอผล'} •
                                    รอบที่ 2: {proj.rounds?.round2?.status === 'PASSED' ? 'ผ่าน' : proj.rounds?.round2?.status === 'FAILED' ? 'ไม่ผ่าน' : 'รอผล'} •
                                    รอบที่ 3: {proj.rounds?.round3?.result || (proj.rounds?.round3?.status === 'PASSED' ? 'ผ่าน' : 'รอผล')}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                  {canEditSubmissionRecord(proj) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        runWithPortalUnsavedGuard(() => {
                                          const hydrated = hydrateSubmissionFormFromServer(proj);
                                          setSubSuccess(null);
                                          setSubError('');
                                          setInvalidFieldId('');
                                          setDraftNotice(
                                            `กำลังแก้ไขโครงการ ${proj.trackingCode} (แก้ไขข้อมูลและเปลี่ยนไฟล์ได้จนถึงวันปิดรับสมัคร หรือก่อนเจ้าหน้าที่รับเข้าตรวจคัดกรอง)`
                                          );
                                          setSubForm(hydrated);
                                          setPortalBaselineJson(JSON.stringify(hydrated));
                                          setSubmissionStep(1);
                                          setShowMyProjectsPanel(false);
                                        });
                                      }}
                                      className="btn-outline-editorial"
                                      style={{ padding: '6px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                                    >
                                      แก้ไขข้อมูลใบสมัคร
                                    </button>
                                  )}
                                  {proj.status === 'DRAFT' && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDraft(proj)}
                                      className="btn-outline-editorial"
                                      style={{
                                        padding: '6px 12px',
                                        fontSize: '0.78rem',
                                        minHeight: '44px',
                                        borderColor: 'var(--status-error-border)',
                                        color: 'var(--status-error-ink)'
                                      }}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>ลบฉบับร่าง</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowPortalModal(false);
                                      setTrackingSearch(proj.trackingCode);
                                      setShowStatusModal(true);
                                      executeStatusSearch(proj.trackingCode);
                                    }}
                                    className="btn-solid-primary"
                                    style={{ padding: '6px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                                  >
                                    ดูแฟ้มสถานะ &amp; แนบไฟล์เพิ่ม
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                          ยังไม่มีผลงานในบัญชีนี้ กรุณากรอกใบสมัคร 3 ขั้นตอนด้านล่าง (ส่งได้สูงสุด {MAX_PROJECTS_PER_ACCOUNT} โครงการ)
                        </div>
                      )
                    )}
                  </div>
                )}

                {deadlinePassed && user?.role !== 'ADMIN' && (
                  <div
                    role="alert"
                    className="editorial-alert-error"
                    style={{ background: 'var(--status-warn-bg)', borderColor: 'var(--status-warn-border)', color: 'var(--status-warn-ink)' }}
                  >
                    ขณะนี้พ้นกำหนดวันปิดรับสมัครและแก้ไขข้อมูลฟอร์มหลักแล้ว — หากคุณผ่านการคัดเลือกและต้องการแนบลิงก์ <strong>Poster</strong> หรือ <strong>Presentation</strong> เพิ่มเติม กรุณากดปุ่ม <strong>“ดูแฟ้มสถานะ &amp; แนบไฟล์เพิ่ม”</strong> ของโครงการด้านบน
                  </div>
                )}
                {subSuccess ? (
                  <div style={{ textAlign: 'center', padding: '20px 0' }}>
                    <CheckCircle2 className="w-14 h-14" style={{ margin: '0 auto 14px', color: 'var(--status-success-ink)' }} />
                    <h3 style={{ fontSize: '1.35rem', marginBottom: '8px' }}>ยื่นผลงานเรียบร้อยแล้ว!</h3>
                    <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginBottom: '12px' }}>รหัสติดตามผลงานของคุณคือ:</p>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.55rem', fontWeight: 800, color: 'var(--kmutnb-vermilion)', background: 'var(--bg-canvas)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-strong)', marginBottom: '10px' }}>
                      {subSuccess.trackingCode}
                    </div>
                    {user?.email && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginBottom: '16px' }}>
                        ระบบได้ส่งอีเมลยืนยันพร้อมรหัสติดตามผลงานไปยัง <strong>{user.email}</strong> เรียบร้อยแล้ว
                      </p>
                    )}
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '18px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard?.writeText) {
                            navigator.clipboard.writeText(subSuccess.trackingCode)
                              .then(() => {
                                setCopiedTrackingCode(true);
                                setTimeout(() => setCopiedTrackingCode(false), 2500);
                              })
                              .catch(() => {
                                showShareToast(`ไม่สามารถคัดลอกอัตโนมัติได้ รหัสของคุณคือ: ${subSuccess.trackingCode}`);
                              });
                          } else {
                            showShareToast(`รหัสติดตามผลงานของคุณคือ: ${subSuccess.trackingCode}`);
                          }
                        }}
                        className="btn-outline-editorial"
                      >
                        <Copy className="w-4 h-4" />
                        <span>{copiedTrackingCode ? 'คัดลอกรหัสแล้ว!' : 'คัดลอกรหัสติดตาม'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openPrintableSubmissionReceipt(subSuccess, {
                            year: activeCompetitionYear,
                            onBlocked: () => showShareToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัปเพื่อพิมพ์ใบยืนยัน')
                          })
                        }
                        className="btn-outline-editorial"
                      >
                        <Printer className="w-4 h-4" />
                        <span>พิมพ์ / บันทึกใบยืนยันการสมัคร (PDF)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const code = subSuccess.trackingCode;
                          setSubSuccess(null);
                          setShowPortalModal(false);
                          setTrackingSearch(code);
                          setShowStatusModal(true);
                          executeStatusSearch(code);
                        }}
                        className="btn-solid-primary"
                      >
                        <Search className="w-4 h-4" />
                        <span>ดูบัตรรายละเอียดและตรวจสถานะผลงาน</span>
                      </button>
                    </div>
                    <button type="button" onClick={() => { setSubSuccess(null); setShowPortalModal(false); }} className="btn-outline-editorial">
                      ปิดหน้านี้
                    </button>
                  </div>
                ) : (
                  <fieldset disabled={deadlinePassed && user?.role !== 'ADMIN'} style={{ border: 'none', padding: 0, margin: 0, minInlineSize: 0 }}>
                    {/* 3-Step Submission Stepper */}
                    <div className="submission-stepper" role="tablist" aria-label="ขั้นตอนการกรอกใบสมัคร">
                      {[
                        { step: 1, label: '1. ข้อมูลผลงานและสังกัด' },
                        { step: 2, label: '2. สมาชิกและผู้ประสานงาน' },
                        { step: 3, label: '3. ไฟล์ประกอบผลงาน' }
                      ].map((item) => (
                        <button
                          key={item.step}
                          type="button"
                          role="tab"
                          aria-selected={submissionStep === item.step}
                          onClick={() => {
                            if (subError) setSubError('');
                            setSubmissionStep(item.step);
                          }}
                          className={`submission-step-btn ${submissionStep === item.step ? 'active' : ''}`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {draftNotice && (
                      <div role="status" aria-live="polite" className="editorial-alert-success" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{draftNotice}</span>
                      </div>
                    )}
                    {subError && (
                      <div role="alert" aria-live="assertive" className="editorial-alert-error">
                        {subError}
                      </div>
                    )}

                    {/* STEP 1: ข้อมูลผลงานและสังกัด */}
                    {submissionStep === 1 && (
                      <div>
                        <div className="dossier-section-box" style={{ marginBottom: '16px', background: 'var(--bg-canvas)' }}>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '8px' }}>
                            เอกสารประกอบการเตรียมใบสมัคร (แนะนำให้ดาวน์โหลดก่อนกรอกข้อมูล)
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 16px' }}>
                            <a
                              href={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                              download="Proposal_Template_2570.docx"
                              className="prep-download-link"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>แบบฟอร์มข้อเสนอโครงการ (.docx)</span>
                            </a>
                            <a
                              href={getAssetUrl('/docs/Proposal_Template_2570.pdf')}
                              download="Proposal_Template_2570.pdf"
                              className="prep-download-link"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>ตัวอย่างแบบฟอร์มข้อเสนอโครงการ (.pdf)</span>
                            </a>
                            <a
                              href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf')}
                              download="KMUTNB_Innovation_Awards_2027_Guidelines.pdf"
                              className="prep-download-link"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>คู่มือและกติกาการประกวด 2570 (.pdf)</span>
                            </a>
                            <a
                              href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                              download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
                              className="prep-download-link"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
                            </a>
                          </div>
                        </div>

                        <div className="form-group">
                          <label htmlFor="submission-title-th" className="form-label">ชื่อผลงาน (ไทย) *</label>
                          <input
                            id="submission-title-th" type="text" required
                            aria-invalid={invalidFieldId === 'submission-title-th' ? 'true' : undefined}
                            className="form-input"
                            placeholder="เช่น เครื่องควบคุมและบันทึกผลการเชื่อมท่อ HDPE แบบ Butt Fusion"
                            value={subForm.titleTh}
                            onChange={e => {
                              if (subError) setSubError('');
                              if (invalidFieldId === 'submission-title-th') setInvalidFieldId('');
                              setSubForm({...subForm, titleTh: e.target.value});
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-title-en" className="form-label">ชื่อผลงาน (อังกฤษ)</label>
                          <input
                            id="submission-title-en" type="text"
                            className="form-input"
                            placeholder="e.g. Automatic HDPE Pipe Butt Fusion Welding Controller and Data Logger"
                            value={subForm.titleEn}
                            onChange={e => setSubForm({...subForm, titleEn: e.target.value})}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-category" className="form-label">หมวดหมู่ *</label>
                          <EditorialSelect
                            id="submission-category"
                            searchable
                            clearable={false}
                            ariaLabel="หมวดหมู่"
                            placeholder="เลือกหมวดหมู่ผลงาน..."
                            value={subForm.category}
                            onChange={val => setSubForm({ ...subForm, category: val })}
                            options={activeDomains.map(cat => ({
                              value: cat.code || cat.id,
                              label: formatCategoryOptionLabel(cat),
                              description: cat.summaryTh || cat.desc || '',
                              searchText: `${cat.nameTh || ''} ${cat.nameEn || ''}`,
                            }))}
                          />
                          {(() => {
                            const activeCategory = activeDomains.find(
                              d => d.id === subForm.category || d.code === subForm.category
                            );
                            if (!activeCategory) return null;
                            const previewExamples = Array.isArray(activeCategory.exampleWorks)
                              ? activeCategory.exampleWorks.slice(0, 3)
                              : [];
                            return (
                              <div className="submission-category-helper">
                                <p className="submission-category-helper-summary">
                                  {activeCategory.summaryTh || activeCategory.desc}
                                </p>
                                {previewExamples.length > 0 && (
                                  <div className="submission-category-helper-examples">
                                    <span className="submission-category-helper-label">ตัวอย่าง:</span>
                                    {previewExamples.map((ex, idx) => (
                                      <span key={idx} className="submission-category-helper-chip">
                                        {ex}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  className="submission-category-helper-btn"
                                  onClick={() => {
                                    setDomainModalFromSubmission(true);
                                    setDetailDomainModal(activeCategory);
                                  }}
                                >
                                  <span>ดูรายละเอียดและเกณฑ์หมวดนี้</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-level" className="form-label">ประเภทการแข่งขัน *</label>
                          <EditorialSelect
                            id="submission-level"
                            searchable
                            clearable={false}
                            ariaLabel="ประเภทการแข่งขัน"
                            placeholder="เลือกประเภทการแข่งขัน..."
                            value={subForm.educationLevel}
                            onChange={val => setSubForm({ ...subForm, educationLevel: val })}
                            options={[
                              ...dynamicLevels.map(lvl => {
                                const trophyShort = lvl.trophyShortTh || (lvl.isRoyalTrophy ? activeTopTrophyShort : 'ถ้วยรางวัล มจพ.');
                                return {
                                  value: lvl.code || lvl.id,
                                  label: lvl.nameTh,
                                  description: `ชิง${trophyShort}`,
                                };
                              }),
                              ...(subForm.educationLevel === 'higher_and_above' &&
                              !dynamicLevels.some(l => (l.code || l.id) === 'higher_and_above')
                                ? [{ value: 'higher_and_above', label: 'ระดับอุดมศึกษาและบุคคลทั่วไป (ข้อมูลเดิมปี 2569)' }]
                                : []),
                            ]}
                          />
                          {(() => {
                            const activeTier = dynamicLevels.find(l => (l.code || l.id) === subForm.educationLevel);
                            if (!activeTier) return null;
                            return (
                              <div className="submission-tier-helper">
                                {activeTier.eligible}
                                {activeTier.requiresPrototype !== false && (
                                  <> • <strong style={{ color: 'var(--kmutnb-vermilion)' }}>ต้องมีชิ้นงานต้นแบบ (Prototype) เป็น{'\u00A0'}ขั้นต่ำ</strong></>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-team" className="form-label">ชื่อทีม *</label>
                          <input
                            id="submission-team" type="text"
                            aria-invalid={invalidFieldId === 'submission-team' ? 'true' : undefined}
                            className="form-input"
                            placeholder="เช่น ทีมนวัตกรรม มจพ."
                            value={subForm.teamName}
                            onChange={e => {
                              if (invalidFieldId === 'submission-team') setInvalidFieldId('');
                              setSubForm({...subForm, teamName: e.target.value});
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-affiliation" className="form-label">สังกัด (คณะ / โรงเรียน / สถาบัน / หน่วยงาน) *</label>
                          <input
                            id="submission-affiliation" type="text"
                            aria-invalid={invalidFieldId === 'submission-affiliation' ? 'true' : undefined}
                            className="form-input"
                            placeholder="เช่น คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ"
                            value={subForm.affiliation || ''}
                            onChange={e => {
                              if (invalidFieldId === 'submission-affiliation') setInvalidFieldId('');
                              setSubForm({...subForm, affiliation: e.target.value});
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="submission-abstract" className="form-label">สรุปผลงานโดยย่อ (3–5 บรรทัด) *</label>
                          <textarea
                            id="submission-abstract" rows={4}
                            aria-invalid={invalidFieldId === 'submission-abstract' ? 'true' : undefined}
                            className="form-input"
                            placeholder="สรุปหลักการทำงาน ความคิดสร้างสรรค์ จุดเด่น และประโยชน์ของผลงานโดยสังเขป (ความยาว 3–5 บรรทัด ตรงตามแบบฟอร์มข้อเสนอโครงการ ส่วนที่ 2.4)"
                            value={subForm.abstractTh}
                            onChange={e => {
                              if (invalidFieldId === 'submission-abstract') setInvalidFieldId('');
                              setSubForm({...subForm, abstractTh: e.target.value});
                            }}
                          />
                        </div>

                        <div className="dossier-section-box screening-section-box">
                          <div style={{ marginBottom: '14px', paddingBottom: '10px', borderBottom: '1px solid var(--border-hairline)' }}>
                            <strong style={{ color: 'var(--ink-primary)', fontSize: '0.96rem', display: 'block' }}>
                              ข้อมูลคัดกรองผลงาน (ตรงตามแบบฟอร์ม .docx ส่วนที่ 2)
                            </strong>
                            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                              กรุณาเลือกข้อมูลให้ครบทั้ง 5 หัวข้อ เพื่อใช้คัดกรองความสอดคล้องและประกอบการพิจารณาของคณะกรรมการ
                            </span>
                          </div>

                          {/* 1. สถานะการพัฒนาผลงาน (2.3) */}
                          <div id="screening-group-dev" className="screening-group">
                            <span className="form-label">1. สถานะการพัฒนาผลงาน (ส่วนที่ 2.3) *</span>
                            <div className="screening-option-grid">
                              {DEVELOPMENT_STATUS_OPTIONS.map((opt) => {
                                const selected = subForm.developmentStatus === opt.value;
                                return (
                                  <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                    <input
                                      type="radio"
                                      name="developmentStatus"
                                      value={opt.value}
                                      checked={selected}
                                      className="screening-option-input"
                                      onChange={() =>
                                        setSubForm({
                                          ...subForm,
                                          developmentStatus: opt.value,
                                          developmentNote: opt.value === 'EXTENDED' ? (subForm.developmentNote || '') : ''
                                        })
                                      }
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                            {subForm.developmentStatus === 'EXTENDED' && (
                              <div className="screening-conditional-field">
                                <label htmlFor="submission-development-note" className="form-label">
                                  ส่วนที่ปรับปรุง / พัฒนาเพิ่มเติมจากผลงานเดิม *
                                </label>
                                <textarea
                                  id="submission-development-note"
                                  rows={2}
                                  className="form-input"
                                  placeholder="ระบุความแตกต่างและส่วนที่พัฒนาต่อยอดเพิ่มเติมอย่างชัดเจน..."
                                  value={subForm.developmentNote || ''}
                                  onChange={e => setSubForm({ ...subForm, developmentNote: e.target.value })}
                                />
                              </div>
                            )}
                          </div>

                          {/* 2. ประวัติการได้รับรางวัล (2.3) */}
                          <div id="screening-group-award" className="screening-group">
                            <span className="form-label">2. ประวัติการได้รับรางวัลของผลงาน (ส่วนที่ 2.3) *</span>
                            <div className="screening-option-grid">
                              {PRIOR_AWARD_OPTIONS.map((opt) => {
                                const selected = subForm.priorAwardStatus === opt.value;
                                return (
                                  <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                    <input
                                      type="radio"
                                      name="priorAwardStatus"
                                      value={opt.value}
                                      checked={selected}
                                      className="screening-option-input"
                                      onChange={() =>
                                        setSubForm({
                                          ...subForm,
                                          priorAwardStatus: opt.value,
                                          priorAwardDetail: opt.value === 'AWARDED' ? (subForm.priorAwardDetail || '') : ''
                                        })
                                      }
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                            {subForm.priorAwardStatus === 'AWARDED' && (
                              <div className="screening-conditional-field">
                                <label htmlFor="submission-prior-award-detail" className="form-label">
                                  ชื่อรางวัล / หน่วยงานผู้จัด / ปี พ.ศ. *
                                </label>
                                <textarea
                                  id="submission-prior-award-detail"
                                  rows={2}
                                  className="form-input"
                                  placeholder="เช่น รางวัลรองชนะเลิศอันดับ 2 การประกวดนวัตกรรมระดับภาค ปี 2568"
                                  value={subForm.priorAwardDetail || ''}
                                  onChange={e => setSubForm({ ...subForm, priorAwardDetail: e.target.value })}
                                />
                                <p className="screening-hint-note">
                                  หมายเหตุ: ผลงานที่ส่งประกวดต้องไม่เคยได้รับรางวัลชนะเลิศระดับชาติหรือนานาชาติที่มีข้อผูกพันห้ามนำมาเผยแพร่หรือประกวดซ้ำ
                                </p>
                              </div>
                            )}
                          </div>

                          {/* 3. ระดับความพร้อมของชิ้นงานต้นแบบ (2.8) */}
                          <div id="screening-group-proto" className="screening-group">
                            <span className="form-label">3. ระดับความพร้อมของชิ้นงานต้นแบบ (ส่วนที่ 2.8) *</span>
                            <div className="screening-option-grid is-single-col">
                              {PROTOTYPE_STAGE_OPTIONS.map((opt) => {
                                const selected = subForm.prototypeStage === opt.value;
                                return (
                                  <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                    <input
                                      type="radio"
                                      name="prototypeStage"
                                      value={opt.value}
                                      checked={selected}
                                      className="screening-option-input"
                                      onChange={() => setSubForm({ ...subForm, prototypeStage: opt.value })}
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          {/* 4. กลุ่มเป้าหมายผู้ใช้ประโยชน์ (2.10) */}
                          <div id="screening-group-target" className="screening-group">
                            <span className="form-label">4. กลุ่มเป้าหมายผู้ใช้ประโยชน์ (ส่วนที่ 2.10) * (เลือกได้มากกว่า 1 ข้อ)</span>
                            <div className="screening-option-grid">
                              {TARGET_USER_OPTIONS.map((opt) => {
                                const currentTargets = Array.isArray(subForm.targetUsers) ? subForm.targetUsers : [];
                                const selected = currentTargets.includes(opt.value);
                                return (
                                  <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                    <input
                                      type="checkbox"
                                      value={opt.value}
                                      checked={selected}
                                      className="screening-option-input"
                                      onChange={(e) => {
                                        const nextTargets = e.target.checked
                                          ? Array.from(new Set([...currentTargets, opt.value]))
                                          : currentTargets.filter((v) => v !== opt.value);
                                        setSubForm({
                                          ...subForm,
                                          targetUsers: nextTargets,
                                          targetUsersOther: nextTargets.includes('EDUCATION_OTHER')
                                            ? (subForm.targetUsersOther || '')
                                            : ''
                                        });
                                      }}
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                            {Array.isArray(subForm.targetUsers) && subForm.targetUsers.includes('EDUCATION_OTHER') && (
                              <div className="screening-conditional-field">
                                <label htmlFor="submission-target-users-other" className="form-label">
                                  ระบุกลุ่มเป้าหมายเพิ่มเติม (การศึกษา / อื่นๆ)
                                </label>
                                <input
                                  id="submission-target-users-other"
                                  type="text"
                                  className="form-input"
                                  placeholder="เช่น สถาบันการศึกษา โรงเรียนอาชีวศึกษา หรือกลุ่มผู้ใช้เฉพาะทาง"
                                  value={subForm.targetUsersOther || ''}
                                  onChange={e => setSubForm({ ...subForm, targetUsersOther: e.target.value })}
                                />
                              </div>
                            )}
                          </div>

                          {/* 5. สถานภาพทรัพย์สินทางปัญญา (2.13) */}
                          <div id="screening-group-ip" className="screening-group">
                            <span className="form-label">5. สถานภาพทรัพย์สินทางปัญญา (ส่วนที่ 2.13) *</span>
                            <div className="screening-option-grid">
                              {IP_STATUS_OPTIONS.map((opt) => {
                                const selected = subForm.ipStatus === opt.value;
                                return (
                                  <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                    <input
                                      type="radio"
                                      name="ipStatus"
                                      value={opt.value}
                                      checked={selected}
                                      className="screening-option-input"
                                      onChange={() => {
                                        const keepFiling = opt.value === 'PENDING' || opt.value === 'REGISTERED';
                                        setSubForm({
                                          ...subForm,
                                          ipStatus: opt.value,
                                          ipType: keepFiling ? (subForm.ipType || '') : '',
                                          ipApplicationNo: keepFiling ? (subForm.ipApplicationNo || '') : '',
                                          ipFilingDate: keepFiling ? (subForm.ipFilingDate || '') : ''
                                        });
                                      }}
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                            {(subForm.ipStatus === 'PENDING' || subForm.ipStatus === 'REGISTERED') && (
                              <div className="screening-conditional-field">
                                <span className="form-label">ประเภททรัพย์สินทางปัญญา *</span>
                                <div className="screening-option-grid" style={{ marginBottom: '12px' }}>
                                  {IP_TYPE_OPTIONS.map((opt) => {
                                    const selected = subForm.ipType === opt.value;
                                    return (
                                      <label key={opt.value} className={`screening-option-card ${selected ? 'is-selected' : ''}`}>
                                        <input
                                          type="radio"
                                          name="ipType"
                                          value={opt.value}
                                          checked={selected}
                                          className="screening-option-input"
                                          onChange={() => setSubForm({ ...subForm, ipType: opt.value })}
                                        />
                                        <span>{opt.label}</span>
                                      </label>
                                    );
                                  })}
                                </div>
                                <div className="form-grid-2 form-row-gap">
                                  <div className="form-group">
                                    <label htmlFor="submission-ip-app-no" className="form-label">เลขที่คำขอ / ทะเบียน (ถ้ามี)</label>
                                    <input
                                      id="submission-ip-app-no"
                                      type="text"
                                      className="form-input"
                                      placeholder="เช่น 2401001234"
                                      value={subForm.ipApplicationNo || ''}
                                      onChange={e => setSubForm({ ...subForm, ipApplicationNo: e.target.value })}
                                    />
                                  </div>
                                  <div className="form-group">
                                    <label htmlFor="submission-ip-filing-date" className="form-label">วันที่ยื่น / ออกให้ (ถ้ามี)</label>
                                    <input
                                      id="submission-ip-filing-date"
                                      type="text"
                                      className="form-input"
                                      placeholder="เช่น 15 ม.ค. 2569"
                                      value={subForm.ipFilingDate || ''}
                                      onChange={e => setSubForm({ ...subForm, ipFilingDate: e.target.value })}
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const err = validateSubmissionStep(subForm, 1, false);
                              if (err) {
                                setSubError(err);
                                focusFirstInvalidSubmissionField(1, err);
                                return;
                              }
                              setSubError('');
                              setInvalidFieldId('');
                              setSubmissionStep(2);
                            }}
                            className="btn-solid-primary"
                          >
                            <span>ถัดไป: สมาชิกและผู้ประสานงาน</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STEP 2: สมาชิกทีม อาจารย์ที่ปรึกษา และผู้ประสานงาน */}
                    {submissionStep === 2 && (
                      <div>
                        <div id="submission-members-box" className="dossier-section-box" style={{ marginBottom: '20px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border-hairline)', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <strong style={{ color: 'var(--ink-primary)', fontSize: '0.96rem', display: 'block' }}>สมาชิกทีม *</strong>
                              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                                สูงสุด {MAX_TEAM_MEMBERS} คน (ส่งเดี่ยวหรือทีม 3–5 คน)
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={(Array.isArray(subForm.members) ? subForm.members.length : 0) >= MAX_TEAM_MEMBERS}
                              onClick={() => {
                                const current = Array.isArray(subForm.members) ? subForm.members : [];
                                if (current.length >= MAX_TEAM_MEMBERS) return;
                                setSubForm({
                                  ...subForm,
                                  members: [...current, { fullName: '', role: 'สมาชิก', memberStatus: '', idCard: '' }]
                                });
                              }}
                              className="btn-outline-editorial"
                              style={{ padding: '7px 14px', fontSize: '0.82rem', minHeight: '44px' }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>
                                เพิ่มสมาชิกทีม ({Array.isArray(subForm.members) ? subForm.members.length : 1}/{MAX_TEAM_MEMBERS})
                              </span>
                            </button>
                          </div>

                          {(() => {
                            const membersList = Array.isArray(subForm.members) && subForm.members.length > 0
                              ? subForm.members
                              : [{ fullName: '', role: 'หัวหน้าทีม', memberStatus: '', idCard: '' }];
                            const isSingleMember = membersList.length <= 1;
                            const namedMembersCount = membersList.filter((m) =>
                              String(typeof m === 'string' ? m : m?.fullName || '').trim()
                            ).length;
                            const showTwoMemberWarning = membersList.length === 2 || namedMembersCount === 2;
                            return (
                              <>
                                <div className={`member-column-headers${isSingleMember ? ' is-single-member' : ''}`} aria-hidden="true">
                                  <span>ลำดับ</span>
                                  <span>ชื่อ-สกุล *</span>
                                  <span>บทบาทในทีม</span>
                                  <span>สถานภาพ *</span>
                                  {!isSingleMember && <span />}
                                </div>

                                {membersList.map((member, idx) => {
                                  const mObj = typeof member === 'string'
                                    ? { fullName: member, role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก', memberStatus: '', idCard: '' }
                                    : { memberStatus: '', ...member };
                                  const roleOptions = [
                                    { value: 'หัวหน้าทีม', label: 'หัวหน้าทีม' },
                                    { value: 'สมาชิก', label: 'สมาชิก' },
                                    ...(mObj.role === 'ที่ปรึกษา' ? [{ value: 'ที่ปรึกษา', label: 'ที่ปรึกษา (ข้อมูลเดิม)' }] : []),
                                  ];
                                  return (
                                    <div key={idx} className={`member-input-row${isSingleMember ? ' is-single-member' : ''}`}>
                                      <span className="member-index-badge">{idx + 1}.</span>
                                      <div className="member-field-cell">
                                        <span className="member-mobile-label">ชื่อ-สกุล *</span>
                                        <input
                                          type="text"
                                          aria-label={`ชื่อสมาชิกคนที่ ${idx + 1}`}
                                          className="form-input"
                                          placeholder={idx === 0 ? 'เช่น ผศ.ดร.สมชาย วิชาการ' : 'เช่น นางสาวมานี นวัตกรรม'}
                                          value={mObj.fullName}
                                          onChange={e => {
                                            const next = [...(Array.isArray(subForm.members) ? subForm.members : [])];
                                            next[idx] = { ...mObj, fullName: e.target.value };
                                            setSubForm({ ...subForm, members: next });
                                          }}
                                        />
                                      </div>
                                      <div className="member-field-cell">
                                        <span className="member-mobile-label">บทบาทในทีม</span>
                                        <EditorialSelect
                                          size="compact"
                                          ariaLabel={`บทบาทสมาชิกคนที่ ${idx + 1}`}
                                          value={mObj.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')}
                                          onChange={val => {
                                            const next = [...(Array.isArray(subForm.members) ? subForm.members : [])];
                                            next[idx] = { ...mObj, role: val };
                                            setSubForm({ ...subForm, members: next });
                                          }}
                                          options={roleOptions}
                                        />
                                      </div>
                                      <div className="member-field-cell">
                                        <span className="member-mobile-label">สถานภาพ *</span>
                                        <EditorialSelect
                                          size="compact"
                                          ariaLabel={`สถานภาพสมาชิกคนที่ ${idx + 1}`}
                                          placeholder="เลือกสถานภาพ..."
                                          value={mObj.memberStatus || ''}
                                          onChange={val => {
                                            const next = [...(Array.isArray(subForm.members) ? subForm.members : [])];
                                            next[idx] = { ...mObj, memberStatus: val };
                                            setSubForm({ ...subForm, members: next });
                                          }}
                                          options={MEMBER_STATUS_OPTIONS}
                                        />
                                      </div>
                                      {!isSingleMember && (
                                        <button
                                          type="button"
                                          aria-label={`ลบสมาชิกคนที่ ${idx + 1}`}
                                          onClick={() => {
                                            const next = subForm.members.filter((_, i) => i !== idx);
                                            setSubForm({ ...subForm, members: next });
                                          }}
                                          className="member-remove-btn"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}

                                {showTwoMemberWarning && (
                                  <div className="team-size-warning-banner" role="status">
                                    <TriangleAlert className="w-4 h-4 shrink-0" style={{ marginTop: '2px' }} />
                                    <span>
                                      หมายเหตุ: กติการะบุส่งผลงานแบบเดี่ยวหรือทีม 3–5 คน ระบบยังคงอนุญาตให้ส่งข้อมูลได้ แต่เจ้าหน้าที่จะตรวจสอบเงื่อนไขจำนวนสมาชิกในรอบคัดกรอง
                                    </span>
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        {/* อาจารย์ที่ปรึกษา */}
                        <div className="dossier-section-box" style={{ marginBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border-hairline)', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                              <strong style={{ color: 'var(--ink-primary)', fontSize: '0.96rem', display: 'block' }}>
                                อาจารย์ที่ปรึกษา{' '}
                                <span style={{ color: subForm.educationLevel === 'below_higher' ? 'var(--kmutnb-vermilion)' : 'var(--ink-muted)', fontWeight: 600, fontSize: '0.84rem' }}>
                                  {subForm.educationLevel === 'below_higher'
                                    ? '(บังคับสำหรับประเภทต่ำกว่าอุดมศึกษา)'
                                    : '(ถ้ามี)'}
                                </span>
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                                ใช้สำหรับการประสานงานและรับรองผลงาน (ข้อมูลเบอร์โทรและอีเมลจะถูกปกปิดในหน้าสถานะสาธารณะตาม PDPA)
                              </span>
                            </div>
                          </div>
                          <div className="form-grid-2 form-row-gap">
                            <div className="form-group">
                              <label htmlFor="submission-advisor-name" className="form-label">
                                ชื่อ-สกุล {subForm.educationLevel === 'below_higher' ? '*' : ''}
                              </label>
                              <input
                                id="submission-advisor-name"
                                type="text"
                                aria-invalid={invalidFieldId === 'submission-advisor-name' ? 'true' : undefined}
                                className="form-input"
                                placeholder="เช่น ผศ.ดร.สมชาย วิชาการ"
                                value={subForm.advisorName || ''}
                                onChange={e => setSubForm({ ...subForm, advisorName: e.target.value })}
                              />
                            </div>
                            <div className="form-group">
                              <label htmlFor="submission-advisor-affiliation" className="form-label">
                                สังกัด (คณะ / สถานศึกษา) {subForm.educationLevel === 'below_higher' ? '*' : ''}
                              </label>
                              <input
                                id="submission-advisor-affiliation"
                                type="text"
                                aria-invalid={invalidFieldId === 'submission-advisor-affiliation' ? 'true' : undefined}
                                className="form-input"
                                placeholder="เช่น โรงเรียนเตรียมวิศวกรรมศาสตร์ ไทย-เยอรมัน"
                                value={subForm.advisorAffiliation || ''}
                                onChange={e => setSubForm({ ...subForm, advisorAffiliation: e.target.value })}
                              />
                            </div>
                            <div className="form-group">
                              <label htmlFor="submission-advisor-phone" className="form-label">
                                หมายเลขโทรศัพท์มือถือ {subForm.educationLevel === 'below_higher' ? '*' : ''}
                              </label>
                              <input
                                id="submission-advisor-phone"
                                type="tel"
                                aria-invalid={invalidFieldId === 'submission-advisor-phone' ? 'true' : undefined}
                                className="form-input"
                                placeholder="081-234-5678"
                                value={subForm.advisorPhone || ''}
                                onChange={e => setSubForm({ ...subForm, advisorPhone: e.target.value })}
                              />
                            </div>
                            <div className="form-group">
                              <label htmlFor="submission-advisor-email" className="form-label">
                                อีเมล {subForm.educationLevel === 'below_higher' ? '*' : ''}
                              </label>
                              <input
                                id="submission-advisor-email"
                                type="email"
                                aria-invalid={invalidFieldId === 'submission-advisor-email' ? 'true' : undefined}
                                className="form-input"
                                placeholder="advisor@school.ac.th"
                                value={subForm.advisorEmail || ''}
                                onChange={e => setSubForm({ ...subForm, advisorEmail: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        {/* ผู้ประสานงานหลัก */}
                        <div className="dossier-section-box" style={{ marginBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border-hairline)', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <strong style={{ color: 'var(--ink-primary)', fontSize: '0.96rem', display: 'block' }}>ผู้ประสานงานหลัก *</strong>
                              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>ผู้รับการติดต่อหลักเกี่ยวกับผลการคัดเลือกและกำหนดการนำเสนอ</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const firstMember = Array.isArray(subForm.members) && subForm.members[0]
                                  ? (typeof subForm.members[0] === 'string' ? { fullName: subForm.members[0], idCard: '' } : subForm.members[0])
                                  : { fullName: '', idCard: '' };
                                setSubForm({
                                  ...subForm,
                                  primaryCoordinator: {
                                    ...subForm.primaryCoordinator,
                                    name: firstMember.fullName || user?.fullName || '',
                                    idCard: subForm.primaryCoordinator?.idCard || firstMember.idCard || '',
                                    phone: subForm.primaryCoordinator?.phone || user?.phone || '',
                                    email: subForm.primaryCoordinator?.email || user?.email || ''
                                  }
                                });
                              }}
                              className="btn-outline-editorial"
                              style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                            >
                              ใช้ข้อมูลเดียวกับหัวหน้าทีม
                            </button>
                          </div>
                          <div className="form-group">
                            <label htmlFor="primary-coord-name" className="form-label">ชื่อ-นามสกุล *</label>
                            <input
                              id="primary-coord-name"
                              type="text"
                              aria-invalid={invalidFieldId === 'primary-coord-name' ? 'true' : undefined}
                              className="form-input"
                              placeholder="เช่น ผศ.ดร.สมชาย วิชาการ"
                              value={subForm.primaryCoordinator?.name || ''}
                              onChange={e => setSubForm({
                                ...subForm,
                                primaryCoordinator: { ...(subForm.primaryCoordinator || {}), name: e.target.value }
                              })}
                            />
                          </div>
                          <div className="form-grid-weighted">
                            <div className="form-group">
                              <label htmlFor="primary-coord-email" className="form-label">อีเมล *</label>
                              <input
                                id="primary-coord-email"
                                type="email"
                                aria-invalid={invalidFieldId === 'primary-coord-email' ? 'true' : undefined}
                                className="form-input"
                                placeholder="example@kmutnb.ac.th"
                                value={subForm.primaryCoordinator?.email || ''}
                                onChange={e => setSubForm({
                                  ...subForm,
                                  primaryCoordinator: { ...(subForm.primaryCoordinator || {}), email: e.target.value }
                                })}
                              />
                            </div>
                            <div className="form-group">
                              <label htmlFor="primary-coord-phone" className="form-label">โทรศัพท์ *</label>
                              <input
                                id="primary-coord-phone"
                                type="tel"
                                aria-invalid={invalidFieldId === 'primary-coord-phone' ? 'true' : undefined}
                                className="form-input"
                                placeholder="02-555-2000"
                                value={subForm.primaryCoordinator?.phone || ''}
                                onChange={e => setSubForm({
                                  ...subForm,
                                  primaryCoordinator: { ...(subForm.primaryCoordinator || {}), phone: e.target.value }
                                })}
                              />
                            </div>
                          </div>
                        </div>

                        {/* ผู้ประสานงานรอง (Collapsible unless already filled) */}
                        {(() => {
                          const sec = subForm.secondaryCoordinator || {};
                          const hasSecondaryData = Boolean(sec.name || sec.idCard || sec.phone || sec.email);
                          const isSecondaryExpanded = showSecondaryCoord || hasSecondaryData;
                          if (!isSecondaryExpanded) {
                            return (
                              <div style={{ marginBottom: '18px' }}>
                                <button
                                  type="button"
                                  onClick={() => setShowSecondaryCoord(true)}
                                  className="btn-outline-editorial"
                                  style={{ width: '100%' }}
                                >
                                  <Plus className="w-4 h-4" />
                                  <span>เพิ่มผู้ประสานงานสำรอง (ถ้ามี)</span>
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div className="dossier-section-box" style={{ marginBottom: '20px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border-hairline)', gap: '10px' }}>
                                <div>
                                  <strong style={{ color: 'var(--ink-primary)', fontSize: '0.94rem', display: 'block' }}>
                                    ผู้ประสานงานรอง (สำรองติดต่อ - ถ้ามี)
                                  </strong>
                                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>ผู้รับการติดต่อสำรองกรณีไม่สามารถติดต่อผู้ประสานงานหลักได้</span>
                                </div>
                                {!hasSecondaryData && (
                                  <button
                                    type="button"
                                    onClick={() => setShowSecondaryCoord(false)}
                                    className="btn-outline-editorial"
                                    style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                                  >
                                    ซ่อน
                                  </button>
                                )}
                              </div>
                              <div className="form-group">
                                <label htmlFor="secondary-coord-name" className="form-label">ชื่อ-นามสกุล</label>
                                <input
                                  id="secondary-coord-name"
                                  type="text"
                                  className="form-input"
                                  placeholder="ชื่อ-นามสกุล ผู้ประสานงานรอง"
                                  value={sec.name || ''}
                                  onChange={e => setSubForm({
                                    ...subForm,
                                    secondaryCoordinator: { ...sec, name: e.target.value }
                                  })}
                                />
                              </div>
                              <div className="form-grid-weighted">
                                <div className="form-group">
                                  <label htmlFor="secondary-coord-email" className="form-label">อีเมล</label>
                                  <input
                                    id="secondary-coord-email"
                                    type="email"
                                    className="form-input"
                                    placeholder="team.backup@kmutnb.ac.th"
                                    value={sec.email || ''}
                                    onChange={e => setSubForm({
                                      ...subForm,
                                      secondaryCoordinator: { ...sec, email: e.target.value }
                                    })}
                                  />
                                </div>
                                <div className="form-group">
                                  <label htmlFor="secondary-coord-phone" className="form-label">โทรศัพท์</label>
                                  <input
                                    id="secondary-coord-phone"
                                    type="tel"
                                    className="form-input"
                                    placeholder="02-555-2001"
                                    value={sec.phone || ''}
                                    onChange={e => setSubForm({
                                      ...subForm,
                                      secondaryCoordinator: { ...sec, phone: e.target.value }
                                    })}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '18px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => setSubmissionStep(1)} className="btn-outline-editorial">
                            <ArrowLeft className="w-4 h-4" />
                            <span>ย้อนกลับ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const err = validateSubmissionStep(subForm, 2, false);
                              if (err) {
                                setSubError(err);
                                focusFirstInvalidSubmissionField(2, err);
                                return;
                              }
                              setSubError('');
                              setInvalidFieldId('');
                              setSubmissionStep(3);
                            }}
                            className="btn-solid-primary"
                          >
                            <span>ถัดไป: แนบไฟล์ประกอบผลงาน</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STEP 3: ไฟล์ประกอบผลงาน */}
                    {submissionStep === 3 && (
                      <div>
                        <ArtifactUploadField
                          slot="proposal"
                          id="submission-document-url"
                          label="1. ไฟล์ PDF แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรม *"
                          badgeText="(จำเป็น)"
                          badgeColor="var(--kmutnb-vermilion)"
                          value={subForm.proposalPdfUrl || subForm.documentUrl || ''}
                          onChange={(url) =>
                            setSubForm({ ...subForm, proposalPdfUrl: url, documentUrl: url })
                          }
                          apiBase={API_BASE}
                          authToken={authToken}
                          year={String(activeCompetitionYear || '2570')}
                          resolveUrl={getAssetUrl}
                        >
                          <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                            <a
                              href={getAssetUrl('/docs/Proposal_Template_2570.docx')}
                              download="Proposal_Template_2570.docx"
                              className="prep-download-link"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>ยังไม่มีแบบฟอร์ม? ดาวน์โหลดแบบฟอร์มข้อเสนอโครงการ (.docx)</span>
                            </a>
                            <a
                              href={getAssetUrl('/docs/Proposal_Template_2570.pdf')}
                              download="Proposal_Template_2570.pdf"
                              className="prep-download-link"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>ตัวอย่างแบบฟอร์ม (.pdf)</span>
                            </a>
                            <a
                              href={getAssetUrl('/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf')}
                              download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
                              className="prep-download-link"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
                            </a>
                          </div>
                        </ArtifactUploadField>

                        <ArtifactUploadField
                          slot="video"
                          id="submission-video"
                          label="2. คลิป VDO นำเสนอผลงาน (ความยาว 2 - 3 นาที) *"
                          badgeText="(จำเป็น)"
                          badgeColor="var(--kmutnb-vermilion)"
                          value={subForm.videoUrl || ''}
                          onChange={(url) => setSubForm({ ...subForm, videoUrl: url })}
                          apiBase={API_BASE}
                          authToken={authToken}
                          year={String(activeCompetitionYear || '2570')}
                          resolveUrl={getAssetUrl}
                        />

                        <ArtifactUploadField
                          slot="image"
                          id="submission-cover-image"
                          label="3. Image (รูปภาพผลงาน / ชิ้นงานต้นแบบ) *"
                          badgeText="(จำเป็น)"
                          badgeColor="var(--kmutnb-vermilion)"
                          value={subForm.coverImage || ''}
                          onChange={(url) => setSubForm({ ...subForm, coverImage: url })}
                          apiBase={API_BASE}
                          authToken={authToken}
                          year={String(activeCompetitionYear || '2570')}
                          resolveUrl={getAssetUrl}
                        />

                        {(subForm.round1Status === 'PASSED' ||
                          ['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(subForm.status) ||
                          Boolean(subForm.posterUrl) ||
                          Boolean(subForm.presentationUrl)) && (
                          <>
                            <ArtifactUploadField
                              slot="poster"
                              id="submission-poster-url"
                              label="4. Poster (โปสเตอร์นำเสนอผลงาน รอบที่ 2)"
                              badgeText="(สำหรับผู้ผ่านเข้ารอบที่ 1)"
                              badgeColor="var(--honor-gold)"
                              value={subForm.posterUrl || ''}
                              onChange={(url) => setSubForm({ ...subForm, posterUrl: url })}
                              apiBase={API_BASE}
                              authToken={authToken}
                              year={String(activeCompetitionYear || '2570')}
                              resolveUrl={getAssetUrl}
                            />

                            <ArtifactUploadField
                              slot="presentation"
                              id="submission-presentation-url"
                              label="5. Presentation (สไลด์นำเสนอ PDF/PPT)"
                              badgeText="(สำหรับรอบนำเสนอ)"
                              badgeColor="var(--honor-gold)"
                              value={subForm.presentationUrl || ''}
                              onChange={(url) => setSubForm({ ...subForm, presentationUrl: url })}
                              apiBase={API_BASE}
                              authToken={authToken}
                              year={String(activeCompetitionYear || '2570')}
                              resolveUrl={getAssetUrl}
                            />
                          </>
                        )}

                        {/* 3-Point Declarations Card (ตามส่วนที่ 3 ของแบบฟอร์ม .docx) */}
                        <div className="dossier-section-box declarations-box">
                          <div style={{ paddingBottom: '8px', borderBottom: '1px solid var(--border-hairline)' }}>
                            <strong style={{ color: 'var(--ink-primary)', fontSize: '0.95rem', display: 'block' }}>
                              คำรับรองและข้อตกลงการส่งผลงาน (3 ข้อ) *
                            </strong>
                            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                              จำเป็นต้องติ๊กยืนยันครบทุกข้อเมื่อกดส่งผลงานฉบับสมบูรณ์ (สามารถกดบันทึกแบบร่างไว้ก่อนได้โดยยังไม่ติ๊ก)
                            </span>
                          </div>

                          {selectedTierRequiresPrototype && (
                            <div className={`prototype-confirm-card ${subForm.hasPrototypeConfirmed ? 'is-checked' : ''}`}>
                              <label htmlFor="submission-prototype-confirmed" className="prototype-confirm-label">
                                <input
                                  id="submission-prototype-confirmed"
                                  type="checkbox"
                                  className="prototype-confirm-checkbox"
                                  checked={Boolean(subForm.hasPrototypeConfirmed)}
                                  onChange={(e) => {
                                    if (subError) setSubError('');
                                    setSubForm({ ...subForm, hasPrototypeConfirmed: e.target.checked });
                                  }}
                                />
                                <span>
                                  <strong>
                                    1. ข้าพเจ้ายืนยันว่าผลงานที่ส่งเข้าประกวดมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำที่สามารถสาธิตการทำงานหรือผลการทดสอบได้จริง ไม่ใช่เพียงแนวคิด (Idea) *
                                  </strong>
                                </span>
                              </label>
                            </div>
                          )}

                          <div className={`prototype-confirm-card ${subForm.ipOriginalityConfirmed ? 'is-checked' : ''}`}>
                            <label htmlFor="submission-ip-originality-confirmed" className="prototype-confirm-label">
                              <input
                                id="submission-ip-originality-confirmed"
                                type="checkbox"
                                className="prototype-confirm-checkbox"
                                checked={Boolean(subForm.ipOriginalityConfirmed)}
                                onChange={(e) => {
                                  if (subError) setSubError('');
                                  setSubForm({ ...subForm, ipOriginalityConfirmed: e.target.checked });
                                }}
                              />
                              <span>
                                <strong>
                                  {selectedTierRequiresPrototype ? '2.' : '1.'} ข้าพเจ้ารับรองว่าผลงานเป็นผลงานที่พัฒนาขึ้นเอง ไม่ละเมิดทรัพย์สินทางปัญญาของผู้อื่น ไม่เคยได้รับรางวัลชนะเลิศระดับชาติหรือนานาชาติที่มีข้อผูกพันห้ามเผยแพร่ และยินยอมให้คณะกรรมการตัดสิทธิ์/เรียกคืนรางวัลภายใน 1 ปี หากตรวจพบการลอกเลียนแบบ *
                                </strong>
                              </span>
                            </label>
                          </div>

                          <div className={`prototype-confirm-card ${subForm.publicationConsentConfirmed ? 'is-checked' : ''}`}>
                            <label htmlFor="submission-publication-consent-confirmed" className="prototype-confirm-label">
                              <input
                                id="submission-publication-consent-confirmed"
                                type="checkbox"
                                className="prototype-confirm-checkbox"
                                checked={Boolean(subForm.publicationConsentConfirmed)}
                                onChange={(e) => {
                                  if (subError) setSubError('');
                                  setSubForm({ ...subForm, publicationConsentConfirmed: e.target.checked });
                                }}
                              />
                              <span>
                                <strong>
                                  {selectedTierRequiresPrototype ? '3.' : '2.'} ข้าพเจ้ายินยอมให้มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ (มจพ.) เผยแพร่บทคัดย่อ ภาพถ่าย วิดีโอ และข้อมูลผลงาน เพื่อประโยชน์ทางวิชาการและการประชาสัมพันธ์โครงการ *
                                </strong>
                              </span>
                            </label>
                          </div>
                        </div>

                        <div style={{ marginBottom: '12px' }}>
                          <button
                            type="button"
                            onClick={() => setSubmissionStep(2)}
                            className="btn-outline-editorial"
                            style={{ minHeight: '44px', padding: '6px 14px', fontSize: '0.82rem' }}
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>ย้อนกลับไปแก้ไขข้อมูลสมาชิกและผู้ประสานงาน</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {(() => {
                      const isEditingSubmitted = Boolean(
                        subForm.id &&
                          mySubmissions.some((p) => p.id === subForm.id && p.status === 'SUBMITTED')
                      );
                      return (
                        <div style={{ display: 'flex', gap: '12px', marginTop: '20px', borderTop: '1px solid var(--border-hairline)', paddingTop: '16px', flexWrap: 'wrap' }}>
                          {(!isEditingSubmitted || user?.role === 'ADMIN') && (
                            <button
                              type="button"
                              disabled={submissionLoading || (deadlinePassed && user?.role !== 'ADMIN')}
                              onClick={() => handleSubmission(true)}
                              className="btn-outline-editorial"
                              style={{ flex: '1 1 200px' }}
                            >
                              <Save className="w-4 h-4" />
                              <span>{submissionLoading ? 'กำลังบันทึก...' : 'บันทึกแบบร่าง'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={submissionLoading || ((isRegistrationExpired || deadlinePassed) && user?.role !== 'ADMIN')}
                            onClick={() => handleSubmission(false)}
                            className="btn-solid-primary"
                            style={{ flex: '1 1 200px' }}
                          >
                            <Send className="w-4 h-4" />
                            <span>
                              {submissionLoading
                                ? 'กำลังส่ง...'
                                : isEditingSubmitted
                                  ? 'บันทึกการแก้ไขผลงาน'
                                  : 'ส่งผลงานฉบับสมบูรณ์'}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                  </fieldset>
                )}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 2: STATUS CHECK & OFFICIAL SUBMISSION DOSSIER --- */}
      {showStatusModal && (
        <div className="modal-overlay">
          <div className="modal-box" role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby="status-modal-title" style={{ maxWidth: '820px' }}>
            <div className="modal-header-bar">
              <div className="modal-header-main">
                <h2 id="status-modal-title" style={{ fontSize: '1.35rem', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Search className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>ตรวจสอบสถานะและรายละเอียดผลงาน</span>
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', margin: 0 }}>
                  กรอกรหัสผลงานเพื่อดูรายละเอียดใบสมัคร สถานะการเข้ารอบ และไฟล์ประกอบผลงาน
                </p>
              </div>
              <button aria-label="ปิดหน้าต่างตรวจสอบสถานะ" className="modal-close-btn" onClick={() => setShowStatusModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="modal-scroll-body">

            <form onSubmit={handleStatusCheck} noValidate className="status-search-form">
              <label htmlFor="status-search" className="sr-only">รหัสติดตามผลงาน</label>
              <input
                id="status-search" type="text"
                className="form-input"
                style={{ textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}
                placeholder="KMUTNB-XXXX-XXXX"
                value={trackingSearch}
                onChange={e => setTrackingSearch(e.target.value)}
              />
              <button type="submit" className="btn-solid-primary">
                <span>ค้นหา</span>
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '16px', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--ink-muted)' }}>ตัวอย่างรหัสผลงานปี 2569:</span>
              {['KMUTNB-2569-0001', 'KMUTNB-2569-0002'].map(sampleCode => (
                <button
                  key={sampleCode}
                  type="button"
                  onClick={() => {
                    setTrackingSearch(sampleCode);
                    executeStatusSearch(sampleCode);
                  }}
                  className="btn-outline-editorial"
                  style={{
                    minHeight: '44px',
                    padding: '4px 14px',
                    borderRadius: '999px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.78rem'
                  }}
                >
                  {sampleCode}
                </button>
              ))}
            </div>

            {statusLoading && (
              <div role="status" aria-live="polite" style={{ textAlign: 'center', color: 'var(--kmutnb-vermilion)', fontSize: '0.9rem', padding: '16px' }}>
                กำลังค้นหาข้อมูล...
              </div>
            )}

            {statusError && (
              <div role="alert" aria-live="assertive" className="editorial-alert-error" style={{ textAlign: 'center' }}>
                {statusError}
              </div>
            )}

            {statusResult && (
              <div className="dossier-card">
                <div className="dossier-header">
                  <div>
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', display: 'block' }}>รายละเอียดผลงาน</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '2px' }}>
                      <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.1rem', color: 'var(--kmutnb-vermilion)', display: 'inline-flex', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ whiteSpace: 'nowrap' }}>รหัสผลงาน:</span>
                        <span style={{ whiteSpace: 'nowrap' }}>{statusResult.trackingCode}</span>
                      </strong>
                      {(() => {
                        const statusMeta = getSubmissionStatusMeta(statusResult.status);
                        const badgeColors =
                          statusMeta.tone === 'danger'
                            ? { background: 'var(--status-error-bg)', color: 'var(--status-error-ink)', borderColor: 'var(--status-error-border)' }
                            : statusMeta.tone === 'success'
                            ? { background: 'var(--status-success-bg)', color: 'var(--status-success-ink)', borderColor: 'var(--status-success-border)' }
                            : statusMeta.tone === 'warn'
                            ? { background: 'var(--status-warn-bg)', color: 'var(--status-warn-ink)', borderColor: 'var(--status-warn-border)' }
                            : statusMeta.tone === 'honor'
                            ? { background: 'var(--status-warn-bg)', color: 'var(--honor-gold)', borderColor: 'var(--status-warn-border)' }
                            : {};
                        return (
                          <span className="badge-category" style={{ fontFamily: 'var(--font-th-display)', ...badgeColors }}>
                            {statusMeta.label}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                    <strong>วันที่สมัคร:</strong> {statusResult.submittedAt}
                  </div>
                </div>

                <div className="dossier-grid" style={{ marginBottom: '14px' }}>
                  <div className="dossier-field">
                    <span className="dossier-label">ชื่อทีม</span>
                    <strong className="dossier-value">{statusResult.teamName}</strong>
                  </div>
                  <div className="dossier-field">
                    <span className="dossier-label">ประเภทการแข่งขัน</span>
                    <strong className="dossier-value">{statusResult.educationLevelNameTh}</strong>
                  </div>
                  <div className="dossier-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="dossier-label">หมวดหมู่</span>
                    <strong className="dossier-value">{statusResult.categoryNameTh}</strong>
                  </div>
                  <div className="dossier-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="dossier-label">สังกัด</span>
                    <strong className="dossier-value">{statusResult.affiliation}</strong>
                  </div>
                  <div className="dossier-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="dossier-label">ชื่อผลงาน (ไทย)</span>
                    <strong className="dossier-value" style={{ fontSize: '1rem' }}>{statusResult.titleTh}</strong>
                  </div>
                  {statusResult.titleEn && (
                    <div className="dossier-field" style={{ gridColumn: '1 / -1' }}>
                      <span className="dossier-label">ชื่อผลงาน (อังกฤษ)</span>
                      <strong className="dossier-value" style={{ color: 'var(--kmutnb-vermilion)' }}>{statusResult.titleEn}</strong>
                    </div>
                  )}
                  <div className="dossier-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="dossier-label">สรุปผลงานโดยย่อ</span>
                    <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: '4px', lineHeight: 1.65 }}>
                      {statusResult.abstractTh}
                    </p>
                  </div>
                </div>

                {(() => {
                  const statusBadges = getScreeningSummaryBadges(statusResult);
                  if (statusBadges.length === 0) return null;
                  return (
                    <div className="dossier-section-box" style={{ marginBottom: '14px' }}>
                      <strong style={{ color: 'var(--ink-primary)', fontSize: '0.9rem', display: 'block', marginBottom: '6px' }}>
                        สรุปข้อมูลคัดกรองผลงาน
                      </strong>
                      <div className="screening-chips-row" style={{ marginTop: 0 }}>
                        {statusBadges.map((b, i) => (
                          <span
                            key={i}
                            className={`screening-chip is-${b.tone || 'neutral'}`}
                            title={b.detail || b.label}
                          >
                            {b.label}{b.detail && b.tone === 'warning' ? `: ${b.detail}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* สมาชิกทีม */}
                <div className="dossier-section-box" style={{ marginBottom: '14px' }}>
                  <strong style={{ color: 'var(--ink-primary)', fontSize: '0.9rem', display: 'block', marginBottom: '8px' }}>สมาชิกทีม</strong>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {(statusResult.memberDetails || []).map((m, idx) => (
                      <div key={idx} style={{ fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-surface)', border: '1px solid var(--border-hairline)' }}>
                        <span>
                          <strong>{idx + 1}. ชื่อ:</strong> {m.fullName} {m.role ? `(${m.role})` : ''}
                          {m.memberStatus && MEMBER_STATUS_LABELS_TH[m.memberStatus] && (
                            <span className="member-status-pill">
                              {MEMBER_STATUS_LABELS_TH[m.memberStatus]}
                            </span>
                          )}
                        </span>
                        {m.idCard && (
                          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-muted)' }}>
                            เลขบัตรประชาชน / พาสปอร์ต: {m.idCard}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* อาจารย์ที่ปรึกษา (เมื่อมีข้อมูล) */}
                {(statusResult.advisor?.name ||
                  statusResult.advisorName ||
                  statusResult.advisor?.affiliation ||
                  statusResult.advisorAffiliation) && (
                  <div className="dossier-section-box" style={{ marginBottom: '14px' }}>
                    <strong style={{ color: 'var(--ink-primary)', fontSize: '0.88rem', display: 'block', marginBottom: '6px' }}>
                      อาจารย์ที่ปรึกษา
                    </strong>
                    <div style={{ fontSize: '0.84rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                      <div><strong>ชื่อ:</strong> {statusResult.advisor?.name || statusResult.advisorName || '-'}</div>
                      {(statusResult.advisor?.affiliation || statusResult.advisorAffiliation) && (
                        <div><strong>สังกัด:</strong> {statusResult.advisor?.affiliation || statusResult.advisorAffiliation}</div>
                      )}
                      {(statusResult.advisor?.phone || statusResult.advisorPhone) && (
                        <div><strong>โทร:</strong> {statusResult.advisor?.phone || statusResult.advisorPhone}</div>
                      )}
                      {(statusResult.advisor?.email || statusResult.advisorEmail) && (
                        <div><strong>อีเมล:</strong> {statusResult.advisor?.email || statusResult.advisorEmail}</div>
                      )}
                    </div>
                  </div>
                )}

                {/* ผู้ประสานงานหลัก & ผู้ประสานงานรอง */}
                <div className="responsive-two-col-grid" style={{ gap: '12px', marginBottom: '14px' }}>
                  <div className="dossier-section-box">
                    <strong style={{ color: 'var(--kmutnb-vermilion)', fontSize: '0.88rem', display: 'block', marginBottom: '6px' }}>ผู้ประสานงานหลัก</strong>
                    <div style={{ fontSize: '0.84rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                      <div><strong>ชื่อ:</strong> {statusResult.primaryCoordinator?.name || '-'}</div>
                      {statusResult.primaryCoordinator?.idCard && (
                        <div><strong>เลขบัตรประชาชน / พาสปอร์ต:</strong> <span style={{ fontFamily: 'var(--font-mono)' }}>{statusResult.primaryCoordinator.idCard}</span></div>
                      )}
                      <div><strong>โทร:</strong> {statusResult.primaryCoordinator?.phone || '-'}</div>
                      <div><strong>อีเมล:</strong> {statusResult.primaryCoordinator?.email || '-'}</div>
                    </div>
                  </div>
                  <div className="dossier-section-box">
                    <strong style={{ color: 'var(--ink-primary)', fontSize: '0.88rem', display: 'block', marginBottom: '6px' }}>ผู้ประสานงานรอง</strong>
                    {statusResult.secondaryCoordinator?.name ? (
                      <div style={{ fontSize: '0.84rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                        <div><strong>ชื่อ:</strong> {statusResult.secondaryCoordinator.name}</div>
                        {statusResult.secondaryCoordinator.idCard && (
                          <div><strong>เลขบัตรประชาชน / พาสปอร์ต:</strong> <span style={{ fontFamily: 'var(--font-mono)' }}>{statusResult.secondaryCoordinator.idCard}</span></div>
                        )}
                        <div><strong>โทร:</strong> {statusResult.secondaryCoordinator.phone || '-'}</div>
                        <div><strong>อีเมล:</strong> {statusResult.secondaryCoordinator.email || '-'}</div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>ไม่ได้ระบุผู้ประสานงานรอง</div>
                    )}
                  </div>
                </div>

                {/* ผลการคัดเลือกรายรอบ */}
                <div className="dossier-rounds-box" style={{ marginBottom: '14px' }}>
                  {[
                    { label: 'ผ่านเข้ารอบที่ 1 (รอบคัดเลือกเอกสาร)', status: statusResult.rounds?.round1?.status },
                    { label: 'ผ่านเข้ารอบที่ 2 (รอบการประกวดออนไลน์)', status: statusResult.rounds?.round2?.status },
                    { label: 'ผ่านเข้ารอบที่ 3 (รอบตัดสิน)', status: statusResult.rounds?.round3?.status },
                  ].map((r, idx) => (
                    <div key={idx} className="dossier-round-row">
                      <span>{r.label}</span>
                      <strong
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          color:
                            r.status === 'PASSED'
                              ? 'var(--status-success-ink)'
                              : r.status === 'FAILED'
                              ? 'var(--status-error-ink)'
                              : 'var(--ink-muted)'
                        }}
                      >
                        {r.status === 'PASSED' && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                        {r.status === 'FAILED' && <TriangleAlert className="w-4 h-4" aria-hidden="true" />}
                        <span>
                          {r.status === 'PASSED' ? 'ผ่าน' : r.status === 'FAILED' ? 'ไม่ผ่านการคัดเลือก' : 'รอประกาศผล'}
                        </span>
                      </strong>
                    </div>
                  ))}
                  <div className="dossier-round-row">
                    <span>ผลลัพธ์การแข่งขันรอบ 3</span>
                    <strong style={{ color: 'var(--honor-gold)' }}>
                      {statusResult.rounds?.round3?.result || 'รอประกาศผล'}
                    </strong>
                  </div>
                </div>

                {/* ไฟล์ประกอบผลงาน */}
                <div className="dossier-section-box" style={{ marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                    <strong style={{ color: 'var(--ink-primary)', fontSize: '0.9rem' }}>ไฟล์ประกอบผลงาน (5 รายการ)</strong>
                    {user && (statusResult.canEditArtifacts || statusResult.userId === user.id || user.role === 'ADMIN') ? (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() =>
                            openPrintableSubmissionReceipt(statusResult, {
                              year: statusResult.year || activeCompetitionYear,
                              onBlocked: () => showShareToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัปเพื่อพิมพ์ใบยืนยัน')
                            })
                          }
                          className="btn-outline-editorial"
                          style={{ padding: '5px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>พิมพ์ / บันทึกใบยืนยันการสมัคร (PDF)</span>
                        </button>
                        {canEditSubmissionRecord(statusResult) && (
                          <button
                            type="button"
                            onClick={() => {
                              const hydrated = hydrateSubmissionFormFromServer(statusResult);
                              setSubForm(hydrated);
                              setPortalBaselineJson(JSON.stringify(hydrated));
                              setSubmissionStep(1);
                              setSubSuccess(null);
                              setDraftNotice(
                                `กำลังแก้ไขโครงการ ${statusResult.trackingCode} (แก้ไขข้อมูลและเปลี่ยนไฟล์ได้จนถึงวันปิดรับสมัคร หรือก่อนเจ้าหน้าที่รับเข้าตรวจคัดกรอง)`
                              );
                              setShowMyProjectsPanel(false);
                              setShowStatusModal(false);
                              setShowPortalModal(true);
                              setPortalTab('submission');
                            }}
                            className="btn-outline-editorial"
                            style={{ padding: '5px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                          >
                            แก้ไขข้อมูลใบสมัคร (3 ขั้นตอน)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowLateArtifactEditor(prev => !prev)}
                          className="btn-outline-editorial"
                          style={{ padding: '5px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                        >
                          {showLateArtifactEditor ? (
                            <span>ซ่อนฟอร์มอัปเดตไฟล์</span>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>แนบ/อัปเดต Poster &amp; Presentation เพิ่มเติม</span>
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const targetCode = statusResult.trackingCode;
                          if (user) executeLogout();
                          setReturnToStatusCode(targetCode);
                          setShowStatusModal(false);
                          setShowPortalModal(true);
                          setPortalTab('login');
                        }}
                        className="btn-outline-editorial"
                        style={{ padding: '5px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{user ? 'สลับบัญชีเพื่อแก้ไขข้อมูล / แนบไฟล์เพิ่มเติม' : 'เข้าสู่ระบบด้วยอีเมลเพื่อแก้ไขข้อมูล / แนบไฟล์เพิ่มเติม'}</span>
                      </button>
                    )}
                  </div>

                  {lateArtifactNotice && (
                    <div role="status" className="editorial-alert-success">
                      {lateArtifactNotice}
                    </div>
                  )}
                  {lateArtifactError && (
                    <div role="alert" className="editorial-alert-error">
                      {lateArtifactError}
                    </div>
                  )}

                  {showLateArtifactEditor && user && (statusResult.canEditArtifacts || statusResult.userId === user.id || user.role === 'ADMIN') && (
                    <form onSubmit={handleSaveLateArtifacts} style={{ padding: '16px', marginBottom: '16px', borderRadius: '12px', background: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                      <ArtifactUploadField
                        slot="poster"
                        id="late-poster-url"
                        label="ไฟล์ Poster (สำหรับรอบที่ 2)"
                        badgeText="(อัปโหลด PDF หรือรูปภาพ)"
                        badgeColor="var(--kmutnb-vermilion)"
                        value={lateArtifactsForm.posterUrl || ''}
                        onChange={(url) =>
                          setLateArtifactsForm({ ...lateArtifactsForm, posterUrl: url })
                        }
                        apiBase={API_BASE}
                        authToken={authToken}
                        year={String(statusResult?.year || activeCompetitionYear || '2570')}
                        resolveUrl={getAssetUrl}
                      />
                      <ArtifactUploadField
                        slot="presentation"
                        id="late-presentation-url"
                        label="ไฟล์ Presentation (สไลด์นำเสนอ)"
                        badgeText="(อัปโหลด PDF หรือ PowerPoint)"
                        badgeColor="var(--kmutnb-vermilion)"
                        value={lateArtifactsForm.presentationUrl || ''}
                        onChange={(url) =>
                          setLateArtifactsForm({ ...lateArtifactsForm, presentationUrl: url })
                        }
                        apiBase={API_BASE}
                        authToken={authToken}
                        year={String(statusResult?.year || activeCompetitionYear || '2570')}
                        resolveUrl={getAssetUrl}
                      />
                      <button type="submit" disabled={lateArtifactSaving} className="btn-solid-primary" style={{ padding: '8px 16px', fontSize: '0.84rem' }}>
                        <Save className="w-4 h-4" />
                        <span>{lateArtifactSaving ? 'กำลังบันทึก...' : 'บันทึกไฟล์เพิ่มเติม'}</span>
                      </button>
                    </form>
                  )}

                  {(() => {
                    const isStatusOwnerOrAdmin = Boolean(
                      user &&
                        (statusResult.canEditArtifacts ||
                          statusResult.userId === user.id ||
                          user.role === 'ADMIN')
                    );
                    return (
                      <>
                        <div className="dossier-artifact-list">
                          {[
                            { label: 'ไฟล์ PDF แบบฟอร์มเสนอผลงานประกวดสิ่งประดิษฐ์และนวัตกรรม', url: statusResult.artifacts?.proposalPdfUrl },
                            { label: 'คลิป VDO นำเสนอผลงาน', url: statusResult.artifacts?.videoUrl },
                            { label: 'ไฟล์โปสเตอร์นำเสนอผลงาน (รอบที่ 2)', url: statusResult.artifacts?.posterUrl },
                            { label: 'รูปภาพผลงาน / ชิ้นงานต้นแบบ', url: statusResult.artifacts?.imageUrl },
                            { label: 'ไฟล์สไลด์นำเสนอ (Presentation)', url: statusResult.artifacts?.presentationUrl }
                          ].map((art, idx) => {
                            const safeArtifactUrl = art.url ? getAssetUrl(art.url) : '';
                            return (
                              <div key={idx} className="dossier-artifact-item">
                                <span>{idx + 1}. {art.label}</span>
                                {safeArtifactUrl ? (
                                  <a
                                    href={safeArtifactUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="dossier-artifact-link"
                                  >
                                    <span>เปิดดูไฟล์</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                ) : (
                                  <span style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
                                    {isStatusOwnerOrAdmin
                                      ? 'ยังไม่ได้แนบ (แนบเพิ่มเติมภายหลังได้)'
                                      : 'สงวนสิทธิ์การดูไฟล์เฉพาะเจ้าของผลงานและกรรมการ'}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div
                  style={{
                    background: 'var(--bg-canvas)',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-hairline)'
                  }}
                >
                  <strong style={{ color: 'var(--kmutnb-vermilion)', display: 'block', marginBottom: '4px' }}>ข้อความจากคณะกรรมการ:</strong>
                  <span style={{ color: 'var(--ink-primary)' }}>
                    {!(user && (statusResult.canEditArtifacts || statusResult.userId === user.id || user.role === 'ADMIN')) &&
                    !statusResult.feedback
                      ? 'สงวนสิทธิ์ข้อเสนอแนะเฉพาะเจ้าของผลงาน (เข้าสู่ระบบด้วยบัญชีผู้สมัครเพื่อดูรายละเอียด)'
                      : statusResult.feedback || 'ยังไม่มีข้อความเพิ่มเติมจากคณะกรรมการ'}
                  </span>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 3: WINNER VIDEO & STORYTELLING MODAL --- */}
      {selectedWinnerModal && (() => {
        const modalVideoInfo = getWinnerVideoInfo(selectedWinnerModal);
        const modalPosterUrl = getWinnerPosterUrl(selectedWinnerModal);
        const isPromo2570 = isPromo2570Item(selectedWinnerModal);
        const isHighlight2569 = selectedWinnerModal.id === EVENT_HIGHLIGHT_HYPE_2569.id;
        return (
          <div className="modal-overlay">
            <div className="modal-box winner-video-modal-box" role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby="winner-modal-title" style={{ maxWidth: '860px' }}>
              <div className="modal-header-bar">
                <div className="modal-header-main" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {isPromo2570 ? (
                    <>
                      <span className="badge-winner">วิดีโอประชาสัมพันธ์ • 2570</span>
                      <span className="badge-category">ปีการประกวด 2570</span>
                      <span className="badge-category">{selectedWinnerModal.category}</span>
                    </>
                  ) : (
                    <>
                      {renderAwardBadge(selectedWinnerModal)}
                      <span className="badge-category">
                        ปีการประกวด {selectedWinnerModal.year || '2569'}
                      </span>
                      <span className="badge-category">
                        {selectedWinnerModal.categoryNameTh || getCategoryNameTh(selectedWinnerModal)}
                      </span>
                      <span className="badge-category">
                        {selectedWinnerModal.educationLevelNameTh || getLevelNameTh(selectedWinnerModal, selectedWinnerModal.year)}
                      </span>
                    </>
                  )}
                  <span className="winner-video-badge">
                    <Film className="w-3.5 h-3.5" />
                    <span>VIDEO • {modalVideoInfo.duration}</span>
                  </span>
                </div>
                <button aria-label={isPromo2570 ? 'ปิดหน้าต่างวิดีโอประชาสัมพันธ์' : 'ปิดหน้าต่างรายละเอียดผลงาน'} className="modal-close-btn" onClick={() => setSelectedWinnerModal(null)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="modal-scroll-body">

              {/* 16:9 Cinema Video Player Stage */}
              <div className="winner-modal-video-stage">
                {modalVideoInfo.type === 'file' ? (
                  <video
                    ref={(isPromo2570 || isHighlight2569) ? modalVideoRef : undefined}
                    key={`modal-player-${modalVideoInfo.src}`}
                    src={modalVideoInfo.src}
                    poster={modalPosterUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="auto"
                    className="winner-modal-video-player"
                    onLoadedMetadata={(e) => {
                      if (isHighlight2569 && highlightSeekTime > 0) {
                        e.currentTarget.currentTime = highlightSeekTime;
                      }
                      e.currentTarget.play().catch(() => {});
                    }}
                    onTimeUpdate={(e) => {
                      if (isPromo2570) {
                        const ch = getPromo2570ChapterByTime(e.currentTarget.currentTime);
                        if (ch !== activePromoChapter) {
                          setActivePromoChapter(ch);
                        }
                      } else if (isHighlight2569) {
                        const ch = getHighlightChapterByTime(e.currentTarget.currentTime);
                        if (ch !== activeHighlightChapter) {
                          setActiveHighlightChapter(ch);
                        }
                      }
                    }}
                  />
                ) : modalVideoInfo.type === 'embed' ? (
                  <iframe
                    src={modalVideoInfo.src}
                    title={selectedWinnerModal.titleTh}
                    className="winner-modal-video-player"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="winner-modal-video-preview-wrap">
                    <img
                      src={modalPosterUrl}
                      alt={selectedWinnerModal.titleTh}
                      width={getImageDimensions(modalPosterUrl).width}
                      height={getImageDimensions(modalPosterUrl).height}
                      decoding="async"
                      className="winner-modal-video-poster"
                    />
                    <div className="winner-video-stage-scrim" aria-hidden="true" />
                    <div className="winner-modal-preview-overlay">
                      <div className="winner-modal-preview-text">
                        <strong>ภาพตัวอย่างผลงาน (ยังไม่มีไฟล์วิดีโอในระบบ • {modalVideoInfo.duration})</strong>
                        <span>รหัสผลงาน {selectedWinnerModal.trackingCode} • ทีม {selectedWinnerModal.teamName}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {isPromo2570 && (
                <div className="event-highlight-chapters" style={{ marginBottom: '18px' }} role="group" aria-label="เลือกช่วงเวลาสำคัญในวิดีโอประชาสัมพันธ์ปี 2570">
                  {getPromo2570Chapters().map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setActivePromoChapter(ch.id);
                        if (modalVideoRef.current) {
                          modalVideoRef.current.currentTime = ch.time;
                          modalVideoRef.current.play().catch(() => {});
                        }
                      }}
                      className={`event-chapter-chip ${activePromoChapter === ch.id ? 'active' : ''}`}
                      style={{ color: 'var(--ink-primary)', borderColor: 'var(--border-strong)', background: activePromoChapter === ch.id ? 'var(--status-warn-bg)' : 'var(--bg-canvas)' }}
                    >
                      <span className="event-chapter-time" style={{ color: 'var(--kmutnb-vermilion)' }}>
                        <Play className="w-3 h-3" style={{ fill: 'currentColor' }} />
                        <span>{ch.timeLabel}</span>
                      </span>
                      <span>{ch.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {isHighlight2569 && (
                <div className="event-highlight-chapters" style={{ marginBottom: '18px' }} role="group" aria-label="เลือกช่วงเวลาสำคัญในวิดีโอไฮไลท์">
                  {getHighlightChapters(royalTrophyPublished).map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleJumpToHighlightChapter(ch, { inModal: true })}
                      className={`event-chapter-chip ${activeHighlightChapter === ch.id ? 'active' : ''}`}
                      style={{ color: 'var(--ink-primary)', borderColor: 'var(--border-strong)', background: activeHighlightChapter === ch.id ? 'var(--status-warn-bg)' : 'var(--bg-canvas)' }}
                    >
                      <span className="event-chapter-time" style={{ color: 'var(--kmutnb-vermilion)' }}>
                        <Play className="w-3 h-3" style={{ fill: 'currentColor' }} />
                        <span>{ch.timeLabel}</span>
                      </span>
                      <span>{ch.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <h2 id="winner-modal-title" style={{ fontFamily: 'var(--font-th-body)', fontSize: '1.35rem', fontWeight: 600, lineHeight: 1.48, textWrap: 'normal', marginBottom: '6px', color: 'var(--ink-primary)' }}>
                {selectedWinnerModal.titleTh}
              </h2>
              <div style={{ color: 'var(--kmutnb-vermilion)', fontSize: '0.88rem', fontWeight: 600, marginBottom: '16px' }}>
                {selectedWinnerModal.titleEn}
              </div>

              {selectedWinnerModal.prizeDetails && (
                <div style={{ background: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <TrophyChaliceMark className="w-5 h-5 shrink-0" style={{ color: 'var(--honor-gold)' }} />
                  <span style={{ fontSize: '0.88rem', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
                    <strong style={{ color: 'var(--honor-gold)' }}>
                      {isPromo2570 ? 'รางวัลรวมและเกียรติยศปี 2570: ' : 'รางวัลที่ได้รับ: '}
                    </strong>
                    {selectedWinnerModal.prizeDetails}
                  </span>
                </div>
              )}

              <div style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--ink-primary)', fontSize: '0.96rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <BookOpen className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>
                    {isPromo2570
                      ? 'ภาพรวมโครงการและเงื่อนไขการสมัคร ปี 2570'
                      : 'รายละเอียดและความโดดเด่นของนวัตกรรม (Problem & Solution)'}
                  </span>
                </h3>
                <p style={{ fontSize: '0.9rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                  {selectedWinnerModal.abstractTh}
                </p>
              </div>

              {isPromo2570 ? (
                <div className="responsive-two-col-grid" style={{ gap: '12px', fontSize: '0.86rem', marginBottom: '20px' }}>
                  <div style={{ background: 'var(--bg-canvas)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-hairline)' }}>
                    <span style={{ color: 'var(--ink-muted)', display: 'block' }}>หน่วยงานผู้จัดงาน:</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{selectedWinnerModal.organizerTh}</strong>
                  </div>
                  <div style={{ background: 'var(--bg-canvas)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-hairline)' }}>
                    <span style={{ color: 'var(--ink-muted)', display: 'block' }}>กำหนดปิดรับสมัคร:</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{selectedWinnerModal.deadlineLabelTh}</strong>
                  </div>
                </div>
              ) : (
                <div className="responsive-two-col-grid" style={{ gap: '12px', fontSize: '0.86rem', marginBottom: '20px' }}>
                  <div style={{ background: 'var(--bg-canvas)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-hairline)' }}>
                    <span style={{ color: 'var(--ink-muted)', display: 'block' }}>ทีมผู้พัฒนา:</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{selectedWinnerModal.teamName}</strong>
                  </div>
                  <div style={{ background: 'var(--bg-canvas)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-hairline)' }}>
                    <span style={{ color: 'var(--ink-muted)', display: 'block' }}>สถาบันการศึกษา / หน่วยงาน:</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{selectedWinnerModal.institution || selectedWinnerModal.advisorName}</strong>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {isPromo2570 ? (
                  <>
                    <button
                      type="button"
                      disabled={isRegistrationExpired}
                      onClick={() => {
                        setSelectedWinnerModal(null);
                        setShowPortalModal(true);
                        if (user) setPortalTab('submission');
                        else setPortalTab('register');
                      }}
                      className="btn-solid-primary"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      <span>{isRegistrationExpired ? 'ปิดรับสมัครแล้ว' : (user ? 'เข้าสู่หน้ายื่นผลงาน' : 'สมัครส่งผลงานฟรี')}</span>
                      <EditorialArrowUpRight className="w-4 h-4" />
                    </button>
                    {modalVideoInfo.type === 'file' && sanitizeSafeUrl(modalVideoInfo.src, { allowBlob: true }) && (
                      <a
                        href={sanitizeSafeUrl(modalVideoInfo.src, { allowBlob: true })}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-outline-editorial"
                        style={{ textDecoration: 'none' }}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>เปิดไฟล์วิดีโอในแท็บใหม่</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAwards({
                          title: selectedWinnerModal.titleTh,
                          text: 'ชวนส่งผลงานเข้าประกวด KMUTNB Innovation Awards 2027 (ประจำปี 2570) เงินรางวัลรวม 255,000 บาท เปิดรับถึง 28 ก.พ. 2570'
                        })
                      }
                      className="btn-outline-editorial"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>แชร์คลิปโปรโมต</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAwards({
                          title: selectedWinnerModal.titleTh,
                          text: 'ชวนส่งผลงานเข้าประกวด KMUTNB Innovation Awards 2027 (ประจำปี 2570) เงินรางวัลรวม 255,000 บาท เปิดรับถึง 28 ก.พ. 2570',
                          channel: 'line'
                        })
                      }
                      className="btn-outline-editorial"
                    >
                      <LineLogo size={18} />
                      <span>แชร์ทาง LINE</span>
                    </button>
                  </>
                ) : (
                  <>
                    {modalVideoInfo.type === 'file' && sanitizeSafeUrl(modalVideoInfo.src, { allowBlob: true }) ? (
                      <a
                        href={sanitizeSafeUrl(modalVideoInfo.src, { allowBlob: true })}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-solid-primary"
                        style={{ flex: 1, textDecoration: 'none', justifyContent: 'center' }}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>เปิดไฟล์วิดีโอในแท็บใหม่</span>
                      </a>
                    ) : sanitizeSafeUrl(modalVideoInfo.rawUrl) && sanitizeSafeUrl(modalVideoInfo.rawUrl) !== 'https://youtube.com' ? (
                      <a
                        href={sanitizeSafeUrl(modalVideoInfo.rawUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-solid-primary"
                        style={{ flex: 1, textDecoration: 'none', justifyContent: 'center' }}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>รับชมวิดีโอต้นฉบับ</span>
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAwards({
                          title: selectedWinnerModal.titleTh,
                          text: `${selectedWinnerModal.titleTh} — ผลงานจากทีม ${selectedWinnerModal.teamName} (${selectedWinnerModal.awardNameTh || 'KMUTNB Innovation Awards'})`
                        })
                      }
                      className="btn-outline-editorial"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>แชร์ผลงาน</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAwards({
                          title: selectedWinnerModal.titleTh,
                          text: `${selectedWinnerModal.titleTh} — ทีม ${selectedWinnerModal.teamName}`,
                          channel: 'line'
                        })
                      }
                      className="btn-outline-editorial"
                    >
                      <LineLogo size={18} />
                      <span>แชร์ทาง LINE</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedWinnerModal(null)}
                  className="btn-outline-editorial"
                >
                  <span>ปิดหน้าต่าง</span>
                </button>
              </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* --- MODAL 4: DOMAIN DETAIL MODAL (FROM DOMAIN CARDS & SUBMISSION STEP 1) --- */}
      {detailDomainModal && (() => {
        const domainWinners = getDomainSampleWinners(
          detailDomainModal.id,
          winners.length > 0 ? winners : FALLBACK_WINNERS,
          2
        );
        const exampleWorksList = Array.isArray(detailDomainModal.exampleWorks)
          ? detailDomainModal.exampleWorks
          : [];
        const extraCriteriaList = Array.isArray(detailDomainModal.extraCriteria)
          ? detailDomainModal.extraCriteria
          : [];
        return (
          <div className={`modal-overlay${domainModalFromSubmission ? ' modal-overlay-stacked' : ''}`}>
            <div
              className="modal-box"
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              aria-labelledby="domain-modal-title"
              style={{ maxWidth: '720px' }}
            >
              <div className="modal-header-bar">
                <div className="modal-header-main">
                  <h2 id="domain-modal-title" style={{ fontSize: '1.38rem', margin: '0 0 4px 0', color: 'var(--ink-primary)' }}>
                    {detailDomainModal.titleTh}
                  </h2>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '0.86rem', color: 'var(--kmutnb-vermilion)', fontWeight: 600 }}>
                    {detailDomainModal.titleEn}
                  </div>
                </div>
                <button
                  aria-label="ปิดหน้าต่างรายละเอียดหมวดนวัตกรรม"
                  className="modal-close-btn"
                  onClick={() => {
                    setDetailDomainModal(null);
                    setDomainModalFromSubmission(false);
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="modal-scroll-body">

              <div style={{ width: '100%', height: '200px', borderRadius: '14px', overflow: 'hidden', marginBottom: '18px', border: '1px solid var(--border-hairline)', position: 'relative' }}>
                <img
                  src={getAssetUrl(detailDomainModal.bgImage)}
                  alt=""
                  width={getImageDimensions(detailDomainModal.bgImage, { width: 1376, height: 768 }).width}
                  height={getImageDimensions(detailDomainModal.bgImage, { width: 1376, height: 768 }).height}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(14,21,37,0.12) 0%, rgba(14,21,37,0.86) 100%)', pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', bottom: '14px', left: '16px', right: '16px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'rgba(14, 21, 37, 0.85)', color: 'var(--honor-gold-bright)', fontSize: '0.78rem', fontWeight: 700, border: '1px solid rgba(226, 180, 75, 0.45)' }}>
                    {(detailDomainModal.indexLabel || '').replace(/^DOMAIN\s*0*(\d+)/i, 'หมวดที่ $1') || 'หมวดนวัตกรรม'}
                  </span>
                </div>
              </div>

              <p style={{ fontSize: '0.94rem', lineHeight: 1.75, color: 'var(--ink-secondary)', marginBottom: '20px' }}>
                {detailDomainModal.overview || detailDomainModal.summaryTh || detailDomainModal.desc}
              </p>

              {/* Scope & Sub-Topics */}
              {Array.isArray(detailDomainModal.subTopics) && detailDomainModal.subTopics.length > 0 && (
                <div className="domain-modal-section">
                  <h3 className="domain-modal-section-heading" style={{ color: 'var(--kmutnb-vermilion)' }}>
                    <Layers className="w-4 h-4" />
                    <span>ขอบเขตและหัวข้อที่เปิดรับ</span>
                  </h3>
                  <ul className="domain-subtopic-list">
                    {detailDomainModal.subTopics.map((topic, idx) => (
                      <li key={idx} className="domain-subtopic-row">
                        <span className="domain-subtopic-num" aria-hidden="true">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="domain-subtopic-body">
                          <h4>{topic.title}</h4>
                          <p>{topic.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Example Works */}
              {exampleWorksList.length > 0 && (
                <div className="domain-modal-section">
                  <h3 className="domain-modal-section-heading">
                    <CompassMark className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    <span>ตัวอย่างผลงานที่ส่งได้ในหมวดนี้</span>
                  </h3>
                  <div className="domain-example-chips">
                    {exampleWorksList.map((work, idx) => (
                      <span key={idx} className="domain-example-chip">
                        {work}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Overlap Hint */}
              {detailDomainModal.overlapHintTh && (
                <div className="domain-overlap-callout">
                  <strong className="domain-overlap-title">ไม่แน่ใจว่าควรส่งหมวดไหน?</strong>
                  <span>{detailDomainModal.overlapHintTh}</span>
                </div>
              )}

              {/* Layer 1: Shared Admission Criteria (condensed summary + link to #/guidelines#eligibility) */}
              <div className="domain-shared-criteria-box">
                <h3 className="domain-modal-section-heading" style={{ marginBottom: '8px' }}>
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>คุณสมบัติและเกณฑ์การรับสมัครกลาง</span>
                </h3>
                <p style={{ fontSize: '0.9rem', color: 'var(--ink-primary)', fontWeight: 700, margin: '0 0 6px 0', lineHeight: 1.55 }}>
                  {sharedCriteria.headlineTh}
                </p>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.65, margin: '0 0 10px 0' }}>
                  {sharedCriteria.eligibilitySummaryTh}
                </p>
                <button
                  type="button"
                  className="submission-category-helper-btn"
                  onClick={() => {
                    setDetailDomainModal(null);
                    setDomainModalFromSubmission(false);
                    navigateTo('guidelines', 'eligibility');
                  }}
                >
                  <span>อ่านข้อกำหนดกลางทั้ง {sharedCriteria.admissionRules.length} ข้อที่หน้ากติกา (#/guidelines#eligibility)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Layer 2: Conditional Category-Specific Extra Criteria (hidden when empty) */}
              {extraCriteriaList.length > 0 && (
                <div className="domain-extra-criteria-box">
                  <h3 className="domain-modal-section-heading" style={{ color: 'var(--honor-gold)' }}>
                    <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--honor-gold)' }} />
                    <span>เกณฑ์เพิ่มเติมเฉพาะหมวดนี้</span>
                  </h3>
                  <ul className="criteria-spec-list">
                    {extraCriteriaList.map((criterion, idx) => (
                      <li key={idx} className="criteria-spec-row">
                        <div className="criteria-spec-term">{criterion.title}</div>
                        <p className="criteria-spec-desc">{criterion.detail}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sample Past Winners in this Domain */}
              {domainWinners.length > 0 && (
                <div style={{ background: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)', borderRadius: '12px', padding: '14px 16px', marginBottom: '20px' }}>
                  <div style={{ fontSize: '0.86rem', color: 'var(--honor-gold)', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Film className="w-4 h-4" />
                    <span>ตัวอย่างวิดีโอผลงานที่เคยได้รับรางวัลในหมวดนี้</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {domainWinners.map((w) => {
                      const dwVideo = getWinnerVideoInfo(w);
                      const dwPoster = getWinnerPosterUrl(w);
                      return (
                        <button
                          key={w.id || w.trackingCode}
                          type="button"
                          onClick={() => {
                            setDetailDomainModal(null);
                            setDomainModalFromSubmission(false);
                            openWinnerModal(w);
                          }}
                          className="domain-sample-video-item"
                        >
                          <div className="domain-sample-video-thumb">
                            <img
                              src={dwPoster}
                              alt={w.titleTh}
                              width={getImageDimensions(dwPoster).width}
                              height={getImageDimensions(dwPoster).height}
                              loading="lazy"
                              decoding="async"
                            />
                            <span className="domain-sample-video-play">
                              <Play className="w-3.5 h-3.5" style={{ fill: 'currentColor', marginLeft: '1px' }} />
                            </span>
                            <span className="domain-sample-video-duration">{dwVideo.duration}</span>
                          </div>
                          <div style={{ fontSize: '0.86rem', lineHeight: 1.45, flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{w.titleTh}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span>{w.awardNameTh || 'รางวัลเกียรติยศ'} • ปี {w.year || '2569'}</span>
                              <span style={{ color: 'var(--kmutnb-vermilion)', fontWeight: 700 }}>• คลิกเพื่อรับชมวิดีโอ</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)', flexShrink: 0 }} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {domainModalFromSubmission ? (
                  <>
                    <button
                      type="button"
                      className="btn-solid-primary"
                      style={{ flex: 1.2 }}
                      onClick={() => {
                        const targetId = detailDomainModal.id || detailDomainModal.code;
                        setSubForm(prev => ({ ...prev, category: targetId }));
                        setDetailDomainModal(null);
                        setDomainModalFromSubmission(false);
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>ใช้หมวดนี้และกลับไปกรอกฟอร์ม</span>
                    </button>
                    <button
                      type="button"
                      className="btn-outline-editorial"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setDetailDomainModal(null);
                        setDomainModalFromSubmission(false);
                      }}
                    >
                      <span>ปิดหน้าต่าง</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn-solid-primary"
                      style={{ flex: 1.2 }}
                      disabled={isRegistrationExpired}
                      onClick={() => {
                        const targetId = detailDomainModal.id;
                        setDetailDomainModal(null);
                        setDomainModalFromSubmission(false);
                        openSubmissionWithDomain(targetId);
                      }}
                    >
                      <span>{isRegistrationExpired ? 'ปิดรับสมัครแล้ว' : 'สมัครประกวดในหมวดนี้'}</span>
                      <EditorialArrowUpRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      className="btn-outline-editorial"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setDetailDomainModal(null);
                        setDomainModalFromSubmission(false);
                        navigateTo('guidelines', 'domains');
                      }}
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>ดูกติกาฉบับเต็ม</span>
                    </button>
                  </>
                )}
              </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* --- MODAL 5: MULTI-YEAR JUDGE & ADMIN EVALUATION WORKSPACE --- */}
      {showJudgingModal && (
        <div className="modal-overlay">
          <div
            className="modal-box"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-labelledby="judging-modal-title"
            style={{ maxWidth: '1160px', width: '95vw' }}
          >
            <div className="modal-header-bar">
              <div className="modal-header-main">
                <h2 id="judging-modal-title" style={{ fontSize: '1.35rem', color: 'var(--ink-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
                  <span>ระบบประเมินคะแนนและบริหารจัดการการประกวด</span>
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '4px', marginBottom: 0 }}>
                  {user?.role === 'ADMIN' ? 'ผู้ดูแลระบบและกรรมการกลาง (Admin & Judge Workspace)' : 'กรรมการผู้ทรงคุณวุฒิประจำสาขา (Category Judge Workspace)'}
                </p>
              </div>

              <div className="modal-header-actions">
                <label htmlFor="judge-year-select" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  ปีการแข่งขัน (พ.ศ.):
                </label>
                <EditorialSelect
                  id="judge-year-select"
                  ariaLabel="ปีการแข่งขัน (พ.ศ.)"
                  style={{ width: 'auto', minWidth: '170px', maxWidth: '100%' }}
                  value={selectedJudgeYear}
                  onChange={val => {
                    const nextYear = Number(val);
                    if (nextYear === Number(selectedJudgeYear)) return;
                    closeEvalDrawerWithGuard(() => {
                      setSelectedJudgeYear(nextYear);
                      fetchConfigForYear(nextYear);
                      fetchJudgingWorkspace(nextYear, authToken);
                    });
                  }}
                  options={availableYears.map(y => ({
                    value: y.year,
                    label: `พ.ศ. ${y.year}`,
                    badge: (y.isCurrent || y.isActive) ? 'ปีปัจจุบัน' : '',
                  }))}
                />
                {selectedJudgeYearStatus === 'COMPLETED' && (
                  <span
                    className="screening-chip is-warning"
                    title="ปีการแข่งขันนี้สิ้นสุดแล้ว ไม่สามารถบันทึกหรือแก้ไขคะแนนได้"
                  >
                    สิ้นสุดการแข่งขันแล้ว
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่างระบบประเมินและจัดการการแข่งขัน"
                className="modal-close-btn"
                onClick={closeJudgingWithGuard}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="modal-scroll-body">

            {judgingNotice && (
              <div role="status" className="editorial-alert-success">
                {judgingNotice}
              </div>
            )}
            {judgingError && (
              <div role="alert" className="editorial-alert-error">
                {judgingError}
              </div>
            )}

            {/* Top Navigation Tabs */}
            <div
              role="tablist"
              aria-label="หมวดการทำงานของกรรมการและผู้ดูแลระบบ"
              style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px', borderBottom: '1px solid var(--border-hairline)', paddingBottom: '12px' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={judgingTab === 'queue'}
                className={judgingTab === 'queue' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}
                onClick={() => setJudgingTab('queue')}
              >
                <FileText className="w-4 h-4" />
                <span>ประเมินและคัดกรองผลงาน ({judgingSubmissions.length})</span>
              </button>
              {user?.role === 'ADMIN' && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={judgingTab === 'leaderboard'}
                    className={judgingTab === 'leaderboard' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                    style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}
                    onClick={() => closeEvalDrawerWithGuard(() => setJudgingTab('leaderboard'))}
                  >
                    <TrophyChaliceMark className="w-4 h-4" />
                    <span>ตารางจัดอันดับคะแนน (Leaderboard)</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={judgingTab === 'judges'}
                    className={judgingTab === 'judges' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                    style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}
                    onClick={() => closeEvalDrawerWithGuard(() => setJudgingTab('judges'))}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>จัดการกรรมการประจำกลุ่มนวัตกรรม ({judgesList.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={judgingTab === 'setup'}
                    className={judgingTab === 'setup' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                    style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}
                    onClick={() => closeEvalDrawerWithGuard(() => setJudgingTab('setup'))}
                  >
                    <Layers className="w-4 h-4" />
                    <span>ตั้งค่าการประกวดและเกณฑ์คะแนน</span>
                  </button>
                </>
              )}
            </div>

            {/* TAB 1: EVALUATION & SCREENING QUEUE */}
            {judgingTab === 'queue' && (() => {
              const activeSummaryRound = ['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(judgeRoundFilter) ? judgeRoundFilter : 'ROUND_1';
              const queueStageMatches = judgingSubmissions.filter(sub => {
                if (!matchesMultiValueFilter(sub.category, judgeCategoryFilters)) return false;
                if (!matchesMultiValueFilter(sub.educationLevel, judgeLevelFilters)) return false;
                if (judgeRoundFilter === 'SCREENING') {
                  return (
                    sub.status === 'DRAFT' ||
                    sub.status === 'SUBMITTED' ||
                    sub.status === 'UNDER_REVIEW' ||
                    sub.status === 'REJECTED'
                  );
                }
                if (judgeRoundFilter === 'ROUND_1') {
                  return sub.status !== 'DRAFT' && sub.status !== 'REJECTED';
                }
                if (judgeRoundFilter === 'ROUND_2') {
                  return sub.round1Status === 'PASSED' || sub.status === 'PASSED_FIRST_ROUND' || sub.status === 'FINALIST' || sub.status === 'AWARDED';
                }
                if (judgeRoundFilter === 'ROUND_3') {
                  return sub.round2Status === 'PASSED' || sub.status === 'FINALIST' || sub.status === 'AWARDED';
                }
                return true;
              });
              const scoredInQueueCount = queueStageMatches.filter(s => hasJudgeScoredRound(s, activeSummaryRound)).length;
              const normalizedSearch = String(judgeSearchQuery || '').trim().toLowerCase();
              const filteredQueueSubmissions = queueStageMatches.filter(sub => {
                if (judgeUnscoredOnly && hasJudgeScoredRound(sub, activeSummaryRound)) return false;
                if (!normalizedSearch) return true;
                const haystack = `${sub.trackingCode || ''} ${sub.titleTh || ''} ${sub.titleEn || ''} ${sub.teamName || ''} ${sub.affiliation || ''}`.toLowerCase();
                return haystack.includes(normalizedSearch);
              });

              const stageFilterOptions =
                user?.role === 'ADMIN'
                  ? [
                      { id: 'all', label: 'ทั้งหมด (ทุกสถานะ)' },
                      { id: 'SCREENING', label: '0. ตรวจคัดกรอง' },
                      { id: 'ROUND_1', label: '1. ตัดสินรอบที่ 1 (คัดเลือกเอกสาร)' },
                      { id: 'ROUND_2', label: '2. ตัดสินรอบที่ 2 (ต้องส่ง POSTER)' },
                      { id: 'ROUND_3', label: '3. ตัดสินรอบชิงชนะเลิศ (Final)' }
                    ]
                  : [
                      { id: 'ROUND_1', label: '1. ตัดสินรอบที่ 1 (คัดเลือกเอกสาร)' },
                      { id: 'ROUND_2', label: '2. ตัดสินรอบที่ 2 (ต้องส่ง POSTER)' },
                      { id: 'ROUND_3', label: '3. ตัดสินรอบชิงชนะเลิศ (Final)' }
                    ].filter(stage => !judgeRoundAssignments || judgeRoundAssignments[stage.id]?.length > 0);
              const filteredIds = filteredQueueSubmissions.map(s => s.id);
              const selectedVisibleIds = selectedBulkSubIds.filter(id => filteredIds.includes(id));
              const allFilteredSelected =
                filteredIds.length > 0 && selectedVisibleIds.length === filteredIds.length;

              return (
              <div>
                {user?.role === 'JUDGE' && judgeRoundAssignments && stageFilterOptions.length === 0 && (
                  <div role="note" className="editorial-alert-error" style={{ marginBottom: '12px' }}>
                    ยังไม่มีการมอบหมายรอบการประเมินให้บัญชีของคุณในปีนี้ กรุณาติดต่อผู้ดูแลระบบ
                  </div>
                )}
                {/* Stage Filter Bar + Admin CSV Export */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <div role="group" aria-label="กรองตามรอบการประเมิน" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {stageFilterOptions.map(stage => (
                      <button
                        key={stage.id}
                        type="button"
                        aria-pressed={judgeRoundFilter === stage.id}
                        onClick={() => setJudgeRoundFilter(stage.id)}
                        className={judgeRoundFilter === stage.id ? 'btn-solid-primary' : 'btn-outline-editorial'}
                        style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                      >
                        <span>{stage.label}</span>
                      </button>
                    ))}
                  </div>
                  {user?.role === 'ADMIN' && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                        disabled={Boolean(exportingCsv)}
                        onClick={() => handleExportQueueCsv('submissions')}
                      >
                        <Download className="w-4 h-4" />
                        <span>{exportingCsv === 'submissions' ? 'กำลังส่งออก...' : 'ส่งออก CSV ผลงาน'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                        disabled={Boolean(exportingCsv)}
                        onClick={() => handleExportQueueCsv('scores', activeSummaryRound)}
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {exportingCsv === 'scores'
                            ? 'กำลังส่งออก...'
                            : `ส่งออก CSV คะแนน (${ROUND_LABELS_TH[activeSummaryRound] || activeSummaryRound})`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Category & Education Level Filters */}
                <div className="form-grid-filter" style={{ marginBottom: '12px' }}>
                  <div className="form-group">
                    <label htmlFor="judge-cat-filter" className="form-label" style={{ fontSize: '0.8rem' }}>กรองตามกลุ่มนวัตกรรม</label>
                    <EditorialSelect
                      id="judge-cat-filter"
                      multiple
                      searchable
                      clearable
                      ariaLabel="กรองตามกลุ่มนวัตกรรม"
                      placeholder="ทุกกลุ่มนวัตกรรมที่รับผิดชอบ"
                      value={judgeCategoryFilters}
                      onChange={setJudgeCategoryFilters}
                      options={visibleJudgeCategories.map(cat => ({
                        value: cat.code || cat.id,
                        label: cat.nameTh,
                        searchText: cat.nameEn || '',
                      }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="judge-level-filter" className="form-label" style={{ fontSize: '0.8rem' }}>กรองตามประเภทการแข่งขัน</label>
                    <EditorialSelect
                      id="judge-level-filter"
                      multiple
                      searchable
                      clearable
                      ariaLabel="กรองตามประเภทการแข่งขัน"
                      placeholder="ทุกประเภทการแข่งขัน"
                      value={judgeLevelFilters}
                      onChange={setJudgeLevelFilters}
                      options={[
                        ...judgeDynamicLevels.map(lvl => ({
                          value: lvl.code || lvl.id,
                          label: lvl.nameTh,
                          description: lvl.trophyShortTh || (lvl.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.'),
                        })),
                        ...(!judgeDynamicLevels.some(l => (l.code || l.id) === 'higher_and_above')
                          ? [{ value: 'higher_and_above', label: `${LEVEL_LABELS_TH.higher_and_above} (ปี 2569)` }]
                          : []),
                      ]}
                    />
                  </div>
                </div>

                {/* Search, Unscored Toggle & Personal Progress Bar */}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border-hairline)' }}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <label htmlFor="judge-search-input" className="form-label" style={{ fontSize: '0.8rem' }}>ค้นหาผลงานในคิว</label>
                    <div style={{ position: 'relative' }}>
                      <Search className="w-4 h-4" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)', pointerEvents: 'none' }} />
                      <input
                        id="judge-search-input"
                        type="search"
                        className="form-input"
                        style={{ paddingLeft: '36px', minHeight: '44px' }}
                        placeholder="ค้นหารหัสติดตาม ชื่อผลงาน ชื่อทีม หรือสังกัด..."
                        value={judgeSearchQuery}
                        onChange={e => setJudgeSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {user?.role !== 'ADMIN' && (
                      <>
                        <button
                          type="button"
                          aria-pressed={judgeUnscoredOnly}
                          onClick={() => setJudgeUnscoredOnly(prev => !prev)}
                          className={judgeUnscoredOnly ? 'btn-solid-primary' : 'btn-outline-editorial'}
                          style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}
                        >
                          <CheckSquare className="w-4 h-4" />
                          <span>ยังไม่ประเมินเท่านั้น ({Math.max(0, queueStageMatches.length - scoredInQueueCount)})</span>
                        </button>
                        <span
                          className="eas-num"
                          style={{
                            padding: '8px 12px',
                            minHeight: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            background: scoredInQueueCount === queueStageMatches.length && queueStageMatches.length > 0 ? 'var(--status-success-bg)' : 'var(--bg-surface)',
                            border: `1px solid ${scoredInQueueCount === queueStageMatches.length && queueStageMatches.length > 0 ? 'var(--status-success-border)' : 'var(--border-hairline)'}`,
                            color: scoredInQueueCount === queueStageMatches.length && queueStageMatches.length > 0 ? 'var(--status-success-ink)' : 'var(--ink-primary)'
                          }}
                        >
                          ประเมินแล้ว {scoredInQueueCount} / {queueStageMatches.length} ผลงาน ({ROUND_LABELS_TH[activeSummaryRound] || activeSummaryRound})
                        </span>
                      </>
                    )}
                    {user?.role === 'ADMIN' && (
                      <span
                        className="eas-num"
                        style={{
                          padding: '8px 12px',
                          minHeight: '44px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          borderRadius: '10px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-hairline)',
                          color: 'var(--ink-primary)'
                        }}
                      >
                        แสดง {filteredQueueSubmissions.length} / {queueStageMatches.length} ผลงาน
                      </span>
                    )}
                  </div>
                </div>

                {/* Admin Bulk Selection & Action Bar */}
                {user?.role === 'ADMIN' && filteredQueueSubmissions.length > 0 && (
                  <div className="admin-bulk-bar" role="region" aria-label="ดำเนินการแบบกลุ่ม">
                    <label className="admin-bulk-select-all">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={() => {
                          if (allFilteredSelected) {
                            setSelectedBulkSubIds(prev => prev.filter(id => !filteredIds.includes(id)));
                          } else {
                            setSelectedBulkSubIds(prev => [...new Set([...prev, ...filteredIds])]);
                          }
                        }}
                      />
                      <span>
                        {selectedVisibleIds.length > 0
                          ? `เลือกแล้ว ${selectedVisibleIds.length} รายการ`
                          : `เลือกทั้งหมดที่แสดง (${filteredQueueSubmissions.length})`}
                      </span>
                    </label>
                    {selectedVisibleIds.length > 0 && (
                      <div className="admin-bulk-actions">
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          disabled={bulkStatusBusy}
                          style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.78rem' }}
                          onClick={() => setSelectedBulkSubIds([])}
                        >
                          ล้างการเลือก
                        </button>
                        {[
                          { status: 'UNDER_REVIEW', label: 'ผ่านคัดกรอง', tone: 'primary' },
                          { status: 'PASSED_FIRST_ROUND', label: 'ผ่านรอบ 1', tone: 'primary' },
                          { status: 'FINALIST', label: 'ผ่านรอบ 2 (ชิงชนะเลิศ)', tone: 'primary' },
                          { status: 'DRAFT', label: 'ส่งกลับแก้ไข (Draft)', tone: 'warn' },
                          { status: 'REJECTED', label: 'ไม่ผ่านคัดกรอง', tone: 'danger' },
                        ].map(action => (
                          <button
                            key={action.status}
                            type="button"
                            disabled={bulkStatusBusy}
                            className="btn-outline-editorial"
                            style={{
                              minHeight: '44px',
                              padding: '6px 10px',
                              fontSize: '0.78rem',
                              ...(action.tone === 'danger'
                                ? { borderColor: 'var(--status-error-border)', color: 'var(--status-error-ink)' }
                                : action.tone === 'warn'
                                ? { borderColor: 'var(--status-warn-border)', color: 'var(--status-warn-ink)' }
                                : { borderColor: 'var(--status-success-border)', color: 'var(--status-success-ink)' })
                            }}
                            onClick={() =>
                              setConfirmModal({
                                title: `ยืนยันการเปลี่ยนสถานะแบบกลุ่ม (${selectedVisibleIds.length} ผลงาน)`,
                                message: `ต้องการปรับสถานะผลงานที่เลือกจำนวน ${selectedVisibleIds.length} รายการ เป็น "${action.label}" หรือไม่?`,
                                showFeedbackInput: true,
                                feedbackLabel: 'ข้อความ / ข้อเสนอแนะถึงผู้สมัคร (ถ้ามี)',
                                feedbackPlaceholder: 'ระบุหมายเหตุสำหรับทุกทีมที่เลือก...',
                                feedbackValue: '',
                                confirmLabel: `ยืนยัน (${action.label})`,
                                cancelLabel: 'ยกเลิก',
                                tone: action.tone === 'danger' ? 'danger' : 'primary',
                                onConfirm: (nextFeedback) => {
                                  setConfirmModal(null);
                                  handleBulkStatusChange(selectedVisibleIds, action.status, action.label, nextFeedback);
                                }
                              })
                            }
                          >
                            {action.label} ({selectedVisibleIds.length})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {judgingLoading && (
                  <div role="status" className="admin-panel-section" style={{ textAlign: 'center', color: 'var(--ink-secondary)', marginBottom: '14px' }}>
                    กำลังโหลดรายการผลงานสำหรับประเมิน...
                  </div>
                )}

                {/* Active Weighted Rubric Evaluative Split Workspace */}
                {activeEvalSubmission && (() => {
                  const activeEvalTree = getSubmissionCriteriaTree(activeEvalSubmission);
                  const activeEvalCatCode = activeEvalSubmission.categoryCode || activeEvalSubmission.category;
                  const activeEvalCatObj = judgeDynamicCategories.find(
                    c => (c.code || c.id) === activeEvalCatCode
                  );
                  const activeEvalCatName =
                    activeEvalSubmission.categoryNameTh || activeEvalCatObj?.nameTh || activeEvalCatCode || '';
                  const activeEvalStatusMeta = getSubmissionStatusMeta(activeEvalSubmission.status);
                  const activeEvalScreening = getScreeningSummaryBadges(activeEvalSubmission);
                  const evalAdvName = String(activeEvalSubmission.advisor?.name ?? activeEvalSubmission.advisorName ?? '').trim();
                  const evalAdvAff = String(activeEvalSubmission.advisor?.affiliation ?? activeEvalSubmission.advisorAffiliation ?? '').trim();

                  const evalMembers = Array.isArray(activeEvalSubmission.memberDetails) && activeEvalSubmission.memberDetails.length > 0
                    ? activeEvalSubmission.memberDetails
                    : Array.isArray(activeEvalSubmission.members)
                    ? activeEvalSubmission.members.map((m, idx) =>
                        typeof m === 'string' ? { fullName: m, role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก' } : m
                      )
                    : [];
                  const evalCoverUrl = getAssetUrl(activeEvalSubmission.artifacts?.coverImage);
                  const activeEvalRoundGate = getRoundGate(activeEvalSubmission);
                  const activeEvalTotalCount = ['ROUND_1', 'ROUND_2', 'ROUND_3'].reduce(
                    (acc, r) => acc + Number(activeEvalSubmission.roundSummaries?.[r]?.count || 0),
                    0
                  );
                  const isActiveEvalRoundLocked =
                    selectedJudgeYearStatus === 'COMPLETED' || !activeEvalRoundGate[evalRound];
                  const activeEvalLockReason =
                    selectedJudgeYearStatus === 'COMPLETED'
                      ? 'ปีการแข่งขันสิ้นสุดแล้ว ไม่สามารถบันทึกหรือแก้ไขคะแนนได้'
                      : (!activeEvalRoundGate[evalRound] ? (activeEvalRoundGate.reasons?.[evalRound] || 'ผลงานยังไม่ผ่านเกณฑ์รอบก่อนหน้า') : '');

                  return (
                    <form
                      id="judge-scoring-workspace"
                      onSubmit={(e) => {
                        if (user?.role === 'ADMIN' || evalPanelMode !== 'scoring') {
                          e.preventDefault();
                          return;
                        }
                        handleSaveEvaluation(e, { saveAndNext: false });
                      }}
                      className="admin-panel-section"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--kmutnb-vermilion)', marginBottom: '18px' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', paddingBottom: '12px', marginBottom: '14px', borderBottom: '1px solid var(--border-hairline)' }}>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} role="tablist" aria-label="โหมดการตรวจผลงาน">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={evalPanelMode === 'dossier'}
                            className={evalPanelMode === 'dossier' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                            style={{ minHeight: '44px', padding: '6px 14px', fontSize: '0.84rem' }}
                            onClick={() => setEvalPanelMode('dossier')}
                          >
                            <FileText className="w-4 h-4" />
                            <span>1. แฟ้มรายละเอียดผลงาน (อ่านอย่างเดียว)</span>
                          </button>
                          {user?.role === 'ADMIN' ? (
                            <button
                              type="button"
                              role="tab"
                              aria-selected={evalPanelMode === 'evaluations'}
                              className={evalPanelMode === 'evaluations' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                              style={{ minHeight: '44px', padding: '6px 14px', fontSize: '0.84rem' }}
                              onClick={() => setEvalPanelMode('evaluations')}
                            >
                              <UserCheck className="w-4 h-4" />
                              <span>2. คะแนนรายกรรมการ ({activeEvalTotalCount})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              role="tab"
                              aria-selected={evalPanelMode === 'scoring'}
                              className={evalPanelMode === 'scoring' ? 'btn-solid-primary' : 'btn-outline-editorial'}
                              style={{ minHeight: '44px', padding: '6px 14px', fontSize: '0.84rem' }}
                              onClick={() => setEvalPanelMode('scoring')}
                            >
                              <CheckSquare className="w-4 h-4" />
                              <span>2. แบบประเมินคะแนน</span>
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}
                          onClick={() => closeEvalDrawerWithGuard()}
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>ปิดแผงนี้</span>
                        </button>
                      </div>

                      {evalPanelMode === 'dossier' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <span className="badge-category">{activeEvalSubmission.trackingCode}</span>
                            <span className="badge-category">{activeEvalCatName}</span>
                            <span className={`badge-royal ${activeEvalSubmission.isRoyalTrophy ? 'is-honor' : 'is-kmutnb'}`}>
                              {activeEvalSubmission.educationLevelNameTh || LEVEL_LABELS_TH[activeEvalSubmission.educationLevel] || activeEvalSubmission.educationLevel}
                            </span>
                            <span className="badge-category" style={{ background: 'var(--status-info-bg)', color: 'var(--status-info-ink)', borderColor: 'var(--status-info-border)' }}>
                              {activeEvalStatusMeta.label}
                            </span>
                          </div>

                          <div>
                            <h3 style={{ margin: '0 0 4px 0', color: 'var(--ink-primary)', fontSize: '1.14rem', lineHeight: 1.45 }}>
                              {activeEvalSubmission.titleTh}
                            </h3>
                            {activeEvalSubmission.titleEn && (
                              <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                                {activeEvalSubmission.titleEn}
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                            <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-surface)', border: '1px solid var(--border-hairline)', fontSize: '0.84rem', lineHeight: 1.65 }}>
                              <div style={{ fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '6px' }}>ข้อมูลทีมและผู้ประสานงาน</div>
                              <div><strong>ชื่อทีม:</strong> {activeEvalSubmission.teamName || '-'}</div>
                              {activeEvalSubmission.affiliation && (
                                <div><strong>สังกัด / สถาบัน:</strong> {activeEvalSubmission.affiliation}</div>
                              )}
                              <div>
                                <strong>ผู้ประสานงานหลัก:</strong> {activeEvalSubmission.primaryCoordinator?.name || '-'}
                                {activeEvalSubmission.primaryCoordinator?.phone ? ` • โทร: ${activeEvalSubmission.primaryCoordinator.phone}` : ''}
                                {activeEvalSubmission.primaryCoordinator?.email ? ` • อีเมล: ${activeEvalSubmission.primaryCoordinator.email}` : ''}
                              </div>
                              {evalAdvName && (
                                <div><strong>อาจารย์ที่ปรึกษา:</strong> {evalAdvName}{evalAdvAff ? ` (${evalAdvAff})` : ''}</div>
                              )}
                            </div>

                            <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-surface)', border: '1px solid var(--border-hairline)', fontSize: '0.84rem', lineHeight: 1.65 }}>
                              <div style={{ fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '6px' }}>
                                รายชื่อสมาชิกทีม ({evalMembers.length} คน)
                              </div>
                              {evalMembers.length > 0 ? (
                                <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--ink-secondary)' }}>
                                  {evalMembers.map((m, i) => (
                                    <li key={i}>
                                      <strong>{m.fullName || '-'}</strong>
                                      {m.role ? ` (${m.role})` : ''}
                                      {m.memberStatus ? ` • ${MEMBER_STATUS_LABELS_TH[m.memberStatus] || m.memberStatus}` : ''}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <span style={{ color: 'var(--ink-muted)' }}>ไม่มีข้อมูลรายชื่อสมาชิกเพิ่มเติม</span>
                              )}
                            </div>
                          </div>

                          {activeEvalScreening.length > 0 && (
                            <div className="screening-chips-row">
                              {activeEvalScreening.map((b, idx) => (
                                <span key={idx} className={`screening-chip is-${b.tone || 'neutral'}`}>
                                  {b.label}
                                  {b.detail && (b.tone === 'warning' || b.label.includes('ต่อยอด')) ? `: ${b.detail}` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {activeEvalSubmission.abstractTh && (
                            <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-surface)', border: '1px solid var(--border-hairline)', fontSize: '0.86rem', color: 'var(--ink-primary)', lineHeight: 1.7 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--ink-secondary)', marginBottom: '6px' }}>บทคัดย่อโดยย่อ</div>
                              {activeEvalSubmission.abstractTh}
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: evalCoverUrl ? 'minmax(0, 1fr) 260px' : '1fr', gap: '14px', alignItems: 'start' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>เอกสารและสื่อประกอบการประเมิน</div>
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {getAssetUrl(activeEvalSubmission.artifacts?.proposalPdfUrl) && (
                                  <a href={getAssetUrl(activeEvalSubmission.artifacts.proposalPdfUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}>
                                    <FileText className="w-4 h-4" />
                                    <span>ข้อเสนอโครงการ (PDF)</span>
                                    <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {getAssetUrl(activeEvalSubmission.artifacts?.videoUrl) && (
                                  <a href={getAssetUrl(activeEvalSubmission.artifacts.videoUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}>
                                    <Play className="w-4 h-4" />
                                    <span>วิดีโอสาธิตผลงาน</span>
                                    <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {getAssetUrl(activeEvalSubmission.artifacts?.posterUrl) && (
                                  <a href={getAssetUrl(activeEvalSubmission.artifacts.posterUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem', borderColor: 'var(--honor-gold)', color: 'var(--honor-gold)' }}>
                                    <FileText className="w-4 h-4" />
                                    <span>โปสเตอร์ (รอบที่ 2)</span>
                                    <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {getAssetUrl(activeEvalSubmission.artifacts?.presentationUrl) && (
                                  <a href={getAssetUrl(activeEvalSubmission.artifacts.presentationUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}>
                                    <FileText className="w-4 h-4" />
                                    <span>สไลด์นำเสนอ</span>
                                    <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {evalCoverUrl && (
                                  <a href={evalCoverUrl} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}>
                                    <span>เปิดภาพต้นแบบเต็มจอ</span>
                                    <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {!getAssetUrl(activeEvalSubmission.artifacts?.proposalPdfUrl) &&
                                  !getAssetUrl(activeEvalSubmission.artifacts?.videoUrl) &&
                                  !getAssetUrl(activeEvalSubmission.artifacts?.posterUrl) &&
                                  !getAssetUrl(activeEvalSubmission.artifacts?.presentationUrl) &&
                                  !evalCoverUrl && (
                                  <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>ยังไม่มีเอกสารแนบจากผู้สมัคร</span>
                                )}
                              </div>
                            </div>

                            {evalCoverUrl && (
                              <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-hairline)', background: 'var(--bg-surface)' }}>
                                <img
                                  src={evalCoverUrl}
                                  alt={`ภาพต้นแบบ ${activeEvalSubmission.titleTh}`}
                                  style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', display: 'block' }}
                                />
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap', paddingTop: '10px', borderTop: '1px solid var(--border-hairline)' }}>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ minHeight: '44px' }}
                              onClick={() => closeEvalDrawerWithGuard()}
                            >
                              ปิดหน้าต่างนี้
                            </button>
                            {user?.role === 'ADMIN' ? (
                              <button
                                type="button"
                                className="btn-solid-primary"
                                style={{ minHeight: '44px' }}
                                onClick={() => setEvalPanelMode('evaluations')}
                              >
                                <UserCheck className="w-4 h-4" />
                                <span>ดูคะแนนรายกรรมการ ({activeEvalTotalCount})</span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn-solid-primary"
                                style={{ minHeight: '44px' }}
                                disabled={isActiveEvalRoundLocked}
                                title={activeEvalLockReason || undefined}
                                onClick={() => setEvalPanelMode('scoring')}
                              >
                                <CheckSquare className="w-4 h-4" />
                                <span>เริ่มให้คะแนนผลงานนี้</span>
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : user?.role === 'ADMIN' ? (
                        <div className="admin-inspector-wrap">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                            <div>
                              <span className="badge-category">{activeEvalSubmission.trackingCode}</span>{' '}
                              <strong style={{ color: 'var(--ink-primary)', fontSize: '1rem' }}>{activeEvalSubmission.titleTh}</strong>
                            </div>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}
                              onClick={() => setEditingAdminSubmission(activeEvalSubmission)}
                            >
                              แก้ไขข้อมูล / แนบไฟล์
                            </button>
                          </div>
                          <AdminEvaluationInspector
                            submission={activeEvalSubmission}
                            criteriaTree={activeEvalTree}
                            rubricCriteria={rubricCriteria}
                            initialRound={evalRound}
                            yearStatus={selectedJudgeYearStatus}
                            onDeleteEvaluation={handleDeleteEvaluation}
                            deletingId={deletingEvalId}
                          />
                        </div>
                      ) : (
                        <div className="judge-split-workspace">
                        {/* Left Pane: Project Brief, Abstract & Direct Artifacts */}
                        <div className="judge-split-brief">
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <span className="badge-category">{activeEvalSubmission.trackingCode}</span>
                            <span className="badge-category">{activeEvalCatName}</span>
                            <span className={`badge-royal ${activeEvalSubmission.isRoyalTrophy ? 'is-honor' : 'is-kmutnb'}`}>
                              {activeEvalSubmission.educationLevelNameTh || LEVEL_LABELS_TH[activeEvalSubmission.educationLevel] || activeEvalSubmission.educationLevel}
                            </span>
                            <span className="badge-category" style={{ background: 'var(--status-info-bg)', color: 'var(--status-info-ink)', borderColor: 'var(--status-info-border)' }}>
                              {activeEvalStatusMeta.label}
                            </span>
                          </div>

                          <div>
                            <h3 style={{ margin: '0 0 4px 0', color: 'var(--ink-primary)', fontSize: '1.05rem', lineHeight: 1.4 }}>
                              {activeEvalSubmission.titleTh}
                            </h3>
                            {activeEvalSubmission.titleEn && (
                              <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                                {activeEvalSubmission.titleEn}
                              </div>
                            )}
                          </div>

                          <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                            <div><strong>ทีม:</strong> {activeEvalSubmission.teamName || '-'}{activeEvalSubmission.affiliation ? ` • ${activeEvalSubmission.affiliation}` : ''}</div>
                            {activeEvalSubmission.primaryCoordinator?.name && (
                              <div><strong>ผู้ประสานงาน:</strong> {activeEvalSubmission.primaryCoordinator.name}</div>
                            )}
                            {evalAdvName && (
                              <div><strong>อาจารย์ที่ปรึกษา:</strong> {evalAdvName}{evalAdvAff ? ` (${evalAdvAff})` : ''}</div>
                            )}
                          </div>

                          {activeEvalScreening.length > 0 && (
                            <div className="screening-chips-row">
                              {activeEvalScreening.map((b, idx) => (
                                <span key={idx} className={`screening-chip is-${b.tone || 'neutral'}`}>
                                  {b.label}
                                  {b.detail && (b.tone === 'warning' || b.label.includes('ต่อยอด')) ? `: ${b.detail}` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {activeEvalSubmission.abstractTh && (
                            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-hairline)', fontSize: '0.84rem', color: 'var(--ink-primary)', lineHeight: 1.65 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: '4px' }}>บทคัดย่อโดยย่อ</div>
                              {activeEvalSubmission.abstractTh}
                            </div>
                          )}

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--ink-primary)' }}>เอกสารและสื่อประกอบการประเมิน</div>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              {getAssetUrl(activeEvalSubmission.artifacts?.proposalPdfUrl) && (
                                <a href={getAssetUrl(activeEvalSubmission.artifacts.proposalPdfUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}>
                                  <FileText className="w-4 h-4" />
                                  <span>ข้อเสนอโครงการ (PDF)</span>
                                  <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {getAssetUrl(activeEvalSubmission.artifacts?.videoUrl) && (
                                <a href={getAssetUrl(activeEvalSubmission.artifacts.videoUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}>
                                  <Play className="w-4 h-4" />
                                  <span>วิดีโอสาธิตผลงาน</span>
                                  <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {getAssetUrl(activeEvalSubmission.artifacts?.posterUrl) && (
                                <a href={getAssetUrl(activeEvalSubmission.artifacts.posterUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem', borderColor: 'var(--honor-gold)', color: 'var(--honor-gold)' }}>
                                  <FileText className="w-4 h-4" />
                                  <span>โปสเตอร์ (รอบที่ 2)</span>
                                  <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {getAssetUrl(activeEvalSubmission.artifacts?.presentationUrl) && (
                                <a href={getAssetUrl(activeEvalSubmission.artifacts.presentationUrl)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}>
                                  <FileText className="w-4 h-4" />
                                  <span>สไลด์นำเสนอ</span>
                                  <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {getAssetUrl(activeEvalSubmission.artifacts?.coverImage) && (
                                <a href={getAssetUrl(activeEvalSubmission.artifacts.coverImage)} target="_blank" rel="noreferrer" className="btn-outline-editorial" style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}>
                                  <span>ภาพประกอบผลงาน</span>
                                  <EditorialArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {!getAssetUrl(activeEvalSubmission.artifacts?.proposalPdfUrl) &&
                                !getAssetUrl(activeEvalSubmission.artifacts?.videoUrl) &&
                                !getAssetUrl(activeEvalSubmission.artifacts?.posterUrl) &&
                                !getAssetUrl(activeEvalSubmission.artifacts?.presentationUrl) &&
                                !getAssetUrl(activeEvalSubmission.artifacts?.coverImage) && (
                                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>ยังไม่มีเอกสารแนบจากผู้สมัคร</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right Pane: Round Picker + Rubric Scoring + Comment + Actions */}
                        <div className="judge-split-scoring">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                            <label htmlFor="eval-round-select" style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                              รอบการประเมินสำหรับผลงาน {activeEvalSubmission.trackingCode}:
                            </label>
                            <EditorialSelect
                              id="eval-round-select"
                              size="compact"
                              ariaLabel="เลือกรอบการประเมิน"
                              style={{ width: 'auto', minWidth: '220px', maxWidth: '100%' }}
                              value={evalRound}
                              onChange={val => {
                                if (val === evalRound) return;
                                if (isEvalDirty) {
                                  setConfirmModal({
                                    title: 'ยังไม่ได้บันทึกคะแนนรอบปัจจุบัน',
                                    message: `ต้องการละทิ้งคะแนนที่แก้ไขค้างไว้ใน${ROUND_LABELS_TH[evalRound] || evalRound} แล้วสลับไป${ROUND_LABELS_TH[val] || val} หรือไม่?`,
                                    confirmLabel: 'สลับรอบและละทิ้งการแก้ไข',
                                    cancelLabel: 'กลับไปบันทึก',
                                    tone: 'danger',
                                    onConfirm: () => {
                                      setConfirmModal(null);
                                      openEvaluationDrawer(activeEvalSubmission, val);
                                    }
                                  });
                                } else {
                                  openEvaluationDrawer(activeEvalSubmission, val);
                                }
                              }}
                              options={[
                                {
                                  value: 'ROUND_1',
                                  label: 'รอบที่ 1 (คัดเลือกเอกสาร)',
                                  disabled: !activeEvalRoundGate.ROUND_1,
                                  description: activeEvalRoundGate.ROUND_1 ? undefined : activeEvalRoundGate.reasons?.ROUND_1,
                                },
                                {
                                  value: 'ROUND_2',
                                  label: 'รอบที่ 2 (ออนไลน์ + POSTER)',
                                  disabled: !activeEvalRoundGate.ROUND_2,
                                  description: activeEvalRoundGate.ROUND_2 ? undefined : activeEvalRoundGate.reasons?.ROUND_2,
                                },
                                {
                                  value: 'ROUND_3',
                                  label: 'รอบที่ 3 (รอบชิงชนะเลิศ)',
                                  disabled: !activeEvalRoundGate.ROUND_3,
                                  description: activeEvalRoundGate.ROUND_3 ? undefined : activeEvalRoundGate.reasons?.ROUND_3,
                                },
                              ]}
                            />
                          </div>

                          {isActiveEvalRoundLocked && (
                            <div role="note" className="editorial-alert-error" style={{ marginBottom: '12px' }}>
                              {activeEvalLockReason}
                            </div>
                          )}

                          <div style={{ marginBottom: '14px' }}>
                            <JudgeScoringPanel
                              criteriaTree={activeEvalTree}
                              round={evalRound}
                              scores={evalScores}
                              onChange={setEvalScores}
                              rubricCriteria={rubricCriteria}
                              categoryNameTh={activeEvalCatName}
                              showLivePreview={true}
                              disabled={evalSaving || isActiveEvalRoundLocked}
                              missingLeafCodes={evalMissingLeafCodes}
                              showValidation={evalShowValidation}
                            />
                          </div>

                          <div className="form-group" style={{ marginBottom: '12px' }}>
                            <label htmlFor="judge-eval-comment" className="form-label" style={{ fontSize: '0.82rem' }}>
                              ข้อเสนอแนะจากกรรมการ (Feedback / Comment)
                            </label>
                            <textarea
                              id="judge-eval-comment"
                              className="form-input"
                              rows={3}
                              placeholder="ระบุจุดเด่นหรือข้อเสนอแนะเพื่อพัฒนาผลงาน..."
                              value={evalComment}
                              onChange={e => setEvalComment(e.target.value)}
                            />
                          </div>

                          {evalShowValidation && judgingError && (
                            <div role="alert" className="editorial-alert-error" style={{ marginBottom: '12px' }}>
                              {judgingError}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ minHeight: '44px' }}
                              onClick={() => closeEvalDrawerWithGuard()}
                            >
                              ยกเลิก
                            </button>
                            <button type="submit" className="btn-solid-primary" style={{ minHeight: '44px' }} disabled={evalSaving || isActiveEvalRoundLocked}>
                              <Save className="w-4 h-4" />
                              <span>{evalSaving ? 'กำลังบันทึกคะแนน...' : 'ยืนยันการบันทึกคะแนน'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ minHeight: '44px', borderColor: 'var(--kmutnb-vermilion)', color: 'var(--kmutnb-vermilion)' }}
                              disabled={evalSaving || isActiveEvalRoundLocked}
                              onClick={() => handleSaveEvaluation(null, { saveAndNext: true })}
                            >
                              <span>บันทึกและไปผลงานถัดไป</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                      )}
                    </form>
                  );
                })()}

                {/* Submission Cards List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {!judgingLoading && filteredQueueSubmissions.length === 0 && (
                    <div className="admin-panel-section" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
                      <p style={{ margin: '0 0 10px 0' }}>ไม่พบผลงานที่ตรงกับเงื่อนไขการกรองในขณะนี้</p>
                      {(judgeSearchQuery || judgeUnscoredOnly || judgeCategoryFilters.length > 0 || judgeLevelFilters.length > 0 || (user?.role === 'ADMIN' ? judgeRoundFilter !== 'all' : judgeRoundFilter !== 'ROUND_1')) && (
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ minHeight: '44px', fontSize: '0.84rem' }}
                          onClick={() => {
                            setJudgeSearchQuery('');
                            setJudgeUnscoredOnly(false);
                            setJudgeCategoryFilters([]);
                            setJudgeLevelFilters([]);
                            setJudgeRoundFilter(user?.role === 'ADMIN' ? 'all' : 'ROUND_1');
                          }}
                        >
                          ล้างตัวกรองทั้งหมด
                        </button>
                      )}
                    </div>
                  )}
                  {filteredQueueSubmissions.map(sub => {
                      const rawStats = sub.roundSummaries?.[activeSummaryRound] || sub.evaluationSummary?.[activeSummaryRound] || { count: 0, avgScore: null };
                      const roundAvg = rawStats.avgScore ?? rawStats.averageWeightedTotal ?? null;
                      const screeningBadges = getScreeningSummaryBadges(sub);
                      const isAbstractExpanded = Boolean(expandedAbstractIds[sub.id]);
                      const hasMyScore = hasJudgeScoredRound(sub, activeSummaryRound);
                      const statusMeta = getSubmissionStatusMeta(sub.status);
                      const statusStyleByTone = {
                        success: { background: 'var(--status-success-bg)', color: 'var(--status-success-ink)', border: '1px solid var(--status-success-border)' },
                        warn: { background: 'var(--status-warn-bg)', color: 'var(--status-warn-ink)', border: '1px solid var(--status-warn-border)' },
                        danger: { background: 'var(--status-error-bg)', color: 'var(--status-error-ink)', border: '1px solid var(--status-error-border)' },
                        info: { background: 'var(--status-info-bg)', color: 'var(--status-info-ink)', border: '1px solid var(--status-info-border)' },
                        honor: { background: 'var(--status-warn-bg)', color: 'var(--honor-gold)', border: '1px solid var(--status-warn-border)' },
                        neutral: { background: 'var(--bg-card)', color: 'var(--ink-secondary)', border: '1px solid var(--border-hairline)' }
                      }[statusMeta.tone || 'neutral'];
                      const advName = String(sub.advisor?.name ?? sub.advisorName ?? '').trim();
                      const advAffiliation = String(sub.advisor?.affiliation ?? sub.advisorAffiliation ?? '').trim();
                      const advPhone = String(sub.advisor?.phone ?? sub.advisorPhone ?? '').trim();
                      const advEmail = String(sub.advisor?.email ?? sub.advisorEmail ?? '').trim();
                      const hasAnyAdvisor = Boolean(advName || advAffiliation || advPhone || advEmail);
                      const isBelowHigherMissingAdvisor =
                        sub.educationLevel === 'below_higher' &&
                        !(advName && advAffiliation && advPhone && advEmail);
                      const isReassignOpen = reassignOpenId === sub.id;
                      const confirmForSub =
                        reassignConfirmState?.submissionId === sub.id ? reassignConfirmState : null;
                      const isPassedScreening = ['UNDER_REVIEW', 'PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(sub.status);
                      const isPassedRound1 = sub.round1Status === 'PASSED' || ['PASSED_FIRST_ROUND', 'FINALIST', 'AWARDED'].includes(sub.status);
                      const isPassedRound2 = sub.round2Status === 'PASSED' || ['FINALIST', 'AWARDED'].includes(sub.status);
                      const isRejected = sub.status === 'REJECTED';
                      const isDraft = sub.status === 'DRAFT';
                      const isBulkSelected = selectedBulkSubIds.includes(sub.id);
                      const myRoundEval = Array.isArray(sub.myEvaluations)
                        ? sub.myEvaluations.find(ev => ev.round === activeSummaryRound)
                        : sub.myEvaluations?.[activeSummaryRound];
                      const myScore =
                        myRoundEval?.weightedTotal !== undefined && myRoundEval?.weightedTotal !== null
                          ? Number(myRoundEval.weightedTotal)
                          : null;
                      const roundEligibility = getRoundGate(sub);
                      const isYearCompleted = selectedJudgeYearStatus === 'COMPLETED';
                      const isRoundEligible = Boolean(roundEligibility[activeSummaryRound]);
                      const scoreLockReason = isYearCompleted
                        ? 'ปีการแข่งขันสิ้นสุดแล้ว ไม่สามารถบันทึกหรือแก้ไขคะแนนได้'
                        : (!isRoundEligible ? (roundEligibility.reasons?.[activeSummaryRound] || 'ผลงานยังไม่ผ่านเกณฑ์รอบก่อนหน้า') : '');
                      const totalEvalCount = ['ROUND_1', 'ROUND_2', 'ROUND_3'].reduce(
                        (acc, r) => acc + Number(sub.roundSummaries?.[r]?.count || 0),
                        0
                      );

                      return (
                        <div
                          key={sub.id}
                          className={`admin-panel-section ${isBulkSelected ? 'is-bulk-selected' : ''}`}
                          style={{ background: 'var(--bg-surface)' }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                              <div style={{ flex: '1 1 480px', minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                                  {user?.role === 'ADMIN' && (
                                    <label className="admin-card-checkbox" title={`เลือกผลงาน ${sub.trackingCode}`}>
                                      <input
                                        type="checkbox"
                                        aria-label={`เลือกผลงาน ${sub.trackingCode}`}
                                        checked={isBulkSelected}
                                        onChange={() => {
                                          setSelectedBulkSubIds(prev =>
                                            prev.includes(sub.id)
                                              ? prev.filter(id => id !== sub.id)
                                              : [...prev, sub.id]
                                          );
                                        }}
                                      />
                                    </label>
                                  )}
                                  <span className="badge-category">{sub.trackingCode}</span>
                                  <span className="badge-category">
                                    {sub.categoryNameTh || CATEGORY_LABELS_TH[sub.category] || sub.category}
                                  </span>
                                  <span className={`badge-royal ${sub.isRoyalTrophy ? 'is-honor' : 'is-kmutnb'}`}>
                                    {sub.educationLevelNameTh || LEVEL_LABELS_TH[sub.educationLevel] || sub.educationLevel} • {sub.trophyShortTh || (sub.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.')}
                                  </span>
                                  <span style={{ fontSize: '0.76rem', padding: '2px 8px', borderRadius: '999px', background: sub.hasPoster ? 'var(--status-success-bg)' : 'var(--status-warn-bg)', color: sub.hasPoster ? 'var(--status-success-ink)' : 'var(--status-warn-ink)', border: `1px solid ${sub.hasPoster ? 'var(--status-success-border)' : 'var(--status-warn-border)'}`, fontWeight: 700 }}>
                                    {sub.hasPoster ? 'ส่ง POSTER แล้ว' : 'ยังไม่ส่ง POSTER'}
                                  </span>
                                  <span style={{ fontSize: '0.76rem', padding: '2px 10px', borderRadius: '999px', fontWeight: 700, ...statusStyleByTone }}>
                                    {statusMeta.label}
                                  </span>
                                  {sub.status === 'AWARDED' && (sub.awardNameTh || sub.round3Result) && (
                                    <span style={{ fontSize: '0.76rem', padding: '2px 10px', borderRadius: '999px', fontWeight: 700, background: 'rgba(181, 137, 46, 0.14)', border: '1px solid var(--honor-gold)', color: 'var(--honor-gold)' }}>
                                      {sub.awardNameTh || sub.round3Result}
                                    </span>
                                  )}
                                  {hasMyScore && (
                                    <span style={{ fontSize: '0.76rem', padding: '2px 8px', borderRadius: '999px', background: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)', color: 'var(--status-success-ink)', fontWeight: 700 }}>
                                      ประเมินแล้ว ✓
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontWeight: 700, color: 'var(--ink-primary)', fontSize: '1rem', lineHeight: 1.45 }}>{sub.titleTh}</div>
                                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '3px' }}>
                                  ทีม {sub.teamName}{sub.affiliation ? ` • ${sub.affiliation}` : ''}
                                </div>
                              </div>

                              {user?.role === 'ADMIN' ? (
                                <div style={{ textAlign: 'right', fontSize: '0.82rem', color: 'var(--ink-secondary)', flexShrink: 0 }}>
                                  <div>
                                    คะแนนเฉลี่ย ({ROUND_LABELS_TH[activeSummaryRound] || activeSummaryRound}):{' '}
                                    <strong className="eas-num" style={{ color: 'var(--honor-gold)', fontSize: '0.98rem' }}>
                                      {roundAvg !== null ? `${Number(roundAvg).toFixed(2)} / 100` : 'ยังไม่มีผลประเมิน'}
                                    </strong>{' '}
                                    ({rawStats.count || 0} กรรมการ)
                                  </div>
                                  {(rawStats.count || 0) > 1 && (
                                    <div className="eas-queue-stats-row eas-num" style={{ justifyContent: 'flex-end' }}>
                                      <span>
                                        SD:{' '}
                                        <strong>
                                          {rawStats.sd !== null && rawStats.sd !== undefined
                                            ? Number(rawStats.sd).toFixed(2)
                                            : '—'}
                                        </strong>
                                      </span>
                                      <span>•</span>
                                      <span>
                                        Trimmed Mean:{' '}
                                        <strong>
                                          {(rawStats.count || 0) >= 3 &&
                                          rawStats.trimmedMean !== null &&
                                          rawStats.trimmedMean !== undefined
                                            ? Number(rawStats.trimmedMean).toFixed(2)
                                            : '— (≥3 กรรมการ)'}
                                        </strong>
                                      </span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div style={{ textAlign: 'right', fontSize: '0.82rem', color: 'var(--ink-secondary)', flexShrink: 0 }}>
                                  <div>
                                    คะแนนของคุณ ({ROUND_LABELS_TH[activeSummaryRound] || activeSummaryRound}):{' '}
                                    <strong
                                      className="eas-num"
                                      style={{
                                        color: myScore !== null ? 'var(--honor-gold)' : 'var(--ink-muted)',
                                        fontSize: '0.98rem'
                                      }}
                                    >
                                      {myScore !== null ? `${myScore.toFixed(2)} / 100` : 'ยังไม่ได้ประเมิน'}
                                    </strong>
                                  </div>
                                  {scoreLockReason && (
                                    <div style={{ marginTop: '4px' }}>
                                      <span className="screening-chip is-warning" title={scoreLockReason}>
                                        {isYearCompleted ? 'ปิดรับคะแนนแล้ว' : 'ยังไม่เปิดให้คะแนนรอบนี้'}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {sub.abstractTh && (
                              <div className="queue-abstract-box" style={{ marginTop: 0 }}>
                                <div className={`queue-abstract-text ${isAbstractExpanded ? '' : 'is-clamped'}`}>
                                  {sub.abstractTh}
                                </div>
                                {sub.abstractTh.length > 110 && (
                                  <button
                                    type="button"
                                    className="queue-abstract-toggle"
                                    onClick={() =>
                                      setExpandedAbstractIds(prev => ({
                                        ...prev,
                                        [sub.id]: !prev[sub.id]
                                      }))
                                    }
                                  >
                                    {isAbstractExpanded ? 'ย่อ' : 'ดูเพิ่มเติม'}
                                  </button>
                                )}
                              </div>
                            )}

                            {screeningBadges.length > 0 && (
                              <div className="screening-chips-row" style={{ marginTop: 0 }}>
                                {screeningBadges.map((b, idx) => (
                                  <span
                                    key={idx}
                                    className={`screening-chip is-${b.tone || 'neutral'}`}
                                    title={b.detail || b.label}
                                  >
                                    {b.label}
                                    {b.detail && (b.tone === 'warning' || b.label.includes('ต่อยอด'))
                                      ? `: ${b.detail}`
                                      : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="queue-contact-strip" style={{ marginTop: 0 }}>
                              <div>
                                <strong>ผู้ประสานงานหลัก:</strong> {sub.primaryCoordinator?.name || '-'}{' '}
                                • <strong>โทร:</strong> {sub.primaryCoordinator?.phone || '-'}{' '}
                                • <strong>อีเมล:</strong> {sub.primaryCoordinator?.email || '-'}
                              </div>
                              {(hasAnyAdvisor || isBelowHigherMissingAdvisor) && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  {hasAnyAdvisor && (
                                    <span>
                                      <strong>อาจารย์ที่ปรึกษา:</strong> {advName || '-'}
                                      {advAffiliation ? ` (${advAffiliation})` : ''}
                                      {advPhone ? ` • โทร: ${advPhone}` : ''}
                                      {advEmail ? ` • อีเมล: ${advEmail}` : ''}
                                    </span>
                                  )}
                                  {isBelowHigherMissingAdvisor && (
                                    <span className="screening-chip is-danger">
                                      ขาดข้อมูลอาจารย์ที่ปรึกษาครบถ้วน
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.8rem' }}>
                              {getAssetUrl(sub.artifacts?.proposalPdfUrl) && (
                                <a href={getAssetUrl(sub.artifacts.proposalPdfUrl)} target="_blank" rel="noreferrer" className="queue-artifact-link">
                                  เปิดข้อเสนอโครงการ (PDF)
                                </a>
                              )}
                              {getAssetUrl(sub.artifacts?.videoUrl) && (
                                <a href={getAssetUrl(sub.artifacts.videoUrl)} target="_blank" rel="noreferrer" className="queue-artifact-link">
                                  เปิดวิดีโอสาธิต
                                </a>
                              )}
                              {getAssetUrl(sub.artifacts?.posterUrl) && (
                                <a href={getAssetUrl(sub.artifacts.posterUrl)} target="_blank" rel="noreferrer" className="queue-artifact-link" style={{ color: 'var(--honor-gold)' }}>
                                  เปิดไฟล์โปสเตอร์ (รอบที่ 2)
                                </a>
                              )}
                            </div>

                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-hairline)' }}>
                              <button
                                type="button"
                                className="btn-outline-editorial"
                                style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                onClick={() => handleQueueOpenDrawer(sub, activeSummaryRound, 'dossier')}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>ดูรายละเอียด</span>
                              </button>
                              {user?.role === 'ADMIN' ? (
                                <button
                                  type="button"
                                  className="btn-solid-primary"
                                  style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                  onClick={() => handleQueueOpenDrawer(sub, activeSummaryRound, 'evaluations')}
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>ดูแฟ้มและคะแนนรายกรรมการ ({totalEvalCount})</span>
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="btn-solid-primary"
                                    disabled={!isRoundEligible || isYearCompleted}
                                    title={scoreLockReason || undefined}
                                    style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                    onClick={() => handleQueueOpenDrawer(sub, activeSummaryRound, 'scoring')}
                                  >
                                    <CheckSquare className="w-3.5 h-3.5" />
                                    <span>{hasMyScore ? 'แก้ไขคะแนน (0–5)' : getSubmissionCriteriaTree(sub) ? 'ให้คะแนน (0–5)' : 'ให้คะแนนรูบริก (1-5)'}</span>
                                  </button>
                                  {scoreLockReason && (
                                    <span style={{ fontSize: '0.76rem', color: 'var(--status-warn-ink)' }}>
                                      {scoreLockReason}
                                    </span>
                                  )}
                                </>
                              )}

                              {user?.role === 'ADMIN' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{ padding: '6px 10px', fontSize: '0.76rem', minHeight: '44px' }}
                                    onClick={() => setEditingAdminSubmission(sub)}
                                  >
                                    แก้ไข/แนบไฟล์
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{ padding: '6px 10px', fontSize: '0.76rem', minHeight: '44px' }}
                                    onClick={() => {
                                      if (isReassignOpen) {
                                        setReassignOpenId('');
                                        setReassignConfirmState(null);
                                      } else {
                                        setReassignOpenId(sub.id);
                                        setReassignTargetCategory(sub.category || '');
                                        setReassignConfirmState(null);
                                        window.setTimeout(() => {
                                          document.getElementById(`reassign-panel-${sub.id}`)?.scrollIntoView({
                                            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                                            block: 'nearest'
                                          });
                                        }, 50);
                                      }
                                    }}
                                  >
                                    ย้ายหมวดหมู่
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{
                                      padding: '6px 10px',
                                      fontSize: '0.76rem',
                                      minHeight: '44px',
                                      ...(isPassedScreening ? { background: 'var(--status-success-bg)', borderColor: 'var(--status-success-border)', color: 'var(--status-success-ink)' } : {})
                                    }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'ยืนยันการผ่านตรวจคัดกรอง',
                                        message: `ต้องการปรับสถานะผลงาน ${sub.trackingCode} ("${sub.titleTh}") เป็น "อยู่ระหว่างพิจารณา" หรือไม่?`,
                                        showFeedbackInput: true,
                                        feedbackLabel: 'หมายเหตุ / ข้อเสนอแนะถึงผู้สมัคร (ถ้ามี)',
                                        feedbackPlaceholder: 'เช่น เอกสารครบถ้วน เข้าสู่ขั้นตอนการประเมินรอบที่ 1...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ยืนยันผ่านคัดกรอง',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'primary',
                                        onConfirm: (nextFeedback) => {
                                          setConfirmModal(null);
                                          handleAdminStatusAdvance(
                                            sub.id,
                                            { status: 'UNDER_REVIEW', feedback: nextFeedback },
                                            `ผ่านตรวจคัดกรอง: ${sub.trackingCode}`
                                          );
                                        }
                                      })
                                    }
                                  >
                                    {isPassedScreening ? '✓ ผ่านคัดกรองแล้ว' : 'ผ่านคัดกรอง'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{
                                      padding: '6px 10px',
                                      fontSize: '0.76rem',
                                      minHeight: '44px',
                                      ...(isPassedRound1 ? { background: 'var(--status-success-bg)', borderColor: 'var(--status-success-border)', color: 'var(--status-success-ink)' } : {})
                                    }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'ยืนยันการเลื่อนสถานะผ่านรอบที่ 1',
                                        message: `ต้องการอนุมัติให้ผลงาน ${sub.trackingCode} ("${sub.titleTh}") ผ่านรอบที่ 1 เพื่อส่งโปสเตอร์ในรอบที่ 2 หรือไม่?`,
                                        showFeedbackInput: true,
                                        feedbackLabel: 'ข้อเสนอแนะจากคณะกรรมการรอบที่ 1 (ถ้ามี)',
                                        feedbackPlaceholder: 'เช่น ผ่านเข้ารอบที่ 2 กรุณาอัปโหลดไฟล์โปสเตอร์และสไลด์นำเสนอ...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ยืนยันผ่านรอบ 1',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'primary',
                                        onConfirm: (nextFeedback) => {
                                          setConfirmModal(null);
                                          handleAdminStatusAdvance(
                                            sub.id,
                                            { status: 'PASSED_FIRST_ROUND', round1Status: 'PASSED', feedback: nextFeedback },
                                            `ผ่านรอบที่ 1: ${sub.trackingCode}`
                                          );
                                        }
                                      })
                                    }
                                  >
                                    {isPassedRound1 ? '✓ ผ่านรอบ 1 แล้ว' : 'ผ่านรอบ 1'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{
                                      padding: '6px 10px',
                                      fontSize: '0.76rem',
                                      minHeight: '44px',
                                      ...(isPassedRound2 ? { background: 'var(--status-success-bg)', borderColor: 'var(--status-success-border)', color: 'var(--status-success-ink)' } : {})
                                    }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'ยืนยันการเลื่อนสถานะเข้ารอบชิงชนะเลิศ',
                                        message: `ต้องการอนุมัติให้ผลงาน ${sub.trackingCode} ("${sub.titleTh}") ผ่านรอบที่ 2 เข้าสู่รอบชิงชนะเลิศ (Finalist) หรือไม่?`,
                                        showFeedbackInput: true,
                                        feedbackLabel: 'ข้อเสนอแนะจากคณะกรรมการรอบที่ 2 (ถ้ามี)',
                                        feedbackPlaceholder: 'เช่น ผ่านเข้ารอบชิงชนะเลิศ เตรียมนำเสนอต้นแบบในรอบตัดสิน...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ยืนยันเข้ารอบชิงชนะเลิศ',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'primary',
                                        onConfirm: (nextFeedback) => {
                                          setConfirmModal(null);
                                          handleAdminStatusAdvance(
                                            sub.id,
                                            { status: 'FINALIST', round1Status: 'PASSED', round2Status: 'PASSED', feedback: nextFeedback },
                                            `ผ่านรอบที่ 2 (เข้ารอบชิงชนะเลิศ): ${sub.trackingCode}`
                                          );
                                        }
                                      })
                                    }
                                  >
                                    {isPassedRound2 ? '✓ เข้ารอบชิงแล้ว' : 'ผ่านรอบ 2 (ชิงชนะเลิศ)'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{ padding: '6px 10px', fontSize: '0.76rem', minHeight: '44px', borderColor: 'var(--honor-gold)', color: 'var(--honor-gold)' }}
                                    onClick={() =>
                                      setConfirmModal({
                                        type: 'award_winner',
                                        title: `มอบรางวัลให้ผลงาน ${sub.trackingCode}`,
                                        message: `เลือกระดับรางวัลสำหรับ "${sub.titleTh}" (${sub.trophyShortTh || (sub.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.')})`,
                                        submission: sub,
                                        awardTier: sub.awardTier || 'GRAND_WINNER',
                                        prizeDetails: sub.prizeDetails || '',
                                        showFeedbackInput: true,
                                        feedbackLabel: 'ความเห็นคณะกรรมการ / คำประกาศเกียรติคุณ (ถ้ามี)',
                                        feedbackPlaceholder: 'ระบุจุดเด่นของผลงานที่ได้รับรางวัล...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ยืนยันการมอบรางวัล',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'primary',
                                      })
                                    }
                                  >
                                    มอบรางวัล ({sub.trophyShortTh || (sub.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.')})
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    disabled={isDraft}
                                    style={{ padding: '6px 10px', fontSize: '0.76rem', minHeight: '44px', borderColor: 'var(--status-warn-border)', color: 'var(--status-warn-ink)' }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'ส่งผลงานกลับให้ผู้สมัครแก้ไข',
                                        message: `ต้องการเปลี่ยนสถานะผลงาน ${sub.trackingCode} ("${sub.titleTh}") กลับเป็น "ฉบับร่าง (Draft)" เพื่อให้ผู้สมัครแก้ไขและส่งใหม่หรือไม่?`,
                                        showFeedbackInput: true,
                                        feedbackLabel: 'ระบุรายการที่ต้องแก้ไขให้ผู้สมัครทราบ *',
                                        feedbackPlaceholder: 'เช่น กรุณาแนบข้อมูลอาจารย์ที่ปรึกษาและไฟล์ PDF ฉบับสมบูรณ์ใหม่...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ส่งกลับแก้ไข (Draft)',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'primary',
                                        onConfirm: (nextFeedback) => {
                                          setConfirmModal(null);
                                          handleAdminStatusAdvance(
                                            sub.id,
                                            { status: 'DRAFT', feedback: nextFeedback },
                                            `ส่งผลงานกลับแก้ไข (Draft): ${sub.trackingCode}`
                                          );
                                        }
                                      })
                                    }
                                  >
                                    {isDraft ? 'อยู่ในฉบับร่าง' : 'ส่งกลับแก้ไข (Draft)'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    disabled={isRejected}
                                    style={{
                                      padding: '6px 10px',
                                      fontSize: '0.76rem',
                                      minHeight: '44px',
                                      borderColor: 'var(--status-error-border)',
                                      color: 'var(--status-error-ink)',
                                      ...(isRejected ? { background: 'var(--status-error-bg)' } : {})
                                    }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: 'ยืนยันไม่ผ่านการคัดเลือก',
                                        message: `ต้องการปรับสถานะผลงาน ${sub.trackingCode} ("${sub.titleTh}") เป็น "ไม่ผ่านการคัดเลือก" หรือไม่?`,
                                        showFeedbackInput: true,
                                        feedbackLabel: 'เหตุผล / ข้อเสนอแนะแจ้งผู้สมัคร (ถ้ามี)',
                                        feedbackPlaceholder: 'เช่น ผลงานยังไม่เข้าเกณฑ์คุณสมบัติระดับการแข่งขันหรือข้อมูลไม่ครบถ้วน...',
                                        feedbackValue: sub.feedback || '',
                                        confirmLabel: 'ยืนยันไม่ผ่านคัดกรอง',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'danger',
                                        onConfirm: (nextFeedback) => {
                                          setConfirmModal(null);
                                          handleAdminStatusAdvance(
                                            sub.id,
                                            { status: 'REJECTED', feedback: nextFeedback },
                                            `บันทึกสถานะไม่ผ่านคัดกรอง: ${sub.trackingCode}`
                                          );
                                        }
                                      })
                                    }
                                  >
                                    {isRejected ? '✕ ไม่ผ่านคัดกรองแล้ว' : 'ไม่ผ่านคัดกรอง'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    disabled={isYearCompleted}
                                    title={isYearCompleted ? 'ปีการแข่งขันสิ้นสุดแล้ว ไม่สามารถลบผลงานได้' : `ลบผลงาน ${sub.trackingCode}`}
                                    style={{
                                      padding: '6px 10px',
                                      fontSize: '0.76rem',
                                      minHeight: '44px',
                                      borderColor: 'var(--status-error-border)',
                                      color: 'var(--status-error-ink)'
                                    }}
                                    onClick={() =>
                                      setConfirmModal({
                                        title: `ยืนยันการลบผลงาน ${sub.trackingCode}`,
                                        message: `ต้องการลบผลงาน "${sub.titleTh}" ออกจากระบบหรือไม่? (หากมีผลประเมินหรือสถานะได้รับรางวัล ระบบจะถามยืนยันอีกครั้ง)`,
                                        confirmLabel: 'ลบผลงาน',
                                        cancelLabel: 'ยกเลิก',
                                        tone: 'danger',
                                        onConfirm: () => {
                                          setConfirmModal(null);
                                          handleAdminDeleteSubmission(sub, false);
                                        }
                                      })
                                    }
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>ลบผลงาน</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {user?.role === 'ADMIN' && isReassignOpen && (
                            <div id={`reassign-panel-${sub.id}`} className="admin-reassign-panel">
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                                  ย้ายหมวดหมู่ผลงาน ({sub.trackingCode}):
                                </strong>
                                <div style={{ flex: '1 1 280px', minWidth: '220px' }}>
                                  <EditorialSelect
                                    size="compact"
                                    searchable
                                    clearable={false}
                                    ariaLabel={`เลือกหมวดหมู่ปลายทางสำหรับ ${sub.trackingCode}`}
                                    value={reassignTargetCategory}
                                    onChange={(val) => {
                                      setReassignTargetCategory(val);
                                      setReassignConfirmState(null);
                                    }}
                                    options={judgeDynamicCategories.map((cat) => ({
                                      value: cat.code || cat.id,
                                      label: formatCategoryOptionLabel(cat),
                                    }))}
                                  />
                                </div>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    disabled={
                                      reassignSaving ||
                                      !reassignTargetCategory ||
                                      reassignTargetCategory === (sub.categoryCode || sub.category)
                                    }
                                    className="btn-solid-primary"
                                    style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                    onClick={() => handleAdminCategoryReassign(sub.id, reassignTargetCategory, false)}
                                  >
                                    {reassignSaving ? 'กำลังบันทึก...' : 'บันทึกการย้ายหมวด'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline-editorial"
                                    style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                    onClick={() => {
                                      setReassignOpenId('');
                                      setReassignConfirmState(null);
                                    }}
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              </div>

                              {confirmForSub && (
                                <div className="admin-reassign-confirm-box" role="alert">
                                  <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                                    {confirmForSub.message}
                                  </div>
                                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      disabled={reassignSaving}
                                      className="btn-solid-primary"
                                      style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                      onClick={() =>
                                        handleAdminCategoryReassign(
                                          sub.id,
                                          confirmForSub.targetCategory,
                                          true
                                        )
                                      }
                                    >
                                      ยืนยันย้ายหมวดและล้างคะแนนเดิม
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-outline-editorial"
                                      style={{ padding: '6px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                                      onClick={() => setReassignConfirmState(null)}
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
              );
            })()}

            {/* TAB 1B: JUDGING LEADERBOARD & TIE-AWARE RANKING (ADMIN ONLY) */}
            {judgingTab === 'leaderboard' && user?.role === 'ADMIN' && (
              <JudgingLeaderboardPanel
                year={Number(selectedJudgeYear)}
                categories={visibleJudgeCategories}
                educationLevels={judgeDynamicLevels}
                round={leaderboardRound}
                onRoundChange={setLeaderboardRound}
                apiBase={API_BASE}
                authToken={authToken}
                refreshKey={leaderboardRefreshKey}
                isAdmin={user?.role === 'ADMIN'}
                onBulkStatusChange={handleBulkStatusChange}
                bulkBusy={bulkStatusBusy}
                onSelectSubmission={(entry) => {
                  const matched = judgingSubmissions.find(
                    s => s.id === entry.submissionId || s.trackingCode === entry.trackingCode
                  );
                  if (matched) {
                    setJudgingTab('queue');
                    openEvaluationDrawer(matched, leaderboardRound, 'dossier');
                  }
                }}
              />
            )}

            {/* TAB 2: ADMIN JUDGE MANAGEMENT & CATEGORY ASSIGNMENT */}
            {judgingTab === 'judges' && user?.role === 'ADMIN' && (
              <div>
                <form
                  noValidate
                  onSubmit={handleCreateOrUpdateJudge}
                  className="admin-panel-section"
                  style={{ marginBottom: '18px' }}
                >
                  <h3 style={{ margin: '0 0 12px 0', color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                    เพิ่มกรรมการและผูกเข้ากับกลุ่มนวัตกรรม (ไม่ต้องจัดการเป็นรายชิ้นงาน)
                  </h3>
                  <div className="form-grid-2 form-row-gap">
                    <div className="form-group">
                      <label htmlFor="judge-name" className="form-label">ชื่อ-นามสกุลกรรมการ *</label>
                      <input
                        id="judge-name"
                        type="text"
                        required
                        className="form-input"
                        placeholder="เช่น ผศ.ดร.สมชาย วิชาการ"
                        value={newJudgeForm.fullName}
                        onChange={e => setNewJudgeForm(prev => ({ ...prev, fullName: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="judge-email" className="form-label">อีเมลสำหรับเข้าสู่ระบบกรรมการ *</label>
                      <input
                        id="judge-email"
                        type="email"
                        required
                        className="form-input"
                        placeholder="judge@kmutnb.ac.th"
                        value={newJudgeForm.email}
                        onChange={e => setNewJudgeForm(prev => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="judge-password" className="form-label">รหัสผ่านเริ่มต้น (ไม่บังคับ — เว้นว่างให้ระบบสุ่ม 16 ตัวอักษร)</label>
                      <input
                        id="judge-password"
                        type="password"
                        minLength={8}
                        className="form-input"
                        placeholder="เว้นว่างเพื่อให้ระบบสุ่มรหัสผ่านชั่วคราว"
                        value={newJudgeForm.password}
                        onChange={e => setNewJudgeForm(prev => ({ ...prev, password: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="judge-institution" className="form-label">สังกัด / คณะ / หน่วยงาน</label>
                      <input
                        id="judge-institution"
                        type="text"
                        className="form-input"
                        placeholder="เช่น คณะวิศวกรรมศาสตร์ มจพ."
                        value={newJudgeForm.institution}
                        onChange={e => setNewJudgeForm(prev => ({ ...prev, institution: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="judge-phone" className="form-label">เบอร์โทรศัพท์ติดต่อ (ไม่บังคับ)</label>
                      <input
                        id="judge-phone"
                        type="tel"
                        className="form-input"
                        placeholder="เช่น 081-234-5678"
                        value={newJudgeForm.phone || ''}
                        onChange={e => setNewJudgeForm(prev => ({ ...prev, phone: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div style={{ marginBottom: '12px' }}>
                    <div role="group" aria-label="รอบที่มอบหมาย" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>มอบหมายสำหรับ:</span>
                      {['ROUND_1', 'ROUND_2', 'ROUND_3'].map((round, index) => (
                        <button
                          key={round}
                          type="button"
                          aria-pressed={newJudgeForm.round === round}
                          onClick={() => setNewJudgeForm(prev => ({ ...prev, round }))}
                          className={newJudgeForm.round === round ? 'btn-solid-primary' : 'btn-outline-editorial'}
                          style={{ padding: '4px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                        >
                          รอบ {index + 1}
                        </button>
                      ))}
                      {newJudgeForm.round !== 'ROUND_1' && (
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ padding: '4px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                          onClick={() => setNewJudgeForm(prev => ({ ...prev, categoryCodes: judgeDynamicCategories.map(cat => cat.code || cat.id) }))}
                        >
                          เลือกทุกหมวด (ชุดกลาง)
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginBottom: '6px' }}>
                      เลือกกลุ่มนวัตกรรมที่กรรมการท่านนี้รับผิดชอบในปี พ.ศ. {selectedJudgeYear}:
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {judgeDynamicCategories.map(cat => {
                        const catCode = cat.code || cat.id;
                        const checked = newJudgeForm.categoryCodes.includes(catCode);
                        return (
                          <label
                            key={catCode}
                            className={`admin-checkbox-pill ${checked ? 'is-checked' : ''}`}
                          >
                            <input
                              type="checkbox"
                              style={{ width: '16px', height: '16px', accentColor: 'var(--kmutnb-vermilion)', cursor: 'pointer' }}
                              checked={checked}
                              onChange={() => {
                                setNewJudgeForm(prev => ({
                                  ...prev,
                                  categoryCodes: checked
                                    ? prev.categoryCodes.filter(c => c !== catCode)
                                    : [...prev.categoryCodes, catCode]
                                }));
                              }}
                            />
                            <span>{cat.nameTh}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <button type="submit" className="btn-solid-primary" style={{ padding: '8px 16px', fontSize: '0.84rem', minHeight: '44px' }}>
                    <UserPlus className="w-4 h-4" />
                    <span>บันทึกกรรมการและผูกกลุ่มนวัตกรรม</span>
                  </button>
                  {newJudgeTempPasswordResult && (
                    <div
                      role="status"
                      className="temp-password-banner"
                      style={{ marginTop: '12px' }}
                    >
                      <div>
                        สร้างบัญชีกรรมการ <strong>{newJudgeTempPasswordResult.fullName}</strong> ({newJudgeTempPasswordResult.email}) เรียบร้อยแล้ว — รหัสผ่านชั่วคราว:{' '}
                        <code className="temp-password-code">
                          {newJudgeTempPasswordResult.temporaryPassword}
                        </code>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {newJudgeTempPasswordResult.id && (
                          <button
                            type="button"
                            className="btn-solid-primary"
                            disabled={sendingJudgeInviteId === newJudgeTempPasswordResult.id}
                            style={{ minHeight: '44px', padding: '4px 12px', fontSize: '0.78rem' }}
                            onClick={() => {
                              const targetJudge = newJudgeTempPasswordResult;
                              const assignedLabels = (targetJudge.assignedCategories || [])
                                .map(c => judgeDynamicCategories.find(dc => (dc.code || dc.id) === c)?.nameTh || c)
                                .filter(Boolean);
                              setConfirmModal({
                                title: `ยืนยันส่งอีเมลเชิญกรรมการ ${targetJudge.fullName}`,
                                message: `ระบบจะส่งอีเมลเชิญพร้อมลิงก์ตั้งรหัสผ่าน (ใช้ได้ 1 ครั้ง ภายใน 72 ชั่วโมง) ไปยัง ${targetJudge.email}${assignedLabels.length > 0 ? ` • หมวดที่รับผิดชอบ: ${assignedLabels.join(', ')}` : ' • ยังไม่ได้กำหนดหมวดนวัตกรรม'}`,
                                confirmLabel: 'ส่งอีเมลเชิญ',
                                cancelLabel: 'ยกเลิก',
                                tone: 'primary',
                                onConfirm: () => {
                                  setConfirmModal(null);
                                  handleSendJudgeInvite(targetJudge);
                                }
                              });
                            }}
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>{sendingJudgeInviteId === newJudgeTempPasswordResult.id ? 'กำลังส่งอีเมล...' : 'ส่งอีเมลเชิญ'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ minHeight: '44px', padding: '4px 12px', fontSize: '0.78rem' }}
                          onClick={() => {
                            navigator.clipboard?.writeText?.(newJudgeTempPasswordResult.temporaryPassword)
                              .then(() => setJudgingNotice(`คัดลอกรหัสผ่านชั่วคราวของ ${newJudgeTempPasswordResult.email} แล้ว`))
                              .catch(() => {});
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอกรหัส</span>
                        </button>
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ minHeight: '44px', padding: '4px 10px', fontSize: '0.78rem' }}
                          onClick={() => setNewJudgeTempPasswordResult(null)}
                        >
                          ปิดแถบนี้
                        </button>
                      </div>
                    </div>
                  )}
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {judgesList.map(judge => {
                    const isEditingThisJudge = editingJudge?.id === judge.id;
                    const byRound = judge.evaluationsByRound || {};
                    const r1Count = Number(byRound.ROUND_1 || 0);
                    const r2Count = Number(byRound.ROUND_2 || 0);
                    const r3Count = Number(byRound.ROUND_3 || 0);
                    const totalEvals = Number(judge.evaluationsCount ?? (r1Count + r2Count + r3Count));
                    const eligibleTotal =
                      (judge.eligibleSubmissionsCountByRound?.[judgeAssignmentRound] ?? judge.eligibleSubmissionsCount) !== undefined &&
                      (judge.eligibleSubmissionsCountByRound?.[judgeAssignmentRound] ?? judge.eligibleSubmissionsCount) !== null
                        ? Number(judge.eligibleSubmissionsCountByRound?.[judgeAssignmentRound] ?? judge.eligibleSubmissionsCount)
                        : null;

                    return (
                      <div
                        key={judge.id}
                        className="admin-panel-section judge-card"
                        style={{ background: 'var(--bg-surface)' }}
                      >
                        <div className="judge-card-header">
                          <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                            <div style={{ fontWeight: 700, color: 'var(--ink-primary)', fontSize: '0.94rem' }}>
                              {judge.fullName}{' '}
                              <span style={{ color: 'var(--ink-muted)', fontWeight: 400, fontSize: '0.82rem' }}>
                                ({judge.email})
                              </span>
                            </div>
                            <div className="judge-card-meta">
                              {judge.institution && <span>สังกัด: {judge.institution}</span>}
                              {judge.phone && <span>โทร: {judge.phone}</span>}
                              {!judge.institution && !judge.phone && (
                                <span style={{ color: 'var(--ink-muted)' }}>ยังไม่ได้ระบุสังกัด/เบอร์ติดต่อ</span>
                              )}
                            </div>
                            <div className="judge-eval-pills" aria-label={`สถิติการประเมินของ ${judge.fullName}`}>
                              <span className="screening-chip is-info eas-num">
                                รวมประเมิน {totalEvals}{eligibleTotal !== null ? ` / ${eligibleTotal} ผลงาน` : ' รายการ'}
                              </span>
                              <span className="screening-chip eas-num">R1: {r1Count}</span>
                              <span className="screening-chip eas-num">R2: {r2Count}</span>
                              <span className="screening-chip eas-num">R3: {r3Count}</span>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn-solid-primary"
                              disabled={sendingJudgeInviteId === judge.id}
                              style={{ padding: '6px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                              onClick={() => {
                                const assignedLabels = [...new Set(Object.values(judge.assignedCategoriesByRound || {}).flat())]
                                  .map(c => {
                                    const code = typeof c === 'string' ? c : (c?.code || c?.id);
                                    return judgeDynamicCategories.find(dc => (dc.code || dc.id) === code)?.nameTh || code;
                                  })
                                  .filter(Boolean);
                                setConfirmModal({
                                  title: `ยืนยันส่งอีเมลเชิญกรรมการ ${judge.fullName}`,
                                  message: `ระบบจะส่งอีเมลเชิญพร้อมลิงก์ตั้งรหัสผ่าน (ใช้ได้ 1 ครั้ง ภายใน 72 ชั่วโมง — ไม่กระทบรหัสผ่านเดิมหากกรรมการตั้งไว้แล้ว) ไปยัง ${judge.email}${assignedLabels.length > 0 ? ` • หมวดที่รับผิดชอบ: ${assignedLabels.join(', ')}` : ' • ยังไม่ได้กำหนดหมวดนวัตกรรม'}`,
                                  confirmLabel: 'ส่งอีเมลเชิญ',
                                  cancelLabel: 'ยกเลิก',
                                  tone: 'primary',
                                  onConfirm: () => {
                                    setConfirmModal(null);
                                    handleSendJudgeInvite(judge);
                                  }
                                });
                              }}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>{sendingJudgeInviteId === judge.id ? 'กำลังส่งอีเมล...' : 'ส่งอีเมลเชิญ'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ padding: '6px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                              onClick={() => {
                                if (isEditingThisJudge) {
                                  setEditingJudge(null);
                                } else {
                                  setEditingJudge({
                                    id: judge.id,
                                    fullName: judge.fullName || '',
                                    email: judge.email || '',
                                    institution: judge.institution || '',
                                    phone: judge.phone || '',
                                    password: ''
                                  });
                                }
                              }}
                            >
                              {isEditingThisJudge ? 'ยกเลิกแก้ไข' : 'แก้ไขข้อมูล'}
                            </button>
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{
                                padding: '6px 12px',
                                fontSize: '0.78rem',
                                minHeight: '44px',
                                borderColor: 'var(--status-error-border)',
                                color: 'var(--status-error-ink)'
                              }}
                              onClick={() =>
                                setConfirmModal({
                                  title: `ยืนยันถอดสิทธิ์ / ลบกรรมการ ${judge.fullName}`,
                                  message: `ต้องการถอดสิทธิ์หรือลบบัญชีกรรมการ "${judge.fullName}" (${judge.email}) หรือไม่? หากกรรมการมีผลการประเมินอยู่ ระบบจะเก็บประวัติคะแนนเดิมไว้และถามยืนยันอีกครั้ง`,
                                  confirmLabel: 'ถอดสิทธิ์กรรมการ',
                                  cancelLabel: 'ยกเลิก',
                                  tone: 'danger',
                                  onConfirm: () => {
                                    setConfirmModal(null);
                                    handleDeleteJudge(judge, false);
                                  }
                                })
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ถอดสิทธิ์/ลบกรรมการ</span>
                            </button>
                          </div>
                        </div>

                        {isEditingThisJudge && (
                          <form onSubmit={handleUpdateJudge} className="judge-inline-edit-form">
                            <div className="form-grid-2 form-row-gap">
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label htmlFor={`edit-judge-name-${judge.id}`} className="form-label">ชื่อ-นามสกุล *</label>
                                <input
                                  id={`edit-judge-name-${judge.id}`}
                                  type="text"
                                  required
                                  className="form-input"
                                  value={editingJudge.fullName}
                                  onChange={e => setEditingJudge(prev => ({ ...prev, fullName: e.target.value }))}
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label htmlFor={`edit-judge-institution-${judge.id}`} className="form-label">สังกัด / คณะ / หน่วยงาน</label>
                                <input
                                  id={`edit-judge-institution-${judge.id}`}
                                  type="text"
                                  className="form-input"
                                  value={editingJudge.institution}
                                  onChange={e => setEditingJudge(prev => ({ ...prev, institution: e.target.value }))}
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label htmlFor={`edit-judge-phone-${judge.id}`} className="form-label">เบอร์โทรศัพท์</label>
                                <input
                                  id={`edit-judge-phone-${judge.id}`}
                                  type="tel"
                                  className="form-input"
                                  value={editingJudge.phone}
                                  onChange={e => setEditingJudge(prev => ({ ...prev, phone: e.target.value }))}
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label htmlFor={`edit-judge-pass-${judge.id}`} className="form-label">ตั้งรหัสผ่านใหม่ (ไม่บังคับ ≥ 8 ตัวอักษร)</label>
                                <input
                                  id={`edit-judge-pass-${judge.id}`}
                                  type="password"
                                  minLength={8}
                                  className="form-input"
                                  placeholder="เว้นว่างหากไม่ต้องการเปลี่ยนรหัสผ่าน"
                                  value={editingJudge.password}
                                  onChange={e => setEditingJudge(prev => ({ ...prev, password: e.target.value }))}
                                />
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '10px' }}>
                              <button
                                type="button"
                                className="btn-outline-editorial"
                                style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
                                onClick={() => setEditingJudge(null)}
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                disabled={editingJudgeSaving}
                                className="btn-solid-primary"
                                style={{ minHeight: '44px', padding: '6px 14px', fontSize: '0.8rem' }}
                              >
                                <Save className="w-4 h-4" />
                                <span>{editingJudgeSaving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}</span>
                              </button>
                            </div>
                          </form>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                          <strong style={{ fontSize: '0.8rem' }}>สิทธิ์ให้คะแนนรอบ:</strong>
                          {['ROUND_1', 'ROUND_2', 'ROUND_3'].map((round, index) => (
                            <button
                              key={round}
                              type="button"
                              aria-pressed={judgeAssignmentRound === round}
                              onClick={() => setJudgeAssignmentRound(round)}
                              className={judgeAssignmentRound === round ? 'btn-solid-primary' : 'btn-outline-editorial'}
                              style={{ padding: '4px 10px', fontSize: '0.76rem', minHeight: '38px' }}
                            >
                              รอบ {index + 1}
                            </button>
                          ))}
                          <span style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}>
                            {judgeAssignmentRound === 'ROUND_1' ? 'ชุดกรรมการเฉพาะหมวด' : 'ชุดกรรมการกลางข้ามทุกหมวด'}
                          </span>
                          {judgeAssignmentRound !== 'ROUND_1' && (
                            <button
                              type="button"
                              className="btn-outline-editorial"
                              style={{ padding: '4px 10px', fontSize: '0.76rem', minHeight: '38px' }}
                              onClick={() => handleSetJudgeCategories(judge, judgeDynamicCategories.map(cat => cat.code || cat.id))}
                            >
                              เลือกทุกหมวด (ชุดกลาง)
                            </button>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                          {judgeDynamicCategories.map(cat => {
                            const catCode = cat.code || cat.id;
                            const assigned = (judge.assignedCategoriesByRound?.[judgeAssignmentRound] || []).some(c => (typeof c === 'string' ? c === catCode : (c?.code || c?.id) === catCode));
                            return (
                              <button
                                key={catCode}
                                type="button"
                                onClick={() => handleToggleJudgeCategory(judge, catCode, judgeAssignmentRound)}
                                className={assigned ? 'btn-solid-primary' : 'btn-outline-editorial'}
                                style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                              >
                                {assigned ? '✓ ' : '+ '}
                                {cat.nameTh}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Admin Fallback: Reset User / Contestant Password */}
                <form
                  noValidate
                  onSubmit={handleAdminResetUserPassword}
                  className="admin-panel-section"
                  style={{ marginTop: '18px' }}
                >
                  <h3 style={{ margin: '0 0 6px 0', color: 'var(--ink-primary)', fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
                    <span>รีเซ็ตรหัสผ่านให้ผู้สมัคร / กรรมการ (กรณีผู้สมัครไม่ได้รับอีเมลหรือเข้าบัญชีไม่ได้)</span>
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 0, marginBottom: '12px' }}>
                    กรอกอีเมลของบัญชีผู้สมัครหรือกรรมการ ระบบจะสร้างรหัสผ่านชั่วคราวให้ทราบทันที (หรือกรอกรหัสผ่านใหม่ที่ต้องการเอง)
                  </p>
                  <div className="form-grid-2 form-row-gap">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="admin-reset-user-email" className="form-label">อีเมลบัญชีผู้ใช้ *</label>
                      <input
                        id="admin-reset-user-email"
                        type="email"
                        required
                        className="form-input"
                        placeholder="contestant@example.com"
                        value={adminResetForm.email}
                        onChange={e => setAdminResetForm(prev => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="admin-reset-custom-pass" className="form-label">รหัสผ่านใหม่ (เว้นว่างให้ระบบสุ่มอัตโนมัติ)</label>
                      <input
                        id="admin-reset-custom-pass"
                        type="text"
                        className="form-input"
                        placeholder="อย่างน้อย 8 ตัวอักษร (ถ้าต้องการกำหนดเอง)"
                        value={adminResetForm.customPassword}
                        onChange={e => setAdminResetForm(prev => ({ ...prev, customPassword: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: '12px' }}>
                    <button type="submit" disabled={adminResetLoading} className="btn-outline-editorial" style={{ minHeight: '44px', fontSize: '0.84rem' }}>
                      <KeyRound className="w-4 h-4" />
                      <span>{adminResetLoading ? 'กำลังรีเซ็ตรหัสผ่าน...' : 'สร้างรหัสผ่านชั่วคราว'}</span>
                    </button>
                  </div>
                  {adminResetResult && (
                    <div
                      role="status"
                      style={{
                        marginTop: '12px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        background: 'var(--status-success-bg)',
                        border: '1px solid var(--status-success-border)',
                        color: 'var(--status-success-ink)',
                        fontSize: '0.84rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px'
                      }}
                    >
                      <div>
                        รหัสผ่านชั่วคราวสำหรับ <strong>{adminResetResult.email}</strong>:{' '}
                        <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.96rem', padding: '2px 8px', background: 'rgba(255,255,255,0.75)', borderRadius: '6px' }}>
                          {adminResetResult.temporaryPassword}
                        </code>
                      </div>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ minHeight: '44px', padding: '4px 12px', fontSize: '0.78rem' }}
                        onClick={() => {
                          navigator.clipboard?.writeText?.(adminResetResult.temporaryPassword)
                            .then(() => setJudgingNotice(`คัดลอกรหัสผ่านชั่วคราวของ ${adminResetResult.email} แล้ว`))
                            .catch(() => {});
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอกรหัส</span>
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* TAB 3: ADMIN RUBRIC WEIGHTS, DYNAMIC CATEGORIES, RESULT PUBLISHING & MULTI-YEAR SETUP */}
            {judgingTab === 'setup' && user?.role === 'ADMIN' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div
                  role="tablist"
                  aria-label="หมวดย่อยการตั้งค่าการประกวด"
                  style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-hairline)', paddingBottom: '12px' }}
                >
                  {[
                    { id: 'year_publish', label: 'ปีและประกาศผล' },
                    { id: 'categories_criteria', label: 'หมวดและเกณฑ์คะแนน' },
                    { id: 'awards_rules', label: 'รางวัลและกติกา' }
                  ].map(st => (
                    <button
                      key={st.id}
                      type="button"
                      role="tab"
                      aria-selected={setupSubTab === st.id}
                      className={setupSubTab === st.id ? 'btn-solid-primary' : 'btn-outline-editorial'}
                      style={{ minHeight: '44px', padding: '8px 14px', fontSize: '0.84rem' }}
                      onClick={() => setSetupSubTab(st.id)}
                    >
                      <span>{st.label}</span>
                    </button>
                  ))}
                </div>

                {setupSubTab === 'year_publish' && (
                  <>
                {/* 0A. Competition Year Lifecycle Status */}
                <div className="admin-panel-section year-status-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <h3 style={{ margin: 0, color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                      สถานะปีการแข่งขัน (Competition Lifecycle Status) — พ.ศ. {selectedJudgeYear}
                    </h3>
                    {(() => {
                      const activeOpt = COMPETITION_YEAR_STATUS_OPTIONS.find(o => o.value === selectedJudgeYearStatus);
                      return (
                        <span className={`screening-chip is-${activeOpt?.tone || 'info'}`}>
                          ปัจจุบัน: {activeOpt?.labelTh || selectedJudgeYearStatus}
                        </span>
                      );
                    })()}
                  </div>
                  {selectedJudgeYearStatus === 'COMPLETED' && (
                    <div role="note" className="editorial-alert-error" style={{ marginBottom: '10px' }}>
                      ปีการแข่งขันนี้สิ้นสุดแล้ว (Completed) — ระบบล็อกการให้คะแนน การลบคะแนน และแก้ไขข้อมูลการแข่งขันชั่วคราว
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ flex: '1 1 280px', marginBottom: 0 }}>
                      <label htmlFor="year-lifecycle-select" className="form-label">เลือกสถานะปีการแข่งขัน</label>
                      <EditorialSelect
                        id="year-lifecycle-select"
                        size="compact"
                        ariaLabel="เลือกสถานะปีการแข่งขัน"
                        value={yearStatusDraft}
                        onChange={setYearStatusDraft}
                        options={COMPETITION_YEAR_STATUS_OPTIONS.map(opt => ({
                          value: opt.value,
                          label: opt.labelTh,
                          description: opt.descriptionTh
                        }))}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-solid-primary"
                      disabled={yearStatusSaving || yearStatusDraft === selectedJudgeYearStatus}
                      style={{ minHeight: '44px', padding: '8px 16px', fontSize: '0.84rem' }}
                      onClick={() => {
                        const targetOpt = COMPETITION_YEAR_STATUS_OPTIONS.find(o => o.value === yearStatusDraft);
                        setConfirmModal({
                          title: `ยืนยันการเปลี่ยนสถานะปีการแข่งขัน พ.ศ. ${selectedJudgeYear}`,
                          message: `ต้องการเปลี่ยนสถานะจาก "${COMPETITION_YEAR_STATUS_OPTIONS.find(o => o.value === selectedJudgeYearStatus)?.labelTh || selectedJudgeYearStatus}" เป็น "${targetOpt?.labelTh || yearStatusDraft}" หรือไม่?${yearStatusDraft === 'COMPLETED' ? ' เมื่อสิ้นสุดการแข่งขันจะไม่สามารถบันทึกหรือแก้ไขคะแนนได้อีกจนกว่าจะเปิดสถานะกลับ' : ''}`,
                          confirmLabel: 'ยืนยันเปลี่ยนสถานะ',
                          cancelLabel: 'ยกเลิก',
                          tone: yearStatusDraft === 'COMPLETED' ? 'danger' : 'primary',
                          onConfirm: () => {
                            setConfirmModal(null);
                            handleSaveYearStatus(yearStatusDraft);
                          }
                        });
                      }}
                    >
                      <Save className="w-4 h-4" />
                      <span>{yearStatusSaving ? 'กำลังบันทึก...' : 'อัปเดตสถานะปีการแข่งขัน'}</span>
                    </button>
                  </div>
                </div>

                {/* 0. Year-Scoped Royal Trophy Visibility Toggle */}
                <form
                  onSubmit={handleSaveRoyalTrophyVisibility}
                  className="royal-toggle-card"
                >
                  <div className="royal-toggle-header">
                    <div>
                      <h3 style={{ margin: '0 0 6px 0', color: 'var(--honor-gold)', fontSize: '1rem' }}>
                        0. สถานะการเผยแพร่ชื่อถ้วยพระราชทานฯ ประจำปี {selectedJudgeYear}
                      </h3>
                      <div className="royal-toggle-status-row">
                        <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>สถานะปัจจุบัน:</span>
                        <span
                          className={`royal-toggle-status-pill ${judgeRoyalTrophyPublished ? 'is-published' : 'is-hidden'}`}
                        >
                          {judgeRoyalTrophyPublished ? (
                            <>
                              <HonorCrestMark className="w-3.5 h-3.5" />
                              <span>เผยแพร่สู่สาธารณะแล้ว</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>ซ่อนไว้ชั่วคราว — แสดงเป็น &ldquo;{HONORARY_TROPHY_LABEL}&rdquo;</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <label className="royal-toggle-checkbox-label">
                    <input
                      type="checkbox"
                      checked={Boolean(royalTrophyToggleDraft)}
                      onChange={e => setRoyalTrophyToggleDraft(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: 'var(--kmutnb-vermilion)', cursor: 'pointer', flexShrink: 0, marginTop: '2px' }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--ink-primary)', fontSize: '0.88rem' }}>
                        เผยแพร่ชื่อถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้าฯ สู่สาธารณะ
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '2px', lineHeight: 1.55 }}>
                        (เปิดใช้งานเมื่อได้รับหนังสืออนุญาตจากสำนักพระราชวังแล้วเท่านั้น — เมื่อเปิดใช้งาน ระบบจะเปลี่ยนคำว่า &ldquo;{HONORARY_TROPHY_LABEL}&rdquo; เป็น &ldquo;{ROYAL_TROPHY_SHORT_LABEL}&rdquo; ทั้งหน้าเว็บและประกาศปี {selectedJudgeYear} ทันที)
                      </div>
                    </div>
                  </label>
                  <div>
                    <button
                      type="submit"
                      className="btn-solid-primary"
                      disabled={royalTrophySaving}
                      style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}
                    >
                      <Save className="w-4 h-4" />
                      <span>{royalTrophySaving ? 'กำลังบันทึก...' : 'บันทึกสถานะการเผยแพร่'}</span>
                    </button>
                  </div>
                </form>

                {/* 3. Publish Official Round Announcements & Deadline */}
                <div className="form-grid-2">
                  <form onSubmit={handlePublishRoundResults} className="admin-panel-section">
                    <h3 style={{ margin: '0 0 10px 0', color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
                      3. ประกาศผลการตัดสินขึ้นหน้าเว็บไซต์ (One-Click Publish)
                    </h3>
                    <div className="form-group">
                      <label htmlFor="publish-round-select" className="form-label">เลือกรอบการประกาศผล</label>
                      <EditorialSelect
                        id="publish-round-select"
                        size="compact"
                        ariaLabel="เลือกรอบการประกาศผล"
                        value={publishRoundForm.round}
                        onChange={val => setPublishRoundForm(prev => ({ ...prev, round: val }))}
                        options={[
                          { value: 'ROUND_1', label: 'ประกาศผลรอบที่ 1 (ผู้ผ่านคัดเลือกเอกสาร)' },
                          { value: 'ROUND_2', label: 'ประกาศผลรอบที่ 2 (ผู้ผ่านเข้าสู่รอบชิงชนะเลิศ)' },
                          { value: 'ROUND_3', label: 'ประกาศผลรางวัลชนะเลิศรอบชิงชนะเลิศ' },
                        ]}
                      />
                    </div>
                    {(() => {
                      const qualifyingCount = getPublishQualifyingCount(publishRoundForm.round);
                      return (
                        <div
                          role="note"
                          style={{
                            marginBottom: '12px',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            fontSize: '0.82rem',
                            lineHeight: 1.5,
                            background: qualifyingCount === 0 ? 'var(--status-warn-bg)' : 'var(--status-success-bg)',
                            border: `1px solid ${qualifyingCount === 0 ? 'var(--status-warn-border)' : 'var(--status-success-border)'}`,
                            color: qualifyingCount === 0 ? 'var(--status-warn-ink)' : 'var(--status-success-ink)'
                          }}
                        >
                          {qualifyingCount === 0 ? (
                            <strong>คำเตือน: ยังมีผลงานที่ผ่านเกณฑ์รอบนี้ 0 รายการ — ควรอนุมัติสถานะผลงานก่อนประกาศผล</strong>
                          ) : (
                            <span>พบผลงานที่พร้อมประกาศในรอบนี้ <strong>{qualifyingCount} ผลงาน</strong></span>
                          )}
                        </div>
                      );
                    })()}
                    <div className="form-group">
                      <label htmlFor="publish-round-title" className="form-label">หัวข้อประกาศ (ไม่บังคับ — เว้นว่างเพื่อใช้ชื่อมาตรฐาน)</label>
                      <input
                        id="publish-round-title"
                        type="text"
                        className="form-input"
                        placeholder={`เช่น ประกาศรายชื่อผลงานที่ผ่านการคัดเลือก... ปี ${selectedJudgeYear}`}
                        value={publishRoundForm.title || ''}
                        onChange={e => setPublishRoundForm(prev => ({ ...prev, title: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="publish-round-abstract" className="form-label">คำโปรย / รายละเอียดประกาศ (ไม่บังคับ)</label>
                      <textarea
                        id="publish-round-abstract"
                        className="form-input"
                        rows={2}
                        placeholder="เว้นว่างเพื่อใช้ข้อความประกาศมาตรฐานของรอบที่เลือก"
                        value={publishRoundForm.abstract || ''}
                        onChange={e => setPublishRoundForm(prev => ({ ...prev, abstract: e.target.value }))}
                      />
                    </div>
                    <button type="submit" className="btn-solid-primary" style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}>
                      <Send className="w-4 h-4" />
                      <span>เผยแพร่ประกาศผลประจำปี {selectedJudgeYear}</span>
                    </button>
                  </form>

                  <form onSubmit={handleUpdateDeadline} className="admin-panel-section">
                    <h3 style={{ margin: '0 0 10px 0', color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
                      4. กำหนดเวลาปิดรับสมัครและแก้ไขใบสมัคร
                    </h3>
                    <div className="form-group">
                      <label htmlFor="deadline-iso-input" className="form-label">วันและเวลาปิดรับสมัคร (เวลาประเทศไทย UTC+7)</label>
                      <input
                        id="deadline-iso-input"
                        type="datetime-local"
                        required
                        className="form-input"
                        value={isoToDatetimeLocal(deadlineEditValue)}
                        onChange={e => setDeadlineEditValue(e.target.value ? datetimeLocalToIso(e.target.value) : '')}
                      />
                    </div>
                    <button type="submit" className="btn-outline-editorial" style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}>
                      <Calendar className="w-4 h-4" />
                      <span>อัปเดตวันปิดรับสมัครปี {selectedJudgeYear}</span>
                    </button>
                  </form>
                </div>

                {/* 5. Multi-Year Competition Rollover */}
                <form
                  onSubmit={handleCreateNextYear}
                  className="admin-panel-section"
                  style={{ background: 'var(--status-warn-bg)', borderColor: 'var(--status-warn-border)' }}
                >
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--honor-gold)', fontSize: '0.98rem' }}>
                    5. เปิดปีการแข่งขันถัดไปอัตโนมัติ (คัดลอกกลุ่มนวัตกรรม ประเภทการแข่งขันและถ้วยรางวัล รวมถึงเกณฑ์รูบริกโดยไม่ต้องพัฒนาระบบใหม่)
                  </h3>
                  <div className="form-grid-code-name form-row-gap">
                    <div className="form-group">
                      <label htmlFor="next-year-input" className="form-label">ปี พ.ศ. ใหม่ *</label>
                      <input
                        id="next-year-input"
                        type="number"
                        required
                        min={2568}
                        className="form-input"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                        placeholder="เช่น 2571"
                        value={newYearForm.year}
                        onChange={e => setNewYearForm(prev => ({ ...prev, year: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="next-year-deadline-input" className="form-label">วันปิดรับสมัครปีใหม่ (เวลาประเทศไทย UTC+7) *</label>
                      <input
                        id="next-year-deadline-input"
                        type="datetime-local"
                        required
                        className="form-input"
                        value={isoToDatetimeLocal(newYearForm.submissionDeadline)}
                        onChange={e =>
                          setNewYearForm(prev => ({
                            ...prev,
                            submissionDeadline: e.target.value ? datetimeLocalToIso(e.target.value) : ''
                          }))
                        }
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn-solid-primary" style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}>
                    <span>สร้างและเปิดใช้งานปีการแข่งขัน พ.ศ. {newYearForm.year}</span>
                    <EditorialArrowUpRight className="w-4 h-4" />
                  </button>
                </form>
                {/* 6. Announcements Admin CRUD Manager */}
                <AdminAnnouncementsManager
                  year={Number(selectedJudgeYear)}
                  apiBase={API_BASE}
                  authToken={authToken}
                  refreshKey={announcementsRefreshKey}
                  onChanged={refreshPublicAnnouncements}
                />
                  </>
                )}

                {setupSubTab === 'categories_criteria' && (
                  <>
                {/* 1A. Per-Category EAS Criteria Tree Editor (2570+) */}
                <AdminCriteriaTreeEditor
                  categories={judgeDynamicCategories.map(cat => {
                    const code = cat.code || cat.id;
                    return {
                      ...cat,
                      criteriaTree: categoryCriteriaTrees[code] || cat.criteriaTree || null
                    };
                  })}
                  year={Number(selectedJudgeYear)}
                  onSave={handleSaveCategoryCriteriaTree}
                  onReset={handleResetCategoryCriteriaTree}
                  saving={criteriaTreeSaving}
                />

                {/* 1. Rubric Weights Editor (Legacy < 2570 Fallback) */}
                {(() => {
                  const legacyForm = (
                <form onSubmit={handleSaveRubricWeights} className="admin-panel-section" style={Number(selectedJudgeYear) >= 2570 ? { marginTop: '10px' } : undefined}>
                  {(() => {
                    const totalRubricWeight = rubricCriteria.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
                    const weightValid = Math.round(totalRubricWeight * 100) / 100 === 100;
                    return (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                        <h3 style={{ margin: 0, color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                          1. ตั้งค่าเกณฑ์คะแนนรูบริก (ระดับ 5-4-3-2-1) และค่าน้ำหนักแต่ละข้อ (รวม 100%) ประจำปี {selectedJudgeYear}
                        </h3>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            background: weightValid ? 'var(--status-success-bg)' : 'var(--status-error-bg)',
                            border: `1px solid ${weightValid ? 'var(--status-success-border)' : 'var(--status-error-border)'}`,
                            color: weightValid ? 'var(--status-success-ink)' : 'var(--status-error-ink)'
                          }}
                        >
                          รวมปัจจุบัน: {totalRubricWeight}%
                        </span>
                      </div>
                    );
                  })()}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    <div className="admin-rubric-header" aria-hidden="true">
                      <span>ชื่อเกณฑ์การประเมิน</span>
                      <span style={{ textAlign: 'right' }}>น้ำหนัก (%)</span>
                    </div>
                    {rubricCriteria.map((crit, idx) => (
                      <div key={crit.id || idx} className="admin-rubric-row">
                        <input
                          type="text"
                          aria-label={`ชื่อเกณฑ์การประเมินข้อที่ ${idx + 1}`}
                          className="form-input"
                          value={crit.titleTh}
                          onChange={e => {
                            const val = e.target.value;
                            setRubricCriteria(prev => prev.map((c, i) => (i === idx ? { ...c, titleTh: val } : c)));
                          }}
                        />
                        <input
                          type="number"
                          min="1"
                          max="100"
                          aria-label={`ค่าน้ำหนักเกณฑ์ข้อที่ ${idx + 1} (เปอร์เซ็นต์)`}
                          className="form-input"
                          style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                          value={crit.weight}
                          onChange={e => {
                            const val = Number(e.target.value);
                            setRubricCriteria(prev => prev.map((c, i) => (i === idx ? { ...c, weight: val } : c)));
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <button type="submit" className="btn-solid-primary" style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}>
                    <Save className="w-4 h-4" />
                    <span>บันทึกเกณฑ์รูบริกและค่าน้ำหนักประจำปี {selectedJudgeYear}</span>
                  </button>
                </form>
                  );
                  if (Number(selectedJudgeYear) >= 2570) {
                    return (
                      <details className="admin-panel-section" style={{ background: 'var(--bg-card)' }}>
                        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink-secondary)', minHeight: '44px', display: 'flex', alignItems: 'center' }}>
                          เกณฑ์คะแนนรูบริกรุ่นก่อนหน้า (Legacy Rubric &lt; 2570 — คลิกเพื่อเปิดดู/ปรับแก้เฉพาะกรณีพิเศษ)
                        </summary>
                        {legacyForm}
                      </details>
                    );
                  }
                  return legacyForm;
                })()}

                {/* 2B. Dynamic Innovation Categories & Per-Category Guides Manager */}
                <form onSubmit={handleSaveDynamicCategory} className="admin-panel-section">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <h3 style={{ margin: 0, color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                      2B. จัดการกลุ่มนวัตกรรมและคำอธิบายรายหมวด ประจำปี {selectedJudgeYear} (คลิกหมวดเพื่อแก้ไข)
                    </h3>
                    <button
                      type="button"
                      className="btn-outline-editorial"
                      style={{ padding: '5px 12px', fontSize: '0.78rem', minHeight: '44px' }}
                      onClick={() => setNewCategoryForm(createEmptyCategoryForm())}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ล้างฟอร์ม / เพิ่มหมวดใหม่</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    {judgeDynamicCategories.map(cat => {
                      const catCode = cat.code || cat.id;
                      const isSelected = newCategoryForm.code === catCode;
                      return (
                        <button
                          key={catCode}
                          type="button"
                          onClick={() =>
                            setNewCategoryForm({
                              code: catCode,
                              nameTh: cat.nameTh || '',
                              nameEn: cat.nameEn || '',
                              summaryTh: cat.summaryTh || '',
                              description: cat.descriptionTh || '',
                              overlapHintTh: cat.overlapHintTh || '',
                              subTopics: Array.isArray(cat.subTopics)
                                ? cat.subTopics.map(t => ({ title: t?.title || '', detail: t?.detail || '' }))
                                : [],
                              exampleWorks: Array.isArray(cat.exampleWorks)
                                ? cat.exampleWorks.map(w => String(w || ''))
                                : [],
                              extraCriteria: Array.isArray(cat.extraCriteria)
                                ? cat.extraCriteria.map(c => ({ title: c?.title || '', detail: c?.detail || '' }))
                                : [],
                              color: cat.color || '#C2410C',
                              isActive: cat.isActive !== false
                            })
                          }
                          className={isSelected ? 'btn-solid-primary' : 'btn-outline-editorial'}
                          style={{
                            minHeight: '44px',
                            padding: '6px 12px',
                            fontSize: '0.8rem'
                          }}
                        >
                          {cat.nameTh} ({catCode})
                        </button>
                      );
                    })}
                  </div>

                  <div className="form-grid-code-name form-row-gap">
                    <div className="form-group">
                      <label htmlFor="cat-code" className="form-label">รหัสกลุ่มนวัตกรรม *</label>
                      <input
                        id="cat-code"
                        type="text"
                        required
                        className="form-input"
                        style={{ fontFamily: 'var(--font-mono)' }}
                        placeholder="เช่น ai_robotics"
                        value={newCategoryForm.code}
                        onChange={e => setNewCategoryForm(prev => ({ ...prev, code: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="cat-name-th" className="form-label">ชื่อกลุ่มนวัตกรรม (ภาษาไทย) *</label>
                      <input
                        id="cat-name-th"
                        type="text"
                        required
                        className="form-input"
                        placeholder="ระบุชื่อหมวดหมู่ภาษาไทย"
                        value={newCategoryForm.nameTh}
                        onChange={e => setNewCategoryForm(prev => ({ ...prev, nameTh: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="cat-name-en" className="form-label">ชื่อกลุ่มนวัตกรรม (English)</label>
                    <input
                      id="cat-name-en"
                      type="text"
                      className="form-input"
                      placeholder="e.g. Engineering, AI & Smart Devices"
                      value={newCategoryForm.nameEn}
                      onChange={e => setNewCategoryForm(prev => ({ ...prev, nameEn: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="cat-summary" className="form-label">คำอธิบายสั้นสำหรับหน้าการ์ดและ Step 1</label>
                    <input
                      id="cat-summary"
                      type="text"
                      className="form-input"
                      placeholder="สรุปสั้น ๆ ให้ผู้สมัครเข้าใจขอบเขตหมวดนี้"
                      value={newCategoryForm.summaryTh}
                      onChange={e => setNewCategoryForm(prev => ({ ...prev, summaryTh: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="cat-desc" className="form-label">คำนิยามขอบเขตทางการ (Overview ใน Popup)</label>
                    <textarea
                      id="cat-desc"
                      rows={2}
                      className="form-input"
                      placeholder="คำนิยามขอบเขตทางการ (descriptionTh / overview ใน Popup)"
                      value={newCategoryForm.description}
                      onChange={e => setNewCategoryForm(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="cat-overlap" className="form-label">คำแนะนำกรณีผลงานคาบเกี่ยวหลายหมวด</label>
                    <textarea
                      id="cat-overlap"
                      rows={2}
                      className="form-input"
                      placeholder="คำแนะนำกรณีผลงานคาบเกี่ยวหลายหมวด (overlapHintTh)"
                      value={newCategoryForm.overlapHintTh}
                      onChange={e => setNewCategoryForm(prev => ({ ...prev, overlapHintTh: e.target.value }))}
                    />
                  </div>

                  {/* Structured SubTopics Editor */}
                  <div className="admin-list-editor" style={{ marginBottom: '12px' }}>
                    <div className="admin-list-editor-header">
                      <span>ขอบเขตและหัวข้อย่อย ({newCategoryForm.subTopics.length} รายการ)</span>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                        onClick={() =>
                          setNewCategoryForm(prev => ({
                            ...prev,
                            subTopics: [...prev.subTopics, { title: '', detail: '' }]
                          }))
                        }
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มหัวข้อย่อย</span>
                      </button>
                    </div>
                    {newCategoryForm.subTopics.length > 0 && (
                      <div className="admin-list-col-headers" aria-hidden="true">
                        <span>หัวข้อ</span>
                        <span>รายละเอียด</span>
                        <span />
                      </div>
                    )}
                    {newCategoryForm.subTopics.map((topic, idx) => (
                      <div key={idx} className="admin-list-row admin-list-row-pair">
                        <input
                          type="text"
                          aria-label={`หัวข้อกลุ่มย่อยที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="หัวข้อกลุ่มย่อย"
                          value={topic.title}
                          onChange={e => {
                            const val = e.target.value;
                            setNewCategoryForm(prev => ({
                              ...prev,
                              subTopics: prev.subTopics.map((t, i) => (i === idx ? { ...t, title: val } : t))
                            }));
                          }}
                        />
                        <input
                          type="text"
                          aria-label={`รายละเอียดขอบเขตที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="รายละเอียดขอบเขต"
                          value={topic.detail}
                          onChange={e => {
                            const val = e.target.value;
                            setNewCategoryForm(prev => ({
                              ...prev,
                              subTopics: prev.subTopics.map((t, i) => (i === idx ? { ...t, detail: val } : t))
                            }));
                          }}
                        />
                        <button
                          type="button"
                          aria-label={`ลบหัวข้อย่อยที่ ${idx + 1}`}
                          className="admin-list-remove-btn"
                          onClick={() =>
                            setConfirmModal({
                              title: 'ยืนยันการลบหัวข้อย่อย',
                              message: `ต้องการลบหัวข้อย่อย "${topic.title || `#${idx + 1}`}" ออกจากรายการหรือไม่?`,
                              confirmLabel: 'ลบรายการ',
                              cancelLabel: 'ยกเลิก',
                              tone: 'danger',
                              onConfirm: () => {
                                setConfirmModal(null);
                                setNewCategoryForm(prev => ({
                                  ...prev,
                                  subTopics: prev.subTopics.filter((_, i) => i !== idx)
                                }));
                              }
                            })
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Structured ExampleWorks Editor */}
                  <div className="admin-list-editor" style={{ marginBottom: '12px' }}>
                    <div className="admin-list-editor-header">
                      <span>ตัวอย่างผลงานที่ส่งได้ ({newCategoryForm.exampleWorks.length} ตัวอย่าง)</span>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                        onClick={() =>
                          setNewCategoryForm(prev => ({
                            ...prev,
                            exampleWorks: [...prev.exampleWorks, '']
                          }))
                        }
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มตัวอย่างผลงาน</span>
                      </button>
                    </div>
                    {newCategoryForm.exampleWorks.map((work, idx) => (
                      <div key={idx} className="admin-list-row admin-list-row-single">
                        <input
                          type="text"
                          aria-label={`ตัวอย่างผลงานที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="เช่น ระบบโรงเรือนอัจฉริยะควบคุมน้ำ-ปุ๋ยอัตโนมัติ"
                          value={work}
                          onChange={e => {
                            const val = e.target.value;
                            setNewCategoryForm(prev => ({
                              ...prev,
                              exampleWorks: prev.exampleWorks.map((w, i) => (i === idx ? val : w))
                            }));
                          }}
                        />
                        <button
                          type="button"
                          aria-label={`ลบตัวอย่างผลงานที่ ${idx + 1}`}
                          className="admin-list-remove-btn"
                          onClick={() =>
                            setConfirmModal({
                              title: 'ยืนยันการลบตัวอย่างผลงาน',
                              message: `ต้องการลบตัวอย่าง "${work || `#${idx + 1}`}" ออกจากรายการหรือไม่?`,
                              confirmLabel: 'ลบรายการ',
                              cancelLabel: 'ยกเลิก',
                              tone: 'danger',
                              onConfirm: () => {
                                setConfirmModal(null);
                                setNewCategoryForm(prev => ({
                                  ...prev,
                                  exampleWorks: prev.exampleWorks.filter((_, i) => i !== idx)
                                }));
                              }
                            })
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Structured ExtraCriteria Editor */}
                  <div className="admin-list-editor" style={{ marginBottom: '12px' }}>
                    <div className="admin-list-editor-header">
                      <div>
                        <span>เกณฑ์เพิ่มเติมเฉพาะหมวด ({newCategoryForm.extraCriteria.length} ข้อ)</span>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 400, marginTop: '2px' }}>
                          เว้นว่างได้หากหมวดนี้ใช้คุณสมบัติและเกณฑ์รับสมัครกลาง 100%
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                        onClick={() =>
                          setNewCategoryForm(prev => ({
                            ...prev,
                            extraCriteria: [...prev.extraCriteria, { title: '', detail: '' }]
                          }))
                        }
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มเกณฑ์เพิ่มเติมเฉพาะหมวด</span>
                      </button>
                    </div>
                    {newCategoryForm.extraCriteria.length > 0 && (
                      <div className="admin-list-col-headers" aria-hidden="true">
                        <span>หัวข้อเกณฑ์เพิ่มเติม</span>
                        <span>รายละเอียดเกณฑ์เพิ่มเติม</span>
                        <span />
                      </div>
                    )}
                    {newCategoryForm.extraCriteria.map((crit, idx) => (
                      <div key={idx} className="admin-list-row admin-list-row-pair">
                        <input
                          type="text"
                          aria-label={`หัวข้อเกณฑ์เพิ่มเติมข้อที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="หัวข้อเกณฑ์เพิ่มเติม"
                          value={crit.title}
                          onChange={e => {
                            const val = e.target.value;
                            setNewCategoryForm(prev => ({
                              ...prev,
                              extraCriteria: prev.extraCriteria.map((c, i) => (i === idx ? { ...c, title: val } : c))
                            }));
                          }}
                        />
                        <input
                          type="text"
                          aria-label={`รายละเอียดเกณฑ์เพิ่มเติมข้อที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="รายละเอียดเกณฑ์เพิ่มเติม"
                          value={crit.detail}
                          onChange={e => {
                            const val = e.target.value;
                            setNewCategoryForm(prev => ({
                              ...prev,
                              extraCriteria: prev.extraCriteria.map((c, i) => (i === idx ? { ...c, detail: val } : c))
                            }));
                          }}
                        />
                        <button
                          type="button"
                          aria-label={`ลบเกณฑ์เพิ่มเติมเฉพาะหมวดที่ ${idx + 1}`}
                          className="admin-list-remove-btn"
                          onClick={() =>
                            setConfirmModal({
                              title: 'ยืนยันการลบเกณฑ์เพิ่มเติม',
                              message: `ต้องการลบเกณฑ์ "${crit.title || `#${idx + 1}`}" ออกจากรายการหรือไม่?`,
                              confirmLabel: 'ลบรายการ',
                              cancelLabel: 'ยกเลิก',
                              tone: 'danger',
                              onConfirm: () => {
                                setConfirmModal(null);
                                setNewCategoryForm(prev => ({
                                  ...prev,
                                  extraCriteria: prev.extraCriteria.filter((_, i) => i !== idx)
                                }));
                              }
                            })
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button type="submit" className="btn-solid-primary" style={{ padding: '8px 14px', fontSize: '0.84rem', minHeight: '44px' }}>
                    <Save className="w-4 h-4" />
                    <span>บันทึกกลุ่มนวัตกรรมและคำอธิบายประจำปี {selectedJudgeYear}</span>
                  </button>
                </form>
                  </>
                )}

                {setupSubTab === 'awards_rules' && (
                  <>
                {/* 2A. Shared Admission Criteria Editor */}
                <form onSubmit={handleSaveSharedCriteria} className="admin-panel-section">
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                    2A. ตั้งค่าคุณสมบัติและเกณฑ์การรับสมัครกลาง ประจำปี {selectedJudgeYear}
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <label htmlFor="shared-criteria-headline" className="form-label" style={{ fontSize: '0.8rem' }}>หัวข้อหลักเกณฑ์กลาง *</label>
                      <input
                        id="shared-criteria-headline"
                        type="text"
                        required
                        className="form-input"
                        placeholder="หัวข้อหลักเกณฑ์กลาง"
                        value={sharedCriteriaForm.headlineTh}
                        onChange={e => setSharedCriteriaForm(prev => ({ ...prev, headlineTh: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label htmlFor="shared-criteria-summary" className="form-label" style={{ fontSize: '0.8rem' }}>คำอธิบายภาพรวมเกณฑ์กลาง *</label>
                      <textarea
                        id="shared-criteria-summary"
                        required
                        rows={2}
                        className="form-input"
                        placeholder="คำอธิบายภาพรวมเกณฑ์กลาง"
                        value={sharedCriteriaForm.summaryTh}
                        onChange={e => setSharedCriteriaForm(prev => ({ ...prev, summaryTh: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label htmlFor="shared-criteria-eligibility" className="form-label" style={{ fontSize: '0.8rem' }}>สรุปสิทธิ์การสมัครทั้ง 3 ประเภท *</label>
                      <textarea
                        id="shared-criteria-eligibility"
                        required
                        rows={2}
                        className="form-input"
                        placeholder="สรุปสิทธิ์การสมัคร"
                        value={sharedCriteriaForm.eligibilitySummaryTh}
                        onChange={e => setSharedCriteriaForm(prev => ({ ...prev, eligibilitySummaryTh: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="admin-list-editor">
                    <div className="admin-list-editor-header">
                      <span>รายการข้อกำหนดและกติกากลาง ({sharedCriteriaForm.admissionRules.length} ข้อ)</span>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ padding: '4px 10px', fontSize: '0.78rem', minHeight: '44px' }}
                        onClick={() =>
                          setSharedCriteriaForm(prev => ({
                            ...prev,
                            admissionRules: [
                              ...prev.admissionRules,
                              { key: `rule_${prev.admissionRules.length + 1}`, badgeTh: '', titleTh: '', detailTh: '' }
                            ]
                          }))
                        }
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มข้อเกณฑ์กลาง</span>
                      </button>
                    </div>
                    {sharedCriteriaForm.admissionRules.map((rule, idx) => (
                      <div key={rule.key || idx} className="admin-rule-card">
                        <div className="admin-rule-card-top">
                          <input
                            type="text"
                            aria-label={`ป้ายกำกับข้อเกณฑ์ที่ ${idx + 1}`}
                            className="form-input"
                            placeholder="ป้ายกำกับ (เช่น บังคับ)"
                            value={rule.badgeTh || ''}
                            onChange={e => {
                              const val = e.target.value;
                              setSharedCriteriaForm(prev => ({
                                ...prev,
                                admissionRules: prev.admissionRules.map((r, i) => (i === idx ? { ...r, badgeTh: val } : r))
                              }));
                            }}
                          />
                          <input
                            type="text"
                            required
                            aria-label={`หัวข้อเกณฑ์ที่ ${idx + 1}`}
                            className="form-input"
                            placeholder="หัวข้อเกณฑ์ *"
                            value={rule.titleTh}
                            onChange={e => {
                              const val = e.target.value;
                              setSharedCriteriaForm(prev => ({
                                ...prev,
                                admissionRules: prev.admissionRules.map((r, i) => (i === idx ? { ...r, titleTh: val } : r))
                              }));
                            }}
                          />
                          <button
                            type="button"
                            aria-label={`ลบข้อเกณฑ์กลางที่ ${idx + 1}`}
                            className="admin-list-remove-btn"
                            onClick={() =>
                              setConfirmModal({
                                title: 'ยืนยันการลบข้อเกณฑ์กลาง',
                                message: `ต้องการลบข้อกำหนด "${rule.titleTh || `#${idx + 1}`}" ออกจากกติกากลางหรือไม่?`,
                                confirmLabel: 'ลบข้อกำหนด',
                                cancelLabel: 'ยกเลิก',
                                tone: 'danger',
                                onConfirm: () => {
                                  setConfirmModal(null);
                                  setSharedCriteriaForm(prev => ({
                                    ...prev,
                                    admissionRules: prev.admissionRules.filter((_, i) => i !== idx)
                                  }));
                                }
                              })
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          required
                          aria-label={`รายละเอียดเกณฑ์ที่ ${idx + 1}`}
                          className="form-input"
                          placeholder="รายละเอียดเกณฑ์ *"
                          value={rule.detailTh}
                          onChange={e => {
                            const val = e.target.value;
                            setSharedCriteriaForm(prev => ({
                              ...prev,
                              admissionRules: prev.admissionRules.map((r, i) => (i === idx ? { ...r, detailTh: val } : r))
                            }));
                          }}
                        />
                      </div>
                    ))}
                  </div>

                  <button type="submit" className="btn-solid-primary" style={{ padding: '8px 14px', fontSize: '0.84rem', marginTop: '12px', minHeight: '44px' }}>
                    <Save className="w-4 h-4" />
                    <span>บันทึกคุณสมบัติและเกณฑ์กลางประจำปี {selectedJudgeYear}</span>
                  </button>
                </form>

                {/* 2B Levels. Dynamic Competition Tiers & Trophy Manager */}
                <form onSubmit={handleSaveDynamicLevel} className="admin-panel-section">
                  <h3 style={{ margin: '0 0 10px 0', color: 'var(--ink-primary)', fontSize: '0.98rem' }}>
                    2C. จัดการประเภทการแข่งขัน ถ้วยรางวัล และเงินรางวัล ประจำปี {selectedJudgeYear} (เงินรางวัลรวม {judgeTotalPrizePool.toLocaleString('en-US')} บาท)
                  </h3>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    {judgeDynamicLevels.map(lvl => {
                      const lvlCode = lvl.code || lvl.id;
                      const isLevelSelected = newLevelForm.code === lvlCode;
                      return (
                        <button
                          key={lvlCode}
                          type="button"
                          aria-pressed={isLevelSelected}
                          onClick={() =>
                            setNewLevelForm({
                              code: lvlCode,
                              nameTh: lvl.nameTh || '',
                              nameEn: lvl.nameEn || '',
                              eligibleTh: lvl.eligible || '',
                              trophyShortTh: lvl.trophyShortTh || (lvl.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.'),
                              isRoyalTrophy: Boolean(lvl.isRoyalTrophy),
                              totalPrizeAmount:
                                lvl.totalPrizeAmount !== '' &&
                                lvl.totalPrizeAmount !== null &&
                                lvl.totalPrizeAmount !== undefined &&
                                Number.isFinite(Number(lvl.totalPrizeAmount))
                                  ? Math.max(0, Number(lvl.totalPrizeAmount))
                                  : 75000,
                              requiresPrototype: lvl.requiresPrototype !== false
                            })
                          }
                          className={isLevelSelected ? 'btn-solid-primary' : 'btn-outline-editorial'}
                          style={{
                            minHeight: '44px',
                            padding: '8px 12px',
                            fontSize: '0.8rem',
                            ...(!isLevelSelected && lvl.isRoyalTrophy
                              ? { borderColor: 'var(--honor-gold)', color: 'var(--honor-gold)' }
                              : {})
                          }}
                        >
                          {lvl.nameTh} • {lvl.trophyShortTh || (lvl.isRoyalTrophy ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.')} • {Number(lvl.totalPrizeAmount || 0).toLocaleString('en-US')} บาท
                        </button>
                      );
                    })}
                  </div>
                  <div className="form-grid-code-name form-row-gap">
                    <div className="form-group">
                      <label htmlFor="lvl-code" className="form-label">รหัสประเภท *</label>
                      <input
                        id="lvl-code"
                        type="text"
                        required
                        className="form-input"
                        style={{ fontFamily: 'var(--font-mono)' }}
                        placeholder="เช่น general_public"
                        value={newLevelForm.code}
                        onChange={e => setNewLevelForm(prev => ({ ...prev, code: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="lvl-name-th" className="form-label">ชื่อประเภทการแข่งขัน (ภาษาไทย) *</label>
                      <input
                        id="lvl-name-th"
                        type="text"
                        required
                        className="form-input"
                        placeholder="เช่น บุคคลทั่วไป"
                        value={newLevelForm.nameTh}
                        onChange={e => setNewLevelForm(prev => ({ ...prev, nameTh: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="form-grid-code-name form-row-gap">
                    <div className="form-group">
                      <label htmlFor="lvl-prize" className="form-label">เงินรางวัลรวมของประเภทนี้ (บาท)</label>
                      <input
                        id="lvl-prize"
                        type="number"
                        min="0"
                        className="form-input"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                        placeholder="75000"
                        value={newLevelForm.totalPrizeAmount}
                        onChange={e => setNewLevelForm(prev => ({ ...prev, totalPrizeAmount: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="lvl-eligible" className="form-label">คุณสมบัติผู้สมัคร</label>
                      <input
                        id="lvl-eligible"
                        type="text"
                        className="form-input"
                        placeholder="เช่น นิสิต นักศึกษา ป.ตรี-โท-เอก"
                        value={newLevelForm.eligibleTh}
                        onChange={e => setNewLevelForm(prev => ({ ...prev, eligibleTh: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '44px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        style={{ width: '16px', height: '16px', accentColor: 'var(--kmutnb-vermilion)', cursor: 'pointer' }}
                        checked={Boolean(newLevelForm.isRoyalTrophy)}
                        onChange={e =>
                          setNewLevelForm(prev => ({
                            ...prev,
                            isRoyalTrophy: e.target.checked,
                            trophyShortTh: e.target.checked ? judgeTopTrophyShort : 'ถ้วยรางวัล มจพ.'
                          }))
                        }
                      />
                      <span>
                        {judgeRoyalTrophyPublished
                          ? 'ชิงถ้วยพระราชทานฯ (หากไม่เลือก จะเป็น ถ้วยรางวัล มจพ.)'
                          : 'ระดับเกียรติยศสูงสุด — แสดงเป็น "ถ้วยรางวัลเกียรติยศ" จนกว่าจะเปิดเผยแพร่ (หากไม่เลือก จะเป็น ถ้วยรางวัล มจพ.)'}
                      </span>
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '44px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        style={{ width: '16px', height: '16px', accentColor: 'var(--kmutnb-vermilion)', cursor: 'pointer' }}
                        checked={Boolean(newLevelForm.requiresPrototype)}
                        onChange={e => setNewLevelForm(prev => ({ ...prev, requiresPrototype: e.target.checked }))}
                      />
                      <span>บังคับต้องมีชิ้นงานต้นแบบ (Prototype)</span>
                    </label>
                  </div>
                  <button type="submit" className="btn-solid-primary" style={{ minHeight: '44px', padding: '10px 14px', fontSize: '0.84rem' }}>
                    <Plus className="w-4 h-4" />
                    <span>เพิ่ม/อัปเดตประเภทการแข่งขันในปี {selectedJudgeYear}</span>
                  </button>
                </form>
                  </>
                )}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* --- ADMIN SUBMISSION EDIT & ARTIFACT MODAL --- */}
      {editingAdminSubmission && (
        <AdminSubmissionEditModal
          submission={editingAdminSubmission}
          categories={judgeDynamicCategories}
          educationLevels={judgeDynamicLevels}
          year={Number(selectedJudgeYear)}
          apiBase={API_BASE}
          authToken={authToken}
          onClose={() => setEditingAdminSubmission(null)}
          onSaved={(msg) => {
            setEditingAdminSubmission(null);
            setJudgingNotice(msg || 'บันทึกข้อมูลผลงานเรียบร้อยแล้ว');
            fetchJudgingWorkspace(selectedJudgeYear, authToken);
            setLeaderboardRefreshKey(prev => prev + 1);
          }}
        />
      )}

      {/* --- REUSABLE CONFIRMATION & AWARD TIER DIALOG --- */}
      {confirmModal && (
        <div
          className="confirm-dialog-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmModal(null);
          }}
        >
          <div
            className="confirm-dialog-box"
            role="alertdialog"
            aria-modal="true"
            tabIndex={-1}
            aria-labelledby="confirm-dialog-title"
            style={{
              width: '100%',
              maxWidth: '500px',
              maxHeight: '90dvh',
              overflowY: 'auto',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: '14px',
              padding: '22px',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.25)'
            }}
          >
            <h3 id="confirm-dialog-title" style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: 'var(--ink-primary)' }}>
              {confirmModal.title}
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
              {confirmModal.message}
            </p>

            {confirmModal.type === 'submission_review' && confirmModal.reviewSummary && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-hairline)',
                  marginBottom: '16px',
                  fontSize: '0.84rem',
                  lineHeight: 1.6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}
              >
                {confirmModal.reviewSummary.trackingCode && (
                  <div>
                    <strong>รหัสผลงาน:</strong>{' '}
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--kmutnb-vermilion)', fontWeight: 700 }}>
                      {confirmModal.reviewSummary.trackingCode}
                    </span>
                  </div>
                )}
                <div><strong>ชื่อผลงาน:</strong> {confirmModal.reviewSummary.titleTh}</div>
                <div><strong>หมวดนวัตกรรม:</strong> {confirmModal.reviewSummary.categoryName}</div>
                <div><strong>ประเภทการแข่งขัน:</strong> {confirmModal.reviewSummary.levelName}</div>
                <div>
                  <strong>ทีม:</strong> {confirmModal.reviewSummary.teamName} ({confirmModal.reviewSummary.memberCount} คน)
                </div>
                <div>
                  <strong>อีเมลรับผล &amp; ยืนยัน:</strong>{' '}
                  <span style={{ color: 'var(--kmutnb-vermilion)', fontWeight: 700 }}>
                    {confirmModal.reviewSummary.accountEmail || '-'}
                  </span>
                  {confirmModal.reviewSummary.coordEmail &&
                    confirmModal.reviewSummary.coordEmail !== confirmModal.reviewSummary.accountEmail && (
                      <span> (CC: {confirmModal.reviewSummary.coordEmail})</span>
                    )}
                </div>
                <div>
                  <strong>ไฟล์หลัก:</strong>{' '}
                  PDF ข้อเสนอ ({confirmModal.reviewSummary.hasProposalPdf ? 'แนบแล้ว' : 'ยังไม่แนบ'}) •{' '}
                  วิดีโอ ({confirmModal.reviewSummary.hasVideo ? 'แนบแล้ว' : 'ยังไม่แนบ'}) •{' '}
                  รูปชิ้นงาน ({confirmModal.reviewSummary.hasCoverImage ? 'แนบแล้ว' : 'ยังไม่แนบ'})
                </div>
              </div>
            )}

            {(confirmModal.showFeedbackInput || confirmModal.type === 'award_winner') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
                {confirmModal.type === 'award_winner' && confirmModal.submission && (
                  <>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="confirm-award-tier-select" className="form-label">เลือกระดับรางวัล (Award Tier) *</label>
                      <EditorialSelect
                        id="confirm-award-tier-select"
                        size="compact"
                        ariaLabel="เลือกระดับรางวัล"
                        value={confirmModal.awardTier || 'GRAND_WINNER'}
                        onChange={val => setConfirmModal(prev => (prev ? { ...prev, awardTier: val } : null))}
                        options={AWARD_TIER_OPTIONS.map(opt => ({
                          value: opt.value,
                          label: opt.labelTh,
                        }))}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="confirm-award-prize-details" className="form-label">รายละเอียดรางวัลเพิ่มเติม (ถ้ามี)</label>
                      <input
                        id="confirm-award-prize-details"
                        type="text"
                        className="form-input"
                        placeholder="เช่น ถ้วยรางวัล มจพ. พร้อมเงินรางวัล 30,000 บาท"
                        value={confirmModal.prizeDetails || ''}
                        onChange={e => {
                          const val = e.target.value;
                          setConfirmModal(prev => (prev ? { ...prev, prizeDetails: val } : null));
                        }}
                      />
                    </div>
                  </>
                )}
                {confirmModal.showFeedbackInput && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="confirm-status-feedback" className="form-label">
                      {confirmModal.feedbackLabel || 'ข้อความ / ข้อเสนอแนะถึงผู้สมัคร (ถ้ามี)'}
                    </label>
                    <textarea
                      id="confirm-status-feedback"
                      className="form-input"
                      rows={3}
                      placeholder={confirmModal.feedbackPlaceholder || 'ระบุข้อเสนอแนะหรือเหตุผลประกอบการพิจารณา...'}
                      value={confirmModal.feedbackValue || ''}
                      onChange={e => {
                        const val = e.target.value;
                        setConfirmModal(prev => (prev ? { ...prev, feedbackValue: val } : null));
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline-editorial"
                style={{ minHeight: '44px' }}
                onClick={() => setConfirmModal(null)}
              >
                {confirmModal.cancelLabel || 'ยกเลิก'}
              </button>
              <button
                type="button"
                className="btn-solid-primary"
                style={{
                  minHeight: '44px',
                  ...(confirmModal.tone === 'danger'
                    ? { background: 'var(--status-error-ink)', borderColor: 'var(--status-error-ink)' }
                    : {})
                }}
                onClick={() => {
                  const trimmedFeedback = String(confirmModal.feedbackValue ?? '').trim();
                  if (confirmModal.type === 'award_winner' && confirmModal.submission) {
                    const sub = confirmModal.submission;
                    const tierOpt = AWARD_TIER_OPTIONS.find(o => o.value === confirmModal.awardTier) || AWARD_TIER_OPTIONS[0];
                    const cleanPrize = String(confirmModal.prizeDetails || '').trim();
                    setConfirmModal(null);
                    handleAdminStatusAdvance(
                      sub.id,
                      {
                        status: 'AWARDED',
                        round1Status: 'PASSED',
                        round2Status: 'PASSED',
                        round3Status: 'PASSED',
                        awardTier: tierOpt.value,
                        ...(confirmModal.showFeedbackInput ? { feedback: trimmedFeedback } : {}),
                        ...(cleanPrize ? { prizeDetails: cleanPrize } : {})
                      },
                      `มอบ${tierOpt.labelTh}: ${sub.trackingCode}`
                    );
                    return;
                  }
                  if (typeof confirmModal.onConfirm === 'function') {
                    confirmModal.onConfirm(trimmedFeedback);
                  } else {
                    setConfirmModal(null);
                  }
                }}
              >
                {confirmModal.confirmLabel || 'ยืนยัน'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
