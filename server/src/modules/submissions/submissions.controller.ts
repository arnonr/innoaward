import { Elysia, t } from 'elysia';
import { prisma } from '../../lib/prisma';
import { authPlugin } from '../../middlewares/auth.middleware';
import { generateTrackingCode } from '../../lib/tracking';
import { validateArtifactUrl } from '../../lib/url-validator';
import {
  getAppPublicUrl,
  sendSubmissionConfirmationEmail,
  sendSubmissionReturnedDraftEmail,
} from '../../lib/mailer';
import {
  bulkStatusSchema,
  reassignCategorySchema,
  submissionPayloadSchema,
  updateArtifactsSchema,
  updateStatusSchema,
} from './submissions.schema';
import {
  MAX_TEAM_MEMBERS,
  decryptPii,
  encryptPii,
  formatDossierResponse,
  maskSubmissionRecordForApi,
  normalizeMemberStatus,
  normalizeMembersInput,
  validateAndNormalizeScreeningInput,
  validateVideoUrl,
} from './dossier-utils';
import {
  KMUTNB_TROPHY_SHORT_TH,
  ROYAL_TROPHY_SHORT_TH,
  maskRoyalTrophyText,
} from '../config/competition-defaults';
import {
  calculateAggregateMetrics,
  calculateCompetitionRankings,
} from '../judging/criteria-tree-utils';
import {
  AwardTier,
  CompetitionStatus,
  EvaluationRound,
  Role,
  RoundStatus,
  SubmissionStatus,
} from '@prisma/client';

const submissionRelationsInclude = {
  category: true,
  competitionYearCategory: true,
  educationLevel: true,
  competitionYearLevel: true,
  competitionYear: true,
  members: { orderBy: { orderIndex: 'asc' as const } },
};

async function canViewFullDossier(
  found: { userId: string; competitionYearId: string; categoryId: string },
  currentUser: { id: string; role: Role } | null | undefined
): Promise<boolean> {
  if (!currentUser || !currentUser.id) return false;
  if (currentUser.id === found.userId || currentUser.role === Role.ADMIN) {
    return true;
  }
  if (currentUser.role === Role.JUDGE) {
    const assignment = await prisma.judgeCategoryAssignment.findFirst({
      where: {
        competitionYearId: found.competitionYearId,
        judgeId: currentUser.id,
        categoryId: found.categoryId,
      },
      select: { id: true },
    });
    return Boolean(assignment);
  }
  return false;
}

class QuotaExceededError extends Error {
  constructor() {
    super('QUOTA_EXCEEDED');
  }
}

function maskSubmissionForApiResponse(record: any) {
  const masked = maskSubmissionRecordForApi(record);
  const isPub = Boolean(masked.royalTrophyPublished);
  return {
    ...masked,
    awardBadgeText:
      masked.awardBadgeText != null
        ? maskRoyalTrophyText(masked.awardBadgeText, isPub)
        : masked.awardBadgeText,
    awardNameEn:
      masked.awardNameEn != null
        ? maskRoyalTrophyText(masked.awardNameEn, isPub)
        : masked.awardNameEn,
  };
}

function resolveDefaultAwardFields(
  awardTier: AwardTier,
  opts: { isRoyalTrophy: boolean; trophyShortTh: string }
): { awardNameTh: string; awardNameEn: string; awardBadgeText: string } {
  const safeTrophyShort = opts.trophyShortTh.trim() || KMUTNB_TROPHY_SHORT_TH;
  switch (awardTier) {
    case AwardTier.GRAND_WINNER: {
      const label = opts.isRoyalTrophy
        ? `รางวัลชนะเลิศ (${ROYAL_TROPHY_SHORT_TH})`
        : `รางวัลชนะเลิศ (${safeTrophyShort})`;
      return {
        awardNameTh: label,
        awardNameEn: 'Grand Winner',
        awardBadgeText: label,
      };
    }
    case AwardTier.RUNNER_UP_1:
      return {
        awardNameTh: 'รางวัลรองชนะเลิศอันดับ 1',
        awardNameEn: '1st Runner-Up',
        awardBadgeText: 'รองชนะเลิศอันดับ 1',
      };
    case AwardTier.RUNNER_UP_2:
      return {
        awardNameTh: 'รางวัลรองชนะเลิศอันดับ 2',
        awardNameEn: '2nd Runner-Up',
        awardBadgeText: 'รองชนะเลิศอันดับ 2',
      };
    case AwardTier.HONORABLE_MENTION:
    default:
      return {
        awardNameTh: 'รางวัลชมเชย',
        awardNameEn: 'Honorable Mention',
        awardBadgeText: 'รางวัลชมเชย',
      };
  }
}

interface StatusTransitionExisting {
  status: SubmissionStatus;
  round1Status: RoundStatus;
  round2Status: RoundStatus;
  round3Status: RoundStatus;
  awardTier: AwardTier | null;
  round3Result: string | null;
  awardNameTh: string | null;
  awardNameEn: string | null;
  awardBadgeText: string | null;
  prizeDetails: string | null;
}

interface StatusTransitionInput {
  status?: SubmissionStatus;
  round1Status?: RoundStatus;
  round2Status?: RoundStatus;
  round3Status?: RoundStatus;
  awardTier?: AwardTier;
  round3Result?: string;
  awardNameTh?: string;
  awardNameEn?: string;
  awardBadgeText?: string;
  prizeDetails?: string;
}

function resolveStatusTransitions(
  existing: StatusTransitionExisting,
  body: StatusTransitionInput
) {
  const nextStatus = body.status ?? existing.status;

  let nextRound1Status = body.round1Status ?? existing.round1Status;
  let nextRound2Status = body.round2Status ?? existing.round2Status;
  let nextRound3Status = body.round3Status ?? existing.round3Status;

  let nextAwardTier: AwardTier | null = body.awardTier ?? existing.awardTier;
  let resolvedRound3Result = body.round3Result ?? existing.round3Result ?? '';
  let resolvedAwardNameTh = body.awardNameTh ?? existing.awardNameTh ?? '';
  let resolvedAwardNameEn = body.awardNameEn ?? existing.awardNameEn ?? '';
  let resolvedAwardBadgeText = body.awardBadgeText ?? existing.awardBadgeText ?? '';
  let resolvedPrizeDetails = body.prizeDetails ?? existing.prizeDetails ?? '';

  const clearAwards = () => {
    nextAwardTier = null;
    resolvedRound3Result = '';
    resolvedAwardNameTh = '';
    resolvedAwardNameEn = '';
    resolvedAwardBadgeText = '';
    resolvedPrizeDetails = '';
  };

  if (body.status !== undefined) {
    if (
      nextStatus === SubmissionStatus.DRAFT ||
      nextStatus === SubmissionStatus.SUBMITTED ||
      nextStatus === SubmissionStatus.UNDER_REVIEW
    ) {
      nextRound1Status = body.round1Status ?? RoundStatus.PENDING;
      nextRound2Status = body.round2Status ?? RoundStatus.PENDING;
      nextRound3Status = body.round3Status ?? RoundStatus.PENDING;
      clearAwards();
    } else if (nextStatus === SubmissionStatus.REJECTED) {
      if (existing.status === SubmissionStatus.AWARDED) {
        nextRound1Status = body.round1Status ?? RoundStatus.FAILED;
        nextRound2Status = body.round2Status ?? RoundStatus.FAILED;
        nextRound3Status = body.round3Status ?? RoundStatus.FAILED;
      } else if (
        existing.status === SubmissionStatus.FINALIST ||
        existing.round2Status === RoundStatus.PASSED
      ) {
        nextRound1Status = body.round1Status ?? RoundStatus.PASSED;
        nextRound2Status = body.round2Status ?? RoundStatus.PASSED;
        nextRound3Status = body.round3Status ?? RoundStatus.FAILED;
      } else if (
        existing.status === SubmissionStatus.PASSED_FIRST_ROUND ||
        existing.round1Status === RoundStatus.PASSED
      ) {
        nextRound1Status = body.round1Status ?? RoundStatus.PASSED;
        nextRound2Status = body.round2Status ?? RoundStatus.FAILED;
        nextRound3Status = body.round3Status ?? RoundStatus.PENDING;
      } else {
        nextRound1Status = body.round1Status ?? RoundStatus.FAILED;
        nextRound2Status = body.round2Status ?? RoundStatus.PENDING;
        nextRound3Status = body.round3Status ?? RoundStatus.PENDING;
      }
      clearAwards();
    } else if (nextStatus === SubmissionStatus.PASSED_FIRST_ROUND) {
      nextRound1Status = body.round1Status ?? RoundStatus.PASSED;
      nextRound2Status = body.round2Status ?? RoundStatus.PENDING;
      nextRound3Status = body.round3Status ?? RoundStatus.PENDING;
      clearAwards();
    } else if (nextStatus === SubmissionStatus.FINALIST) {
      nextRound1Status = body.round1Status ?? RoundStatus.PASSED;
      nextRound2Status = body.round2Status ?? RoundStatus.PASSED;
      nextRound3Status = body.round3Status ?? RoundStatus.PENDING;
      clearAwards();
    } else if (nextStatus === SubmissionStatus.AWARDED) {
      nextRound1Status = body.round1Status ?? RoundStatus.PASSED;
      nextRound2Status = body.round2Status ?? RoundStatus.PASSED;
      nextRound3Status = body.round3Status ?? RoundStatus.PASSED;
    }
  }

  return {
    nextStatus,
    nextRound1Status,
    nextRound2Status,
    nextRound3Status,
    nextAwardTier,
    resolvedRound3Result,
    resolvedAwardNameTh,
    resolvedAwardNameEn,
    resolvedAwardBadgeText,
    resolvedPrizeDetails,
  };
}

function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export const submissionsController = new Elysia({ prefix: '/api/submissions' })
  .use(authPlugin)

  // Admin CSV Export (MUST be registered BEFORE /:id)
  .get(
    '/export',
    async ({ query, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถส่งออกข้อมูล CSV ได้' };
      }

      let compYear = null;
      if (query.year && query.year.trim() !== '') {
        const yearNum = parseInt(query.year.trim(), 10);
        if (!Number.isInteger(yearNum) || yearNum < 2500 || yearNum > 2700) {
          set.status = 400;
          return { success: false, message: 'ปีการแข่งขันที่ระบุไม่ถูกต้อง' };
        }
        compYear = await prisma.competitionYear.findUnique({ where: { year: yearNum } });
        if (!compYear) {
          set.status = 404;
          return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
        }
      } else {
        compYear = await prisma.competitionYear.findFirst({ where: { isCurrent: true } });
        if (!compYear) {
          compYear = await prisma.competitionYear.findFirst({ orderBy: { year: 'desc' } });
        }
        if (!compYear) {
          set.status = 404;
          return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันในระบบ' };
        }
      }

      const exportType = (query.type || 'submissions').toLowerCase() === 'scores'
        ? 'scores'
        : 'submissions';

      const whereClause: any = { competitionYearId: compYear.id };
      if (query.category && query.category !== 'all') {
        whereClause.category = {
          OR: [{ code: query.category }, { id: query.category }],
        };
      }
      if (query.educationLevel && query.educationLevel !== 'all') {
        whereClause.educationLevel = {
          OR: [{ code: query.educationLevel }, { id: query.educationLevel }],
        };
      }

      if (exportType === 'scores') {
        const rawRound = (query.round || 'ROUND_1').toUpperCase();
        const round: EvaluationRound =
          rawRound === 'ROUND_2'
            ? EvaluationRound.ROUND_2
            : rawRound === 'ROUND_3'
            ? EvaluationRound.ROUND_3
            : EvaluationRound.ROUND_1;

        if (round === EvaluationRound.ROUND_1) {
          whereClause.status = {
            in: [
              SubmissionStatus.UNDER_REVIEW,
              SubmissionStatus.PASSED_FIRST_ROUND,
              SubmissionStatus.FINALIST,
              SubmissionStatus.AWARDED,
            ],
          };
        } else if (round === EvaluationRound.ROUND_2) {
          whereClause.status = {
            notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED],
          };
          whereClause.AND = [
            ...(whereClause.AND || []),
            {
              OR: [
                { round1Status: RoundStatus.PASSED },
                {
                  status: {
                    in: [
                      SubmissionStatus.PASSED_FIRST_ROUND,
                      SubmissionStatus.FINALIST,
                      SubmissionStatus.AWARDED,
                    ],
                  },
                },
              ],
            },
          ];
        } else {
          whereClause.status = {
            notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED],
          };
          whereClause.AND = [
            ...(whereClause.AND || []),
            {
              OR: [
                { round2Status: RoundStatus.PASSED },
                {
                  status: {
                    in: [SubmissionStatus.FINALIST, SubmissionStatus.AWARDED],
                  },
                },
              ],
            },
          ];
        }

        const submissions = await prisma.submission.findMany({
          where: whereClause,
          include: {
            category: true,
            competitionYearCategory: true,
            educationLevel: true,
            competitionYearLevel: true,
            evaluations: {
              where: { round },
              include: {
                judge: { select: { id: true, fullName: true } },
              },
              orderBy: { updatedAt: 'asc' },
            },
          },
          orderBy: { trackingCode: 'asc' },
        });

        const evaluatedItems = submissions
          .map((sub) => {
            const metrics = calculateAggregateMetrics(
              sub.evaluations.map((e) => e.weightedTotal)
            );
            return { sub, metrics, score: metrics.mean ?? 0 };
          })
          .filter((item) => item.metrics.count > 0);

        const rankedItems = calculateCompetitionRankings(evaluatedItems);
        const unevaluatedItems = submissions
          .filter((sub) => sub.evaluations.length === 0)
          .map((sub) => ({
            sub,
            metrics: calculateAggregateMetrics([]),
            rank: null as number | null,
            isTied: false,
          }));

        const allRows = [
          ...rankedItems.map((item) => ({
            sub: item.sub,
            metrics: item.metrics,
            rank: item.rank as number | null,
            isTied: item.isTied,
          })),
          ...unevaluatedItems,
        ];

        const headers = [
          'Rank',
          'Tied',
          'Tracking Code',
          'Round',
          'Status',
          'Category',
          'Level',
          'Title TH',
          'Team Name',
          'Evaluators Count',
          'Mean Score',
          'SD',
          'Trimmed Mean',
          'Min Score',
          'Max Score',
          'Judge Breakdown',
        ];

        const rows = allRows.map(({ sub, metrics, rank, isTied }) => {
          const breakdown = sub.evaluations
            .map((e) => `${e.judge.fullName}: ${e.weightedTotal.toFixed(2)}`)
            .join('; ');
          return [
            rank ?? '',
            rank === null ? '' : isTied ? 'YES' : 'NO',
            sub.trackingCode,
            round,
            sub.status,
            sub.competitionYearCategory?.customNameTh || sub.category.nameTh,
            sub.competitionYearLevel?.customNameTh || sub.educationLevel.nameTh,
            sub.titleTh,
            sub.teamName,
            metrics.count,
            metrics.mean !== null ? metrics.mean.toFixed(2) : '',
            metrics.sd !== null ? metrics.sd.toFixed(2) : '',
            metrics.trimmedMean !== null ? metrics.trimmedMean.toFixed(2) : '',
            metrics.minScore !== null ? metrics.minScore.toFixed(2) : '',
            metrics.maxScore !== null ? metrics.maxScore.toFixed(2) : '',
            breakdown,
          ];
        });

        const csv = buildCsvDocument(headers, rows);
        const filename = `innoaward-${compYear.year}-scores-${round.toLowerCase()}.csv`;
        return new Response(csv, {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Cache-Control': 'no-store',
          },
        });
      }

      // Submissions CSV export (PDPA safe: NEVER include idCard!)
      const submissions = await prisma.submission.findMany({
        where: whereClause,
        include: {
          category: true,
          competitionYearCategory: true,
          educationLevel: true,
          competitionYearLevel: true,
          members: { orderBy: { orderIndex: 'asc' } },
        },
        orderBy: [{ createdAt: 'desc' }],
      });

      const headers = [
        'Tracking Code',
        'Year',
        'Status',
        'Round 1',
        'Round 2',
        'Round 3',
        'Category',
        'Level',
        'Title TH',
        'Title EN',
        'Team Name',
        'Affiliation',
        'Members',
        'Coordinator Name',
        'Coordinator Phone',
        'Coordinator Email',
        'Advisor Name',
        'Advisor Affiliation',
        'Development Status',
        'Prior Award',
        'Prototype Stage',
        'IP Status',
        'Has Proposal',
        'Has Video',
        'Has Poster',
        'Has Presentation',
        'Award Tier',
        'Award Name',
        'Feedback',
      ];

      const rows = submissions.map((sub) => [
        sub.trackingCode,
        compYear.year,
        sub.status,
        sub.round1Status,
        sub.round2Status,
        sub.round3Status,
        sub.competitionYearCategory?.customNameTh || sub.category.nameTh,
        sub.competitionYearLevel?.customNameTh || sub.educationLevel.nameTh,
        sub.titleTh,
        sub.titleEn || '',
        sub.teamName,
        sub.affiliation || sub.institution || '',
        sub.members.map((m) => m.fullName).join('; '),
        sub.primaryCoordName || '',
        sub.primaryCoordPhone || '',
        sub.primaryCoordEmail || '',
        sub.advisorName || '',
        sub.advisorAffiliation || '',
        sub.developmentStatus || '',
        sub.priorAwardStatus || '',
        sub.prototypeStage || '',
        sub.ipStatus || '',
        sub.proposalPdfUrl || sub.documentUrl ? 'YES' : 'NO',
        sub.videoUrl ? 'YES' : 'NO',
        sub.posterUrl ? 'YES' : 'NO',
        sub.presentationUrl ? 'YES' : 'NO',
        sub.awardTier || '',
        sub.awardNameTh || '',
        sub.feedback || '',
      ]);

      const csv = buildCsvDocument(headers, rows);
      const filename = `innoaward-${compYear.year}-submissions.csv`;
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
        type: t.Optional(t.String()),
        round: t.Optional(t.String()),
        category: t.Optional(t.String()),
        educationLevel: t.Optional(t.String()),
      }),
    }
  )

  // Admin Bulk Status Update (MUST be registered BEFORE /:id)
  .post(
    '/bulk-status',
    async ({ body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถปรับสถานะแบบกลุ่มได้' };
      }

      if (body.status === SubmissionStatus.AWARDED) {
        set.status = 400;
        return {
          success: false,
          message:
            'ไม่สามารถปรับสถานะเป็น AWARDED แบบกลุ่มได้ กรุณากำหนดระดับรางวัลและข้อมูลรางวัลทีละผลงาน',
        };
      }

      const uniqueIds = Array.from(
        new Set(body.submissionIds.map((id) => id.trim()).filter(Boolean))
      );
      if (uniqueIds.length === 0) {
        set.status = 400;
        return { success: false, message: 'กรุณาระบุรหัสผลงานที่ต้องการปรับสถานะ' };
      }

      const targets = await prisma.submission.findMany({
        where: { id: { in: uniqueIds } },
        include: { user: { select: { email: true } } },
      });

      const foundIdSet = new Set(targets.map((s) => s.id));
      const skippedIds = uniqueIds.filter((id) => !foundIdSet.has(id));

      if (targets.length === 0) {
        return {
          success: true,
          updatedCount: 0,
          skippedIds,
          message: 'ไม่พบผลงานที่ตรงกับรายการที่เลือก',
        };
      }

      const returnedToDraft: Array<{
        email: string;
        cc: string | null;
        trackingCode: string;
        titleTh: string;
        feedback: string;
      }> = [];

      await prisma.$transaction(async (tx) => {
        for (const target of targets) {
          const transition = resolveStatusTransitions(target, {
            status: body.status,
          });
          const nextFeedback =
            body.feedback !== undefined ? body.feedback : target.feedback;

          await tx.submission.update({
            where: { id: target.id },
            data: {
              status: transition.nextStatus,
              round1Status: transition.nextRound1Status,
              round2Status: transition.nextRound2Status,
              round3Status: transition.nextRound3Status,
              round3Result: transition.resolvedRound3Result,
              feedback: nextFeedback,
              awardTier: transition.nextAwardTier,
              awardNameTh: transition.resolvedAwardNameTh,
              awardNameEn: transition.resolvedAwardNameEn,
              awardBadgeText: transition.resolvedAwardBadgeText,
              prizeDetails: transition.resolvedPrizeDetails,
            },
          });

          if (
            transition.nextStatus === SubmissionStatus.DRAFT &&
            target.status !== SubmissionStatus.DRAFT &&
            target.user?.email
          ) {
            returnedToDraft.push({
              email: target.user.email,
              cc: target.primaryCoordEmail,
              trackingCode: target.trackingCode,
              titleTh: target.titleTh,
              feedback: nextFeedback || '',
            });
          }
        }
      });

      for (const item of returnedToDraft) {
        void sendSubmissionReturnedDraftEmail({
          to: item.email,
          cc: item.cc,
          trackingCode: item.trackingCode,
          titleTh: item.titleTh,
          feedback: item.feedback,
          portalUrl: getAppPublicUrl(),
        });
      }

      return {
        success: true,
        updatedCount: targets.length,
        skippedIds,
        message: `ปรับสถานะผลงานสำเร็จ ${targets.length} รายการ${
          skippedIds.length > 0 ? ` (ข้าม ${skippedIds.length} รายการที่ไม่พบ)` : ''
        }`,
      };
    },
    {
      body: bulkStatusSchema,
    }
  )

  // Create or Update Submission (Authenticated)
  .post(
    '/',
    async ({ body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return {
          success: false,
          message: 'กรุณาเข้าสู่ระบบก่อนส่งหรือบันทึกร่างผลงาน',
        };
      }

      const payload = body;

      if (!payload.titleTh || !payload.category || !payload.educationLevel) {
        set.status = 400;
        return {
          success: false,
          message: 'กรุณากรอกชื่อผลงาน หมวดหมู่การแข่งขัน และระดับการศึกษาให้ครบถ้วน',
        };
      }

      // 1. Resolve Competition Year
      let compYear = null;
      if (payload.year !== undefined && payload.year !== null && String(payload.year).trim() !== '') {
        const yearNum = Number(payload.year);
        if (!Number.isInteger(yearNum) || yearNum < 2500 || yearNum > 2700) {
          set.status = 400;
          return {
            success: false,
            message: 'ปีการแข่งขันที่ระบุไม่ถูกต้อง',
          };
        }
        compYear = await prisma.competitionYear.findUnique({
          where: { year: yearNum },
        });
      } else {
        compYear = await prisma.competitionYear.findFirst({
          where: { isCurrent: true },
        });
        if (!compYear) {
          compYear = await prisma.competitionYear.findFirst({
            orderBy: { year: 'desc' },
          });
        }
      }

      if (!compYear) {
        set.status = 404;
        return {
          success: false,
          message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ',
        };
      }

      // Check competition status and submission window for full-form create/update (unless ADMIN)
      if (currentUser.role !== Role.ADMIN) {
        if (compYear.status !== CompetitionStatus.OPEN_FOR_SUBMISSION) {
          set.status = 403;
          return {
            success: false,
            message:
              'ขณะนี้ไม่อยู่ในช่วงเปิดรับสมัครผลงานสำหรับปีการแข่งขันนี้ (หากต้องการแนบโปสเตอร์หรือสไลด์นำเสนอ กรุณาใช้เมนูแนบไฟล์เพิ่มเติม)',
          };
        }

        if (compYear.submissionStart && Date.now() < compYear.submissionStart.getTime()) {
          set.status = 403;
          return {
            success: false,
            message: 'ยังไม่ถึงกำหนดเปิดรับสมัครผลงานสำหรับปีการแข่งขันนี้',
          };
        }

        const deadlineDate = compYear.submissionEnd
          ? compYear.submissionEnd
          : process.env.SUBMISSION_DEADLINE
          ? new Date(process.env.SUBMISSION_DEADLINE)
          : null;
        if (
          deadlineDate &&
          !Number.isNaN(deadlineDate.getTime()) &&
          Date.now() > deadlineDate.getTime()
        ) {
          set.status = 403;
          return {
            success: false,
            message:
              'ปิดรับสมัครและสิ้นสุดเวลาแก้ไขข้อมูลใบสมัครแล้ว (หากต้องการแนบโปสเตอร์หรือสไลด์นำเสนอ กรุณาใช้เมนูแนบไฟล์เพิ่มเติม)',
          };
        }
      }

      // 2. Resolve Category (support "others" and label-string matching without altering active 5-domain catalog)
      const rawCat = String(payload.category || '').trim();
      let category = await prisma.category.findFirst({
        where: {
          OR: [
            { code: rawCat },
            { id: rawCat },
            { nameTh: rawCat },
            { nameEn: rawCat },
          ],
        },
      });

      if (!category && rawCat) {
        const yearCats = await prisma.competitionYearCategory.findMany({
          where: { competitionYearId: compYear.id, isActive: true },
          include: { category: true },
        });
        const allCategories =
          yearCats.length > 0
            ? [
                ...yearCats.map((yc) => yc.category),
                ...(await prisma.category.findMany()),
              ]
            : await prisma.category.findMany();
        const lowerCat = rawCat.toLowerCase();
        category =
          allCategories.find(
            (c) =>
              lowerCat.includes(c.code.toLowerCase()) ||
              rawCat.includes(c.nameTh) ||
              c.nameTh.includes(rawCat) ||
              (c.nameEn && lowerCat.includes(c.nameEn.toLowerCase()))
          ) || null;
      }

      if (
        !category &&
        (rawCat === 'others' || rawCat.includes('อื่นๆ') || rawCat.toLowerCase().includes('other'))
      ) {
        category = await prisma.category.upsert({
          where: { code: 'others' },
          update: {},
          create: {
            code: 'others',
            nameTh: 'อื่นๆ (Others) — สิ่งประดิษฐ์และนวัตกรรมทั่วไป',
            nameEn: 'Others',
            descriptionTh: 'สิ่งประดิษฐ์และนวัตกรรมสร้างสรรค์ทั่วไปนอกเหนือจาก 5 สาขาหลัก',
            descriptionEn: 'General creative inventions and innovations outside the 5 main domains.',
            icon: 'Box',
            color: '#06B6D4',
            bgImage: '/domain-material.jpg',
            orderIndex: 6,
            isActive: false,
          },
        });
      }

      if (!category) {
        set.status = 400;
        return { success: false, message: 'ไม่พบหมวดหมู่นวัตกรรมที่ระบุ' };
      }

      // 3. Resolve & Enforce Year-Scoped CompetitionYearCategory (keep 'others' catch-all allowed)
      const yearCategory = await prisma.competitionYearCategory.findUnique({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: compYear.id,
            categoryId: category.id,
          },
        },
      });

      const activeYearCategoryCount = await prisma.competitionYearCategory.count({
        where: {
          competitionYearId: compYear.id,
          isActive: true,
        },
      });

      if (
        category.code !== 'others' &&
        activeYearCategoryCount > 0 &&
        (!yearCategory || !yearCategory.isActive) &&
        currentUser.role !== Role.ADMIN
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'หมวดหมู่นวัตกรรมที่เลือกไม่เปิดรับในปีการแข่งขันนี้',
        };
      }

      // 4. Resolve Education Level
      const educationLevel = await prisma.educationLevel.findFirst({
        where: {
          OR: [{ code: payload.educationLevel }, { id: payload.educationLevel }],
        },
      });

      if (!educationLevel) {
        set.status = 400;
        return { success: false, message: 'ไม่พบระดับการศึกษาที่ระบุ' };
      }

      // 4b. Resolve & Enforce Year-Scoped CompetitionYearLevel
      const yearLevel = await prisma.competitionYearLevel.findUnique({
        where: {
          competitionYearId_educationLevelId: {
            competitionYearId: compYear.id,
            educationLevelId: educationLevel.id,
          },
        },
      });

      const activeYearLevelCount = await prisma.competitionYearLevel.count({
        where: {
          competitionYearId: compYear.id,
          isActive: true,
        },
      });

      if (
        activeYearLevelCount > 0 &&
        (!yearLevel || !yearLevel.isActive) &&
        currentUser.role !== Role.ADMIN
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'ประเภทการแข่งขันที่เลือกไม่เปิดรับในปีการแข่งขันนี้',
        };
      }

      const isDraft = payload.isDraft === true;

      if (
        !isDraft &&
        (yearLevel?.requiresPrototype ?? true) &&
        payload.hasPrototypeConfirmed === false
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'กรุณายืนยันว่าผลงานมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำตามเกณฑ์การแข่งขัน',
        };
      }

      if (!isDraft && payload.ipOriginalityConfirmed === false) {
        set.status = 400;
        return {
          success: false,
          message: 'กรุณายืนยันคำรับรองด้านทรัพย์สินทางปัญญาและสิทธิ์การประกวด',
        };
      }

      if (!isDraft && payload.publicationConsentConfirmed === false) {
        set.status = 400;
        return {
          success: false,
          message: 'กรุณายืนยันความยินยอมในการเผยแพร่ผลงานเพื่อประโยชน์ทางวิชาการและประชาสัมพันธ์',
        };
      }

      if (
        !isDraft &&
        educationLevel.code === 'below_higher' &&
        !String(payload.advisorName || '').trim()
      ) {
        set.status = 400;
        return {
          success: false,
          message:
            'ประเภทต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา) กรุณาระบุชื่ออาจารย์ที่ปรึกษาอย่างน้อย 1 ท่าน',
        };
      }

      const hasAdvisorContactFields =
        payload.advisorAffiliation !== undefined ||
        payload.advisorPhone !== undefined ||
        payload.advisorEmail !== undefined;
      if (
        !isDraft &&
        educationLevel.code === 'below_higher' &&
        hasAdvisorContactFields &&
        (!String(payload.advisorAffiliation || '').trim() ||
          !String(payload.advisorPhone || '').trim() ||
          !String(payload.advisorEmail || '').trim())
      ) {
        set.status = 400;
        return {
          success: false,
          message:
            'ประเภทต่ำกว่าอุดมศึกษา กรุณากรอกข้อมูลอาจารย์ที่ปรึกษาให้ครบทั้งชื่อ-สกุล สังกัด เบอร์โทรศัพท์ และอีเมล',
        };
      }

      const screeningValidation = validateAndNormalizeScreeningInput(
        payload as Record<string, unknown>,
        isDraft
      );
      if (!screeningValidation.valid) {
        set.status = 400;
        return {
          success: false,
          message: screeningValidation.error,
        };
      }

      // 5. Resolve User (only ADMIN may attribute a submission to an arbitrary payload.userId)
      const targetUserId =
        currentUser.role === Role.ADMIN ? payload.userId || currentUser.id : currentUser.id;

      const status = isDraft ? SubmissionStatus.DRAFT : SubmissionStatus.SUBMITTED;

      // Normalize Members
      const normalizedMembers = normalizeMembersInput(
        payload.members,
        payload.authorName || currentUser.fullName || 'หัวหน้าทีม'
      );

      if (normalizedMembers.length > MAX_TEAM_MEMBERS) {
        set.status = 400;
        return {
          success: false,
          message: 'จำนวนสมาชิกในทีมต้องไม่เกิน 5 คน (ส่งเดี่ยวหรือทีม 3–5 คน)',
        };
      }

      for (const member of normalizedMembers) {
        const statusRes = normalizeMemberStatus(member.memberStatus);
        if (!statusRes.valid) {
          set.status = 400;
          return {
            success: false,
            message: statusRes.error,
          };
        }
        member.memberStatus = statusRes.value;
      }

      // Extract & Validate ALL Artifact URLs (F-11)
      const affiliation = payload.affiliation || payload.institution || '';
      const rawProposalUrl =
        payload.files?.proposalPdfUrl || payload.proposalPdfUrl || payload.documentUrl || '';
      const rawVideoUrl = payload.files?.videoUrl || payload.videoUrl || '';
      const rawPosterUrl = payload.files?.posterUrl || payload.posterUrl || '';
      const rawCoverImage = payload.files?.imageUrl || payload.coverImage || '';
      const rawPresentationUrl = payload.files?.presentationUrl || payload.presentationUrl || '';

      for (const rawDocCandidate of [
        payload.files?.proposalPdfUrl,
        payload.proposalPdfUrl,
        payload.documentUrl,
        payload.files?.posterUrl,
        payload.posterUrl,
        payload.files?.imageUrl,
        payload.coverImage,
        payload.files?.presentationUrl,
        payload.presentationUrl,
      ]) {
        if (rawDocCandidate !== undefined && rawDocCandidate !== '') {
          const check = validateArtifactUrl(rawDocCandidate);
          if (!check.valid) {
            set.status = 400;
            return { success: false, message: check.error };
          }
        }
      }

      const videoValidation = validateVideoUrl(rawVideoUrl);
      if (!videoValidation.valid) {
        set.status = 400;
        return {
          success: false,
          message: videoValidation.error,
        };
      }

      const proposalPdfUrl = validateArtifactUrl(rawProposalUrl).normalized;
      const videoUrl = videoValidation.normalized;
      const posterUrl = validateArtifactUrl(rawPosterUrl).normalized;
      const coverImage = validateArtifactUrl(rawCoverImage).normalized;
      const presentationUrl = validateArtifactUrl(rawPresentationUrl).normalized;

      const primaryCoord = payload.primaryCoordinator || {};
      const secondaryCoord = payload.secondaryCoordinator || {};

      const commonData = {
        competitionYearId: compYear.id,
        categoryId: category.id,
        competitionYearCategoryId: yearCategory?.id ?? null,
        educationLevelId: educationLevel.id,
        competitionYearLevelId: yearLevel?.id ?? null,
        titleTh: payload.titleTh,
        titleEn: payload.titleEn || '',
        teamName: payload.teamName || 'ทีมสร้างสรรค์นวัตกรรม',
        affiliation,
        institution: affiliation,
        advisorName: payload.advisorName || '',
        advisorAffiliation: String(payload.advisorAffiliation || '').trim(),
        advisorPhone: String(payload.advisorPhone || '').trim(),
        advisorEmail: String(payload.advisorEmail || '').trim(),
        ...screeningValidation.data,
        hasPrototypeConfirmed: isDraft
          ? Boolean(payload.hasPrototypeConfirmed)
          : (payload.hasPrototypeConfirmed ?? true),
        ipOriginalityConfirmed: isDraft
          ? Boolean(payload.ipOriginalityConfirmed)
          : (payload.ipOriginalityConfirmed ?? true),
        publicationConsentConfirmed: isDraft
          ? Boolean(payload.publicationConsentConfirmed)
          : (payload.publicationConsentConfirmed ?? true),
        declarationsConfirmedAt: isDraft ? null : new Date(),
        abstractTh: payload.abstractTh || '',
        abstractEn: payload.abstractEn || '',
        proposalPdfUrl,
        documentUrl: proposalPdfUrl,
        coverImage,
        image: coverImage,
        videoUrl,
        posterUrl,
        presentationUrl,
        primaryCoordName: primaryCoord.name || '',
        primaryCoordIdCard: encryptPii(primaryCoord.idCard),
        primaryCoordPhone: primaryCoord.phone || '',
        primaryCoordEmail: primaryCoord.email || '',
        secondaryCoordName: secondaryCoord.name || '',
        secondaryCoordIdCard: encryptPii(secondaryCoord.idCard),
        secondaryCoordPhone: secondaryCoord.phone || '',
        secondaryCoordEmail: secondaryCoord.email || '',
        status,
        submittedAt: isDraft ? undefined : new Date(),
        feedback: isDraft
          ? 'ฉบับร่าง (ยังไม่ได้ส่งผลงานฉบับสมบูรณ์)'
          : 'ยื่นผลงานเรียบร้อยแล้ว อยู่ระหว่างตรวจสอบเอกสาร',
      };

      // 6. Create or Update Submission inside $transaction (F-15 & F-20)
      let submission;
      const payloadId = payload.id?.trim();
      if (payloadId) {
        const existing = await prisma.submission.findUnique({
          where: { id: payloadId },
        });

        if (!existing) {
          set.status = 404;
          return {
            success: false,
            message: 'ไม่พบผลงานที่ต้องการแก้ไข',
          };
        }

        const canUpdateExisting =
          currentUser.id === existing.userId || currentUser.role === Role.ADMIN;
        if (!canUpdateExisting) {
          set.status = 403;
          return {
            success: false,
            message: 'ไม่มีสิทธิ์แก้ไขผลงานของผู้ใช้อื่น',
          };
        }

        const isOwnerEditableStatus =
          existing.status === SubmissionStatus.DRAFT ||
          existing.status === SubmissionStatus.SUBMITTED;
        if (!isOwnerEditableStatus && currentUser.role !== Role.ADMIN) {
          set.status = 403;
          return {
            success: false,
            message:
              'ไม่สามารถแก้ไขข้อมูลผลงานที่อยู่ระหว่างการพิจารณาหรือตัดสินแล้วได้ (กรุณาติดต่อเจ้าหน้าที่หากต้องการขอแก้ไข)',
          };
        }

        if (
          existing.status === SubmissionStatus.SUBMITTED &&
          isDraft &&
          currentUser.role !== Role.ADMIN
        ) {
          set.status = 400;
          return {
            success: false,
            message: 'ผลงานนี้ส่งเข้าประกวดแล้ว กรุณากดบันทึกการแก้ไขผลงานแทนการบันทึกแบบร่าง',
          };
        }

        const nextStatusAfterUpdate =
          existing.status === SubmissionStatus.DRAFT
            ? isDraft
              ? SubmissionStatus.DRAFT
              : SubmissionStatus.SUBMITTED
            : existing.status;

        submission = await prisma.$transaction(async (tx) => {
          const updated = await tx.submission.update({
            where: { id: payloadId },
            data: {
              ...commonData,
              status: nextStatusAfterUpdate,
            },
          });

          await tx.teamMember.deleteMany({ where: { submissionId: updated.id } });
          if (normalizedMembers.length > 0) {
            await tx.teamMember.createMany({
              data: normalizedMembers.map((member, idx) => ({
                submissionId: updated.id,
                fullName: member.fullName,
                role: member.role,
                memberStatus: member.memberStatus,
                idCard: encryptPii(member.idCard),
                orderIndex: idx + 1,
              })),
            });
          }

          return updated;
        });
      } else {
        try {
          submission = await prisma.$transaction(async (tx) => {
            if (currentUser.role !== Role.ADMIN) {
              const existingCount = await tx.submission.count({
                where: {
                  userId: targetUserId,
                  competitionYearId: compYear.id,
                },
              });
              if (existingCount >= 2) {
                throw new QuotaExceededError();
              }
            }

            let trackingCode = generateTrackingCode(compYear.year);
            for (let attempt = 0; attempt < 15; attempt++) {
              const existingByCode = await tx.submission.findUnique({
                where: { trackingCode },
                select: { id: true },
              });
              if (!existingByCode) break;
              trackingCode = generateTrackingCode(compYear.year);
            }

            return tx.submission.create({
              data: {
                trackingCode,
                userId: targetUserId,
                ...commonData,
                round1Status: RoundStatus.PENDING,
                round2Status: RoundStatus.PENDING,
                round3Status: RoundStatus.PENDING,
                round3Result: '',
                members: {
                  create: normalizedMembers.map((m, idx) => ({
                    fullName: m.fullName,
                    role: m.role,
                    memberStatus: m.memberStatus,
                    idCard: encryptPii(m.idCard),
                    orderIndex: idx + 1,
                  })),
                },
              },
            });
          });
        } catch (err) {
          if (err instanceof QuotaExceededError) {
            set.status = 400;
            return {
              success: false,
              message: 'บัญชีนี้สร้างผลงานครบโควตาสูงสุด 2 โครงการแล้ว',
            };
          }
          throw err;
        }
      }

      const fresh = await prisma.submission.findUnique({
        where: { id: submission.id },
        include: {
          ...submissionRelationsInclude,
          user: { select: { email: true, fullName: true } },
        },
      });

      if (fresh && fresh.status === SubmissionStatus.SUBMITTED) {
        void sendSubmissionConfirmationEmail({
          to: fresh.user?.email || '',
          cc: fresh.primaryCoordEmail,
          trackingCode: fresh.trackingCode,
          titleTh: fresh.titleTh,
          categoryNameTh: fresh.competitionYearCategory?.customNameTh || fresh.category?.nameTh,
          levelNameTh: fresh.competitionYearLevel?.customNameTh || fresh.educationLevel?.nameTh,
          teamName: fresh.teamName,
          year: fresh.competitionYear?.year,
          isUpdate: Boolean(payloadId),
          statusUrl: `${getAppPublicUrl()}`,
        });
      }

      if (fresh) {
        const { user: _ownerMeta, ...freshWithoutUser } = fresh;
        return {
          success: true,
          message: isDraft ? 'บันทึกร่างผลงานเรียบร้อยแล้ว' : 'ส่งผลงานเข้าประกวดสำเร็จเรียบร้อย!',
          data: {
            ...maskSubmissionForApiResponse(freshWithoutUser),
            members: freshWithoutUser.members.map((m) => ({
              ...m,
              idCard: decryptPii(m.idCard),
            })),
          },
        };
      }

      return {
        success: true,
        message: isDraft ? 'บันทึกร่างผลงานเรียบร้อยแล้ว' : 'ส่งผลงานเข้าประกวดสำเร็จเรียบร้อย!',
        data: fresh,
      };
    },
    {
      body: submissionPayloadSchema,
    }
  )

  // Quick Status Check by Tracking Code (with strict redaction for public lookup)
  .get('/status/:trackingCode', async ({ params, currentUser, set }) => {
    const code = params.trackingCode.toUpperCase().trim();

    const found = await prisma.submission.findUnique({
      where: { trackingCode: code },
      include: submissionRelationsInclude,
    });

    if (!found) {
      set.status = 404;
      return {
        success: false,
        message: 'ไม่พบรหัสติดตามผลงานนี้ในระบบ โปรดตรวจสอบรหัส KMUTNB-XXXX-XXXX อีกครั้ง',
      };
    }

    const isOwnerOrAdmin = await canViewFullDossier(found, currentUser);
    if (!isOwnerOrAdmin && found.status === SubmissionStatus.DRAFT) {
      set.status = 404;
      return {
        success: false,
        message: 'ไม่พบรหัสติดตามผลงานนี้ในระบบ โปรดตรวจสอบรหัส KMUTNB-XXXX-XXXX อีกครั้ง',
      };
    }

    return {
      success: true,
      data: formatDossierResponse(found, isOwnerOrAdmin),
    };
  })

  // Post-Submission Artifact Update (Poster & Presentation can be attached later by owner or ADMIN)
  .patch(
    '/tracking/:trackingCode/artifacts',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return {
          success: false,
          message: 'กรุณาเข้าสู่ระบบด้วยอีเมลและรหัสผ่านก่อนแนบหรือแก้ไขไฟล์ประกอบผลงาน',
        };
      }

      const code = params.trackingCode.toUpperCase().trim();
      const found = await prisma.submission.findUnique({
        where: { trackingCode: code },
        include: { competitionYear: true },
      });

      if (!found) {
        set.status = 404;
        return {
          success: false,
          message: 'ไม่พบรหัสติดตามผลงานนี้ในระบบ',
        };
      }

      if (currentUser.id !== found.userId && currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'ไม่มีสิทธิ์แก้ไขไฟล์ประกอบผลงานของผู้ใช้อื่น',
        };
      }

      // Validate all supplied artifact URLs (F-11)
      for (const candidate of [
        body.proposalPdfUrl,
        body.documentUrl,
        body.posterUrl,
        body.imageUrl,
        body.coverImage,
        body.presentationUrl,
      ]) {
        if (candidate !== undefined && candidate.trim() !== '') {
          const check = validateArtifactUrl(candidate);
          if (!check.valid) {
            set.status = 400;
            return { success: false, message: check.error };
          }
        }
      }

      let validatedVideoInput = body.videoUrl;
      if (body.videoUrl !== undefined && body.videoUrl.trim() !== '') {
        const videoValidation = validateVideoUrl(body.videoUrl);
        if (!videoValidation.valid) {
          set.status = 400;
          return {
            success: false,
            message: videoValidation.error,
          };
        }
        validatedVideoInput = videoValidation.normalized;
      }

      // Enforce post-deadline rules (F-15): post-deadline allow ONLY posterUrl/presentationUrl (and not DRAFT/REJECTED)
      if (currentUser.role !== Role.ADMIN) {
        if (found.competitionYear?.status === CompetitionStatus.COMPLETED) {
          set.status = 403;
          return {
            success: false,
            message: 'การแข่งขันปีนี้เสร็จสิ้นแล้ว ไม่สามารถแก้ไขไฟล์ประกอบผลงานได้',
          };
        }

        const deadlineDate = found.competitionYear?.submissionEnd
          ? found.competitionYear.submissionEnd
          : process.env.SUBMISSION_DEADLINE
          ? new Date(process.env.SUBMISSION_DEADLINE)
          : null;
        const pastEnd = Boolean(
          deadlineDate && !Number.isNaN(deadlineDate.getTime()) && Date.now() > deadlineDate.getTime()
        );
        const notOpen =
          found.competitionYear?.status !== undefined &&
          found.competitionYear.status !== CompetitionStatus.OPEN_FOR_SUBMISSION;

        if (pastEnd || notOpen) {
          if (
            found.status === SubmissionStatus.DRAFT ||
            found.status === SubmissionStatus.REJECTED
          ) {
            set.status = 403;
            return {
              success: false,
              message: 'ไม่สามารถอัปเดตไฟล์หลังปิดรับสมัครสำหรับผลงานสถานะฉบับร่างหรือไม่ผ่านการคัดเลือกได้',
            };
          }

          const hasNonPostDeadlineFields = Boolean(
            body.proposalPdfUrl?.trim() ||
              body.documentUrl?.trim() ||
              body.videoUrl?.trim() ||
              body.imageUrl?.trim() ||
              body.coverImage?.trim()
          );
          if (hasNonPostDeadlineFields) {
            set.status = 403;
            return {
              success: false,
              message:
                'หลังสิ้นสุดเวลารับสมัคร สามารถอัปเดตได้เฉพาะไฟล์โปสเตอร์ (posterUrl) และไฟล์นำเสนอ (presentationUrl) เท่านั้น',
            };
          }
        }
      }

      const pickUrl = (val: string | undefined, prev: string | null) =>
        val && val.trim() ? validateArtifactUrl(val).normalized : prev || '';

      const nextProposalPdf = pickUrl(
        body.proposalPdfUrl !== undefined ? body.proposalPdfUrl : body.documentUrl,
        found.proposalPdfUrl || found.documentUrl
      );
      const nextImage = pickUrl(
        body.imageUrl !== undefined ? body.imageUrl : body.coverImage,
        found.coverImage || found.image
      );

      const updated = await prisma.submission.update({
        where: { id: found.id },
        data: {
          proposalPdfUrl: nextProposalPdf,
          documentUrl: nextProposalPdf,
          videoUrl: pickUrl(validatedVideoInput, found.videoUrl),
          posterUrl: pickUrl(body.posterUrl, found.posterUrl),
          coverImage: nextImage,
          image: nextImage,
          presentationUrl: pickUrl(body.presentationUrl, found.presentationUrl),
        },
        include: submissionRelationsInclude,
      });

      return {
        success: true,
        message: 'อัปเดตไฟล์ประกอบผลงานเรียบร้อยแล้ว',
        data: formatDossierResponse(updated, true),
      };
    },
    {
      body: updateArtifactsSchema,
    }
  )

  // Admin / Judge Round & Status Update
  .patch(
    '/:id/status',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN && currentUser.role !== Role.JUDGE) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบหรือคณะกรรมการเท่านั้น' };
      }

      const existing = await prisma.submission.findUnique({
        where: { id: params.id },
        include: {
          educationLevel: true,
          competitionYearLevel: true,
        },
      });
      if (!existing) {
        set.status = 404;
        return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
      }

      if (currentUser.role === Role.JUDGE) {
        const assignment = await prisma.judgeCategoryAssignment.findFirst({
          where: {
            competitionYearId: existing.competitionYearId,
            judgeId: currentUser.id,
            categoryId: existing.categoryId,
          },
          select: { id: true },
        });
        if (!assignment) {
          set.status = 403;
          return {
            success: false,
            message: 'คุณไม่ได้รับมอบหมายให้ดำเนินการกับผลงานในหมวดหมู่นี้',
          };
        }

        const isFinalStatusAttempt =
          body.status === SubmissionStatus.FINALIST ||
          body.status === SubmissionStatus.AWARDED ||
          body.status === SubmissionStatus.REJECTED;
        const isAwardFieldsAttempt =
          body.awardTier !== undefined ||
          body.awardNameTh !== undefined ||
          body.awardNameEn !== undefined ||
          body.awardBadgeText !== undefined ||
          body.prizeDetails !== undefined ||
          body.round3Result !== undefined;

        if (isFinalStatusAttempt || isAwardFieldsAttempt) {
          set.status = 403;
          return {
            success: false,
            message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถตัดสินสถานะสุดท้ายและข้อมูลรางวัลได้',
          };
        }
      }

      const transition = resolveStatusTransitions(existing, body);
      const nextStatus = transition.nextStatus;
      const nextRound1Status = transition.nextRound1Status;
      const nextRound2Status = transition.nextRound2Status;
      const nextRound3Status = transition.nextRound3Status;
      const nextAwardTier = transition.nextAwardTier;
      let resolvedRound3Result = transition.resolvedRound3Result;
      let resolvedAwardNameTh = transition.resolvedAwardNameTh;
      let resolvedAwardNameEn = transition.resolvedAwardNameEn;
      let resolvedAwardBadgeText = transition.resolvedAwardBadgeText;
      const resolvedPrizeDetails = transition.resolvedPrizeDetails;

      if (nextStatus === SubmissionStatus.AWARDED && nextAwardTier) {
        const existingYearLevel =
          existing.competitionYearLevel ??
          (await prisma.competitionYearLevel.findUnique({
            where: {
              competitionYearId_educationLevelId: {
                competitionYearId: existing.competitionYearId,
                educationLevelId: existing.educationLevelId,
              },
            },
          }));
        const isRoyalTrophy = Boolean(
          existingYearLevel?.isRoyalTrophy ??
            (existing.educationLevel?.code === 'general_public' ||
              existing.educationLevel?.code === 'higher_and_above')
        );
        const trophyShortTh =
          existingYearLevel?.trophyShortTh?.trim() || KMUTNB_TROPHY_SHORT_TH;
        const defaults = resolveDefaultAwardFields(nextAwardTier, {
          isRoyalTrophy,
          trophyShortTh,
        });

        const tierSupplied = body.awardTier !== undefined;
        const tierChanged = tierSupplied && body.awardTier !== existing.awardTier;

        const manualRound3Result = body.round3Result?.trim() || '';
        const manualAwardNameTh = body.awardNameTh?.trim() || '';
        const manualAwardNameEn = body.awardNameEn?.trim() || '';
        const manualAwardBadgeText = body.awardBadgeText?.trim() || '';

        if (!manualRound3Result && !manualAwardNameTh) {
          if (tierSupplied || !existing.awardNameTh?.trim()) {
            resolvedRound3Result = defaults.awardNameTh;
            resolvedAwardNameTh = defaults.awardNameTh;
          } else if (!existing.round3Result?.trim()) {
            resolvedRound3Result = existing.awardNameTh;
          }
        } else if (manualRound3Result && !manualAwardNameTh) {
          resolvedRound3Result = manualRound3Result;
          resolvedAwardNameTh = manualRound3Result;
        } else if (manualAwardNameTh && !manualRound3Result) {
          resolvedAwardNameTh = manualAwardNameTh;
          resolvedRound3Result = manualAwardNameTh;
        } else {
          resolvedRound3Result = manualRound3Result;
          resolvedAwardNameTh = manualAwardNameTh;
        }

        resolvedAwardNameEn =
          manualAwardNameEn ||
          (tierChanged || !existing.awardNameEn?.trim()
            ? defaults.awardNameEn
            : existing.awardNameEn);

        resolvedAwardBadgeText =
          manualAwardBadgeText ||
          (tierChanged || !existing.awardBadgeText?.trim()
            ? defaults.awardBadgeText
            : existing.awardBadgeText);
      }

      const updated = await prisma.submission.update({
        where: { id: params.id },
        data: {
          status: nextStatus,
          round1Status: nextRound1Status,
          round2Status: nextRound2Status,
          round3Status: nextRound3Status,
          round3Result: resolvedRound3Result,
          feedback: body.feedback ?? existing.feedback,
          awardTier: nextAwardTier,
          awardNameTh: resolvedAwardNameTh,
          awardNameEn: resolvedAwardNameEn,
          awardBadgeText: resolvedAwardBadgeText,
          prizeDetails: resolvedPrizeDetails,
        },
        include: {
          ...submissionRelationsInclude,
          user: { select: { email: true } },
        },
      });

      if (
        nextStatus === SubmissionStatus.DRAFT &&
        existing.status !== SubmissionStatus.DRAFT &&
        updated.user?.email
      ) {
        void sendSubmissionReturnedDraftEmail({
          to: updated.user.email,
          cc: updated.primaryCoordEmail,
          trackingCode: updated.trackingCode,
          titleTh: updated.titleTh,
          feedback: updated.feedback,
          portalUrl: getAppPublicUrl(),
        });
      }

      const { user: _ownerEmailMeta, ...updatedClean } = updated;
      return {
        success: true,
        data: formatDossierResponse(updatedClean, true),
      };
    },
    {
      body: updateStatusSchema,
    }
  )

  // Admin Category Reassignment (with evaluation safety guard)
  .patch(
    '/:id/category',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถย้ายหมวดหมู่ได้' };
      }

      const existing = await prisma.submission.findUnique({
        where: { id: params.id },
        include: submissionRelationsInclude,
      });
      if (!existing) {
        set.status = 404;
        return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
      }

      const rawCategory = String(body.category || '').trim();
      const targetCategory = rawCategory
        ? await prisma.category.findFirst({
            where: {
              OR: [{ code: rawCategory }, { id: rawCategory }],
            },
          })
        : null;

      const targetYearCategory = targetCategory
        ? await prisma.competitionYearCategory.findUnique({
            where: {
              competitionYearId_categoryId: {
                competitionYearId: existing.competitionYearId,
                categoryId: targetCategory.id,
              },
            },
          })
        : null;

      if (!targetCategory || !targetYearCategory || !targetYearCategory.isActive) {
        set.status = 400;
        return {
          success: false,
          message: 'หมวดหมู่เป้าหมายไม่ถูกต้องหรือไม่ได้เปิดใช้งานในปีการแข่งขันนี้',
        };
      }

      if (targetCategory.id === existing.categoryId) {
        return {
          success: true,
          unchanged: true,
          clearedEvaluationsCount: 0,
          data: formatDossierResponse(existing, true),
        };
      }

      const evalCount = await prisma.submissionEvaluation.count({
        where: { submissionId: existing.id },
      });

      if (evalCount > 0 && body.forceClearEvaluations !== true) {
        set.status = 409;
        return {
          success: false,
          requiresConfirmation: true,
          evaluationsCount: evalCount,
          message: `ผลงานนี้มีผลการประเมินจากกรรมการแล้ว ${evalCount} รายการ การย้ายหมวดหมู่จะล้างคะแนนเดิมทั้งหมด ยืนยันการดำเนินการหรือไม่`,
        };
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (evalCount > 0) {
          await tx.submissionEvaluation.deleteMany({
            where: { submissionId: existing.id },
          });
        }
        return tx.submission.update({
          where: { id: existing.id },
          data: {
            categoryId: targetCategory.id,
            competitionYearCategoryId: targetYearCategory.id,
          },
          include: submissionRelationsInclude,
        });
      });

      return {
        success: true,
        clearedEvaluationsCount: evalCount,
        message: 'ย้ายหมวดหมู่ผลงานเรียบร้อยแล้ว',
        data: formatDossierResponse(updated, true),
      };
    },
    {
      body: reassignCategorySchema,
    }
  )

  // Get My Submissions for Logged-In Contestant
  .get('/my', async ({ currentUser, set }) => {
    if (!currentUser) {
      set.status = 401;
      return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
    }

    const submissions = await prisma.submission.findMany({
      where: { userId: currentUser.id },
      include: submissionRelationsInclude,
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: submissions.map((s) => maskSubmissionForApiResponse(s)),
    };
  })

  // Delete Submission (Contestant: owner-only + DRAFT-only; Admin: guarded by COMPLETED & force flag)
  .delete(
    '/:id',
    async ({ params, query, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role === Role.ADMIN) {
        const existing = await prisma.submission.findUnique({
          where: { id: params.id },
          include: {
            competitionYear: true,
            _count: { select: { evaluations: true } },
          },
        });

        if (!existing) {
          set.status = 404;
          return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
        }

        if (existing.competitionYear.status === CompetitionStatus.COMPLETED) {
          set.status = 400;
          return {
            success: false,
            message: 'ไม่สามารถลบผลงานในปีการแข่งขันที่เสร็จสิ้นแล้วได้',
          };
        }

        const evaluationsCount = existing._count.evaluations;
        if (
          (evaluationsCount > 0 || existing.status === SubmissionStatus.AWARDED) &&
          query.force !== 'true'
        ) {
          set.status = 409;
          return {
            success: false,
            requiresConfirmation: true,
            evaluationsCount,
            status: existing.status,
            message: `ผลงานนี้มีผลการประเมินจากกรรมการแล้ว ${evaluationsCount} รายการ หรือมีสถานะ ${existing.status} การลบจะล้างข้อมูลและรายชื่อในประกาศที่เกี่ยวข้อง ยืนยันหรือไม่`,
          };
        }

        await prisma.$transaction(async (tx) => {
          await tx.announcementRoster.deleteMany({
            where: { submissionId: existing.id },
          });
          await tx.submission.delete({
            where: { id: existing.id },
          });
        });

        return {
          success: true,
          message: 'ลบผลงานเรียบร้อยแล้ว',
          deletedId: existing.id,
          trackingCode: existing.trackingCode,
        };
      }

      const existing = await prisma.submission.findUnique({
        where: { id: params.id },
        select: {
          id: true,
          userId: true,
          status: true,
          trackingCode: true,
        },
      });

      if (!existing) {
        set.status = 404;
        return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
      }

      if (currentUser.id !== existing.userId) {
        set.status = 403;
        return { success: false, message: 'ไม่มีสิทธิ์ลบฉบับร่างของผู้ใช้อื่น' };
      }

      if (existing.status !== SubmissionStatus.DRAFT) {
        set.status = 400;
        return {
          success: false,
          message: 'สามารถลบได้เฉพาะผลงานที่อยู่ในสถานะฉบับร่าง (DRAFT) เท่านั้น',
        };
      }

      await prisma.submission.delete({
        where: { id: existing.id },
      });

      return {
        success: true,
        message: 'ลบฉบับร่างผลงานเรียบร้อยแล้ว',
        deletedId: existing.id,
        trackingCode: existing.trackingCode,
      };
    },
    {
      query: t.Object({
        force: t.Optional(t.String()),
      }),
    }
  )

  // Get Single Submission by ID (with strict redaction for public lookup)
  .get('/:id', async ({ params, currentUser, set }) => {
    const found = await prisma.submission.findUnique({
      where: { id: params.id },
      include: submissionRelationsInclude,
    });

    if (!found) {
      set.status = 404;
      return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
    }

    const isOwnerOrAdmin = await canViewFullDossier(found, currentUser);
    if (!isOwnerOrAdmin && found.status === SubmissionStatus.DRAFT) {
      set.status = 404;
      return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
    }

    return {
      success: true,
      data: formatDossierResponse(found, isOwnerOrAdmin),
    };
  });
