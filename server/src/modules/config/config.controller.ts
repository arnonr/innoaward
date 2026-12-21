import { Elysia, t } from 'elysia';
import { prisma } from '../../lib/prisma';
import { authPlugin } from '../../middlewares/auth.middleware';
import { CompetitionStatus, Role } from '@prisma/client';
import {
  DEFAULT_RUBRIC_CONFIG,
  normalizeRubricConfig,
  validateRubricCriteriaInput,
} from '../judging/rubric-utils';
import {
  computeCriteriaTreeScore,
  getActiveLeavesForRound,
  normalizeCriteriaTree,
  validateCriteriaTreeInput,
  type CategoryCriteriaTree,
  type EvalRoundKey,
} from '../judging/criteria-tree-utils';
import { getDefaultCriteriaTree2570 } from './criteria-2570-defaults';
import {
  CATEGORIES_2570_DEFAULTS,
  DEFAULT_SHARED_CRITERIA_2570,
  KMUTNB_TROPHY_SHORT_TH,
  KMUTNB_TROPHY_TITLE_TH,
  LEVELS_2570_DEFAULTS,
  PROTOTYPE_RULE_TH,
  ROYAL_TROPHY_SHORT_TH,
  ROYAL_TROPHY_TITLE_TH,
  formatLevelPrizeSummaryLine,
  getDefaultCategory2570ByCode,
  maskPrizeBreakdown,
  maskRoyalTrophyText,
  normalizeSharedCriteriaConfig,
  resolvePublicTrophyFields,
  sanitizeExampleWorks,
  sanitizeExtraCriteria,
  sanitizeSubTopics,
  validateSharedCriteriaInput,
} from './competition-defaults';

async function applyCriteriaTreeWithRecalculation(params: {
  targetYearId: string;
  categoryId: string;
  yearCatId: string;
  nextTree: CategoryCriteriaTree;
  force: boolean;
}) {
  const { targetYearId, categoryId, yearCatId, nextTree, force } = params;

  const existingEvals = await prisma.submissionEvaluation.findMany({
    where: {
      submission: {
        competitionYearId: targetYearId,
        categoryId,
      },
    },
    select: {
      id: true,
      round: true,
      scores: true,
      weightedTotal: true,
    },
  });

  const recalculable: Array<{ id: string; weightedTotal: number }> = [];
  const incompatible: string[] = [];

  for (const ev of existingEvals) {
    const scoreObj =
      ev.scores && typeof ev.scores === 'object' && !Array.isArray(ev.scores)
        ? (ev.scores as Record<string, unknown>)
        : null;
    const activeLeafCodes = new Set(
      getActiveLeavesForRound(nextTree, ev.round as EvalRoundKey).map((l) => l.code)
    );
    const hasOrphanedLeaf = scoreObj
      ? Object.keys(scoreObj).some((key) => !activeLeafCodes.has(key))
      : false;
    const calc = computeCriteriaTreeScore(
      scoreObj,
      nextTree,
      ev.round as EvalRoundKey
    );
    if (calc.valid && calc.weightedTotal !== undefined && !hasOrphanedLeaf) {
      recalculable.push({ id: ev.id, weightedTotal: calc.weightedTotal });
    } else {
      incompatible.push(ev.id);
    }
  }

  if (incompatible.length > 0 && !force) {
    return {
      conflict: true as const,
      affectedEvaluationsCount: existingEvals.length,
      incompatibleCount: incompatible.length,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.competitionYearCategory.update({
      where: { id: yearCatId },
      data: { criteriaTree: nextTree as any },
    });
    for (const item of recalculable) {
      await tx.submissionEvaluation.update({
        where: { id: item.id },
        data: { weightedTotal: item.weightedTotal },
      });
    }
  });

  return {
    conflict: false as const,
    recalculatedEvaluationsCount: recalculable.length,
    incompatibleEvaluationsCount: incompatible.length,
  };
}

function sanitizePrizeBreakdown(rawBreakdown: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rawBreakdown)) return [];
  return rawBreakdown.filter(
    (raw): raw is Record<string, unknown> =>
      Boolean(raw && typeof raw === 'object' && !Array.isArray(raw))
  );
}

function formatYearCategoryResponse(
  yc: {
    customNameTh: string | null;
    customNameEn: string | null;
    customDescription: string | null;
    summaryTh: string | null;
    subTopics: unknown;
    exampleWorks: unknown;
    overlapHintTh: string | null;
    extraCriteria: unknown;
    criteriaTree?: unknown;
    orderIndex: number;
    isActive: boolean;
    category: {
      id: string;
      code: string;
      nameTh: string;
      nameEn: string;
      descriptionTh: string | null;
      icon: string | null;
      color: string | null;
      bgImage: string | null;
    };
  },
  yearNum = 2570
) {
  const fallbackSpec = getDefaultCategory2570ByCode(yc.category.code);
  const customTree = normalizeCriteriaTree(yc.criteriaTree);
  const criteriaTree =
    customTree ??
    (yearNum >= 2570 ? (getDefaultCriteriaTree2570(yc.category.code) ?? null) : null);

  return {
    id: yc.category.code,
    code: yc.category.code,
    categoryId: yc.category.id,
    nameTh: yc.customNameTh || yc.category.nameTh,
    nameEn: yc.customNameEn || yc.category.nameEn,
    summaryTh: yc.summaryTh ?? fallbackSpec?.summaryTh ?? '',
    descriptionTh:
      yc.customDescription || yc.category.descriptionTh || fallbackSpec?.descriptionTh || '',
    subTopics:
      yc.subTopics != null ? sanitizeSubTopics(yc.subTopics) : (fallbackSpec?.subTopics ?? []),
    exampleWorks:
      yc.exampleWorks != null
        ? sanitizeExampleWorks(yc.exampleWorks)
        : (fallbackSpec?.exampleWorks ?? []),
    overlapHintTh: yc.overlapHintTh ?? fallbackSpec?.overlapHintTh ?? '',
    extraCriteria:
      yc.extraCriteria != null ? sanitizeExtraCriteria(yc.extraCriteria) : [],
    criteriaTree,
    icon: yc.category.icon,
    color: yc.category.color,
    bgImage: yc.category.bgImage,
    orderIndex: yc.orderIndex,
    isActive: yc.isActive,
  };
}

const yearConfigInclude = {
  categories: {
    where: { isActive: true },
    include: { category: true },
    orderBy: { orderIndex: 'asc' as const },
  },
  levels: {
    where: { isActive: true },
    include: { educationLevel: true },
    orderBy: { orderIndex: 'asc' as const },
  },
};

export const configController = new Elysia()
  .use(authPlugin)
  // Healthcheck with Database Ping
  .get('/api/health', async () => {
    let dbStatus = 'connected';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'disconnected';
    }

    return {
      status: 'ok',
      service: 'KMUTNB Innovation Awards 2027 API Engine',
      timestamp: new Date().toISOString(),
      engine: 'Elysia.js on Bun',
      database: dbStatus,
    };
  })

  // Dynamic Competition Config (supports optional ?year=2570)
  .get(
    '/api/config',
    async ({ query }) => {
      const requestedYear = query.year ? parseInt(query.year, 10) : NaN;
      let targetYear = !Number.isNaN(requestedYear)
        ? await prisma.competitionYear.findUnique({
            where: { year: requestedYear },
            include: yearConfigInclude,
          })
        : null;

      if (!targetYear) {
        targetYear = await prisma.competitionYear.findFirst({
          where: { isCurrent: true },
          include: yearConfigInclude,
        });
      }

      const allYears = await prisma.competitionYear.findMany({
        orderBy: { year: 'desc' },
      });

      const categoriesFormatted = targetYear
        ? targetYear.categories.map((yc) => formatYearCategoryResponse(yc, targetYear.year))
        : CATEGORIES_2570_DEFAULTS.map((spec) => ({
            id: spec.code,
            code: spec.code,
            categoryId: spec.code,
            nameTh: spec.nameTh,
            nameEn: spec.nameEn,
            summaryTh: spec.summaryTh,
            descriptionTh: spec.descriptionTh,
            subTopics: spec.subTopics,
            exampleWorks: spec.exampleWorks,
            overlapHintTh: spec.overlapHintTh,
            extraCriteria: spec.extraCriteria,
            criteriaTree: getDefaultCriteriaTree2570(spec.code) ?? null,
            icon: spec.icon,
            color: spec.color,
            bgImage: spec.bgImage,
            orderIndex: spec.orderIndex,
            isActive: true,
          }));

      const royalTrophyPublished = Boolean(targetYear?.royalTrophyPublished);

      const levelsFormatted = targetYear
        ? targetYear.levels.map((yl) => {
            const breakdown = maskPrizeBreakdown(yl.prizeBreakdown, royalTrophyPublished);
            const { trophyTitleTh, trophyShortTh } = resolvePublicTrophyFields({
              isRoyalTrophy: yl.isRoyalTrophy,
              royalTrophyPublished,
              trophyTitleTh: yl.trophyTitleTh,
              trophyShortTh: yl.trophyShortTh,
            });

            return {
              id: yl.educationLevel.code,
              code: yl.educationLevel.code,
              educationLevelId: yl.educationLevelId,
              nameTh: yl.customNameTh || yl.educationLevel.nameTh,
              nameEn: yl.customNameEn || yl.educationLevel.nameEn,
              eligible: yl.customEligibleTh || yl.educationLevel.eligibleTh || '',
              trophyTitleTh,
              trophyShortTh,
              isRoyalTrophy: yl.isRoyalTrophy,
              totalPrizeAmount: yl.totalPrizeAmount,
              requiresPrototype: yl.requiresPrototype,
              prototypeRuleTh: yl.prototypeRuleTh || PROTOTYPE_RULE_TH,
              prizeBreakdown: breakdown,
            };
          })
        : LEVELS_2570_DEFAULTS.map((spec) => {
            const { trophyTitleTh, trophyShortTh } = resolvePublicTrophyFields({
              isRoyalTrophy: spec.isRoyalTrophy,
              royalTrophyPublished: false,
              trophyTitleTh: spec.trophyTitleTh,
              trophyShortTh: spec.trophyShortTh,
            });

            return {
              id: spec.code,
              code: spec.code,
              educationLevelId: spec.code,
              nameTh: spec.nameTh,
              nameEn: spec.nameEn,
              eligible: spec.eligibleTh,
              trophyTitleTh,
              trophyShortTh,
              isRoyalTrophy: spec.isRoyalTrophy,
              totalPrizeAmount: spec.totalPrizeAmount,
              requiresPrototype: spec.requiresPrototype,
              prototypeRuleTh: spec.prototypeRuleTh,
              prizeBreakdown: maskPrizeBreakdown(spec.prizeBreakdown, false),
            };
          });

      const totalPrizePool = levelsFormatted.reduce((sum, l) => sum + l.totalPrizeAmount, 0);
      const totalAwardCount = levelsFormatted.reduce((sum, l) => {
        if (l.prizeBreakdown.length === 0) return sum + 6;
        const levelAwards = l.prizeBreakdown.reduce((acc, item: any) => {
          const count = Number(item.count) > 0 ? Number(item.count) : 1;
          return acc + count;
        }, 0);
        return sum + levelAwards;
      }, 0);

      const prizes = levelsFormatted.map((l) => ({
        rank: l.nameTh,
        title: formatLevelPrizeSummaryLine(l),
      }));

      const rubricConfig = normalizeRubricConfig(targetYear?.rubricConfig);
      const sharedCriteria = normalizeSharedCriteriaConfig(targetYear?.sharedCriteriaConfig);

      return {
        event: {
          year: targetYear?.year || 2570,
          yearAd: targetYear?.yearAd || 2027,
          status: targetYear?.status || 'OPEN_FOR_SUBMISSION',
          nameTh:
            targetYear?.titleTh ||
            'โครงการประกวดสิ่งประดิษฐ์ และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี 2570',
          nameEn: targetYear?.titleEn || 'KMUTNB Innovation Awards 2027',
          themeTh: targetYear?.themeTh || 'นวัตกรรมขับเคลื่อนเศรษฐกิจและสังคมที่ยั่งยืน',
          royalTrophyPublished,
          grandPrize: maskRoyalTrophyText(
            targetYear?.grandPrize || ROYAL_TROPHY_TITLE_TH,
            royalTrophyPublished
          ),
          eventDate: targetYear?.eventDate?.toISOString() || '2027-06-25T01:30:00.000Z',
          submissionStart: targetYear?.submissionStart?.toISOString() || '2026-10-31T17:00:00.000Z',
          submissionDeadline:
            targetYear?.submissionEnd?.toISOString() ||
            process.env.SUBMISSION_DEADLINE ||
            '2027-02-28T16:59:59.000Z',
          organizer: 'อุทยานเทคโนโลยี มจพ.',
        },
        rubricConfig,
        sharedCriteria,
        years: allYears.map((y) => ({
          id: y.id,
          year: y.year,
          yearAd: y.yearAd,
          titleTh: y.titleTh,
          titleEn: y.titleEn,
          isCurrent: y.isCurrent,
          royalTrophyPublished: Boolean(y.royalTrophyPublished),
          status: y.status,
          submissionDeadline: y.submissionEnd?.toISOString() || null,
        })),
        categories: categoriesFormatted,
        educationLevels: levelsFormatted,
        totalPrizePool,
        totalAwardCount,
        prizes,
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
      }),
    }
  )

  // Update Competition Year Lifecycle Status (Admin Only)
  .patch(
    '/api/config/year-status',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถเปลี่ยนสถานะปีการแข่งขันได้',
        };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const updated = await prisma.competitionYear.update({
        where: { id: targetYear.id },
        data: { status: body.status },
      });

      return {
        success: true,
        message: `อัปเดตสถานะปีการแข่งขัน ${updated.year} เป็น ${updated.status} เรียบร้อยแล้ว`,
        year: updated.year,
        status: updated.status,
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        status: t.Enum(CompetitionStatus),
      }),
    }
  )

  // Update Submission Deadline (Admin Only)
  .patch(
    '/api/config/deadline',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถแก้ไขวันปิดรับสมัครได้',
        };
      }

      const parsedDate = new Date(body.submissionDeadline);
      if (Number.isNaN(parsedDate.getTime())) {
        set.status = 400;
        return { success: false, message: 'รูปแบบวันที่ไม่ถูกต้อง (กรุณาระบุเป็น ISO 8601)' };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const updated = await prisma.competitionYear.update({
        where: { id: targetYear.id },
        data: { submissionEnd: parsedDate },
      });

      return {
        success: true,
        message: 'อัปเดตวันปิดรับสมัครเรียบร้อยแล้ว',
        submissionDeadline: updated.submissionEnd?.toISOString() || parsedDate.toISOString(),
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        submissionDeadline: t.String({ minLength: 4 }),
      }),
    }
  )

  // Update Weighted Rubric Configuration per Competition Year (Admin Only)
  .patch(
    '/api/config/rubric',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถตั้งค่าเกณฑ์การให้คะแนนได้',
        };
      }

      const validation = validateRubricCriteriaInput(body.criteria);
      if (!validation.valid || !validation.criteria) {
        set.status = 400;
        return { success: false, message: validation.message };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      await prisma.competitionYear.update({
        where: { id: targetYear.id },
        data: { rubricConfig: validation.criteria as any },
      });

      return {
        success: true,
        message: 'บันทึกเกณฑ์และค่าน้ำหนักคะแนนเรียบร้อยแล้ว',
        rubricConfig: validation.criteria,
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        criteria: t.Array(t.Any()),
      }),
    }
  )

  // Toggle Royal Trophy Public Visibility per Competition Year (Admin Only)
  .patch(
    '/api/config/royal-trophy',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถตั้งค่าการเผยแพร่ชื่อถ้วยรางวัลได้',
        };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const nextPublished = Boolean(body.royalTrophyPublished);
      await prisma.competitionYear.update({
        where: { id: targetYear.id },
        data: { royalTrophyPublished: nextPublished },
      });

      return {
        success: true,
        message: nextPublished
          ? `เปิดเผยแพร่ชื่อถ้วยพระราชทานฯ ประจำปี ${targetYear.year} สู่สาธารณะเรียบร้อยแล้ว`
          : `ซ่อนชื่อถ้วยพระราชทานฯ ประจำปี ${targetYear.year} ชั่วคราว (แสดงเป็น "ถ้วยรางวัลเกียรติยศ") เรียบร้อยแล้ว`,
        year: targetYear.year,
        royalTrophyPublished: nextPublished,
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        royalTrophyPublished: t.Boolean(),
      }),
    }
  )

  // Update Shared Admission & Eligibility Criteria per Competition Year (Admin Only)
  .patch(
    '/api/config/shared-criteria',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถตั้งค่าคุณสมบัติและเกณฑ์การรับสมัครกลางได้',
        };
      }

      const validation = validateSharedCriteriaInput(body.sharedCriteria);
      if (!validation.valid || !validation.config) {
        set.status = 400;
        return { success: false, message: validation.message };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      await prisma.competitionYear.update({
        where: { id: targetYear.id },
        data: { sharedCriteriaConfig: validation.config as any },
      });

      return {
        success: true,
        message: 'บันทึกคุณสมบัติและเกณฑ์การรับสมัครกลางเรียบร้อยแล้ว',
        sharedCriteria: validation.config,
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        sharedCriteria: t.Any(),
      }),
    }
  )

  // Add or Update Dynamic Innovation Category for a Competition Year (Admin Only)
  .post(
    '/api/config/categories',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถจัดการกลุ่มนวัตกรรมได้',
        };
      }

      const cleanCode = body.code
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_');
      if (!cleanCode || !body.nameTh.trim()) {
        set.status = 400;
        return { success: false, message: 'กรุณาระบุรหัสและชื่อกลุ่มนวัตกรรม' };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({
            where: { year: body.year },
            include: { levels: { where: { isActive: true } } },
          })
        : await prisma.competitionYear.findFirst({
            where: { isCurrent: true },
            include: { levels: { where: { isActive: true } } },
          });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const activeYearPool = targetYear.levels.reduce(
        (sum, lvl) => sum + (Number(lvl.totalPrizeAmount) || 0),
        0
      );
      const hasRoyalLevel = targetYear.levels.some((lvl) => lvl.isRoyalTrophy);
      const hasKmutnbLevel = targetYear.levels.some((lvl) => !lvl.isRoyalTrophy);
      const trophyClause =
        hasRoyalLevel && hasKmutnbLevel
          ? `ชิง${ROYAL_TROPHY_SHORT_TH} ${KMUTNB_TROPHY_SHORT_TH}`
          : hasRoyalLevel
            ? `ชิง${ROYAL_TROPHY_SHORT_TH}`
            : `ชิง${KMUTNB_TROPHY_SHORT_TH}`;
      const categoryPrizeSummary =
        activeYearPool > 0
          ? `${trophyClause} เงินรางวัลรวม ${activeYearPool.toLocaleString('en-US')} บาท และเกียรติบัตร`
          : `ชิง${ROYAL_TROPHY_SHORT_TH} ${KMUTNB_TROPHY_SHORT_TH} เงินรางวัลรวม 255,000 บาท และเกียรติบัตร`;

      let cat = await prisma.category.findUnique({
        where: { code: cleanCode },
      });

      if (!cat) {
        const existingCount = await prisma.category.count();
        cat = await prisma.category.create({
          data: {
            code: cleanCode,
            nameTh: body.nameTh.trim(),
            nameEn: body.nameEn?.trim() || body.nameTh.trim(),
            descriptionTh: body.descriptionTh?.trim() || '',
            icon: body.icon?.trim() || 'Box',
            color: body.color || '#06B6D4',
            bgImage: body.bgImage?.trim() || '/domain-engineering.jpg',
            orderIndex: body.orderIndex ?? existingCount + 1,
            isActive: targetYear.isCurrent ? (body.isActive ?? true) : false,
          },
        });
      } else if (
        targetYear.isCurrent &&
        body.isActive !== undefined &&
        cat.isActive !== body.isActive
      ) {
        cat = await prisma.category.update({
          where: { id: cat.id },
          data: { isActive: body.isActive },
        });
      }

      const existingYearCat = await prisma.competitionYearCategory.findUnique({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: targetYear.id,
            categoryId: cat.id,
          },
        },
      });

      const fallbackSpec = getDefaultCategory2570ByCode(cleanCode);
      const resolvedCustomNameTh = body.nameTh.trim();
      const resolvedCustomNameEn =
        body.nameEn !== undefined
          ? body.nameEn.trim() || body.nameTh.trim()
          : existingYearCat
            ? existingYearCat.customNameEn
            : cat.nameEn;
      const resolvedCustomDescription =
        body.descriptionTh !== undefined
          ? body.descriptionTh.trim()
          : existingYearCat
            ? existingYearCat.customDescription
            : cat.descriptionTh || '';
      const resolvedSummaryTh =
        body.summaryTh !== undefined
          ? body.summaryTh.trim()
          : existingYearCat
            ? existingYearCat.summaryTh
            : (fallbackSpec?.summaryTh ?? '');
      const resolvedSubTopics =
        body.subTopics !== undefined
          ? sanitizeSubTopics(body.subTopics)
          : existingYearCat
            ? undefined
            : (fallbackSpec?.subTopics ?? []);
      const resolvedExampleWorks =
        body.exampleWorks !== undefined
          ? sanitizeExampleWorks(body.exampleWorks)
          : existingYearCat
            ? undefined
            : (fallbackSpec?.exampleWorks ?? []);
      const resolvedOverlapHintTh =
        body.overlapHintTh !== undefined
          ? body.overlapHintTh.trim()
          : existingYearCat
            ? existingYearCat.overlapHintTh
            : (fallbackSpec?.overlapHintTh ?? '');
      const resolvedExtraCriteria =
        body.extraCriteria !== undefined
          ? sanitizeExtraCriteria(body.extraCriteria)
          : existingYearCat
            ? undefined
            : (fallbackSpec?.extraCriteria ?? []);
      const resolvedIsActive =
        body.isActive !== undefined ? body.isActive : (existingYearCat?.isActive ?? true);
      const resolvedOrderIndex =
        body.orderIndex !== undefined
          ? body.orderIndex
          : (existingYearCat?.orderIndex ?? cat.orderIndex);

      const yearCat = await prisma.competitionYearCategory.upsert({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: targetYear.id,
            categoryId: cat.id,
          },
        },
        update: {
          customNameTh: resolvedCustomNameTh,
          customNameEn: resolvedCustomNameEn,
          customDescription: resolvedCustomDescription,
          summaryTh: resolvedSummaryTh,
          ...(resolvedSubTopics !== undefined ? { subTopics: resolvedSubTopics as any } : {}),
          ...(resolvedExampleWorks !== undefined
            ? { exampleWorks: resolvedExampleWorks as any }
            : {}),
          overlapHintTh: resolvedOverlapHintTh,
          ...(resolvedExtraCriteria !== undefined
            ? { extraCriteria: resolvedExtraCriteria as any }
            : {}),
          isActive: resolvedIsActive,
          orderIndex: resolvedOrderIndex,
        },
        create: {
          competitionYearId: targetYear.id,
          categoryId: cat.id,
          customNameTh: resolvedCustomNameTh,
          customNameEn: resolvedCustomNameEn,
          customDescription: resolvedCustomDescription,
          summaryTh: resolvedSummaryTh,
          subTopics: (resolvedSubTopics ?? []) as any,
          exampleWorks: (resolvedExampleWorks ?? []) as any,
          overlapHintTh: resolvedOverlapHintTh,
          extraCriteria: (resolvedExtraCriteria ?? []) as any,
          prizeSummary: categoryPrizeSummary,
          isActive: resolvedIsActive,
          orderIndex: resolvedOrderIndex,
        },
        include: { category: true },
      });

      return {
        success: true,
        message: 'อัปเดตกลุ่มนวัตกรรมประจำปีเรียบร้อยแล้ว',
        data: formatYearCategoryResponse(yearCat, targetYear.year),
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        code: t.String({ minLength: 2 }),
        nameTh: t.String({ minLength: 2 }),
        nameEn: t.Optional(t.String()),
        summaryTh: t.Optional(t.String()),
        descriptionTh: t.Optional(t.String()),
        subTopics: t.Optional(t.Array(t.Any())),
        exampleWorks: t.Optional(t.Array(t.Any())),
        overlapHintTh: t.Optional(t.String()),
        extraCriteria: t.Optional(t.Array(t.Any())),
        icon: t.Optional(t.String()),
        color: t.Optional(t.String()),
        bgImage: t.Optional(t.String()),
        orderIndex: t.Optional(t.Number()),
        isActive: t.Optional(t.Boolean()),
      }),
    }
  )

  // Get Per-Category EAS Leaf-Weighted Criteria Tree
  .get(
    '/api/config/categories/:categoryCode/criteria-tree',
    async ({ params, query, set }) => {
      const requestedYear = query.year ? parseInt(query.year, 10) : NaN;
      const targetYear = !Number.isNaN(requestedYear)
        ? await prisma.competitionYear.findUnique({ where: { year: requestedYear } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const category = await prisma.category.findUnique({
        where: { code: params.categoryCode },
      });
      if (!category) {
        set.status = 404;
        return { success: false, message: 'ไม่พบหมวดนวัตกรรมที่ระบุ' };
      }

      const yearCat = await prisma.competitionYearCategory.findUnique({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: targetYear.id,
            categoryId: category.id,
          },
        },
      });
      if (!yearCat) {
        set.status = 404;
        return {
          success: false,
          message: `ไม่พบหมวดนวัตกรรม "${category.code}" ในปีการแข่งขัน ${targetYear.year}`,
        };
      }

      const customTree = normalizeCriteriaTree(yearCat.criteriaTree);
      const defaultTree =
        targetYear.year >= 2570 ? (getDefaultCriteriaTree2570(category.code) ?? null) : null;
      const criteriaTree = customTree ?? defaultTree;
      const isCustom = Boolean(
        customTree &&
          (!defaultTree || JSON.stringify(customTree) !== JSON.stringify(defaultTree))
      );

      return {
        success: true,
        year: targetYear.year,
        categoryCode: category.code,
        criteriaTree,
        isCustom,
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
      }),
    }
  )

  // Update Per-Category EAS Leaf-Weighted Criteria Tree (Admin Only)
  .put(
    '/api/config/categories/:categoryCode/criteria-tree',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถแก้ไขเกณฑ์การให้คะแนนรายหมวดได้',
        };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const category = await prisma.category.findUnique({
        where: { code: params.categoryCode },
      });
      if (!category) {
        set.status = 404;
        return { success: false, message: 'ไม่พบหมวดนวัตกรรมที่ระบุ' };
      }

      const yearCat = await prisma.competitionYearCategory.findUnique({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: targetYear.id,
            categoryId: category.id,
          },
        },
      });
      if (!yearCat) {
        set.status = 404;
        return {
          success: false,
          message: `ไม่พบหมวดนวัตกรรม "${category.code}" ในปีการแข่งขัน ${targetYear.year}`,
        };
      }

      const validation = validateCriteriaTreeInput(body.criteriaTree);
      if (!validation.valid || !validation.tree) {
        set.status = 400;
        return { success: false, message: validation.message };
      }

      const result = await applyCriteriaTreeWithRecalculation({
        targetYearId: targetYear.id,
        categoryId: category.id,
        yearCatId: yearCat.id,
        nextTree: validation.tree,
        force: body.force === true,
      });

      if (result.conflict) {
        set.status = 409;
        return {
          success: false,
          requiresConfirmation: true,
          affectedEvaluationsCount: result.affectedEvaluationsCount,
          incompatibleCount: result.incompatibleCount,
          message: `พบผลการประเมินเดิม ${result.incompatibleCount} จาก ${result.affectedEvaluationsCount} รายการที่ไม่สอดคล้องกับโครงสร้างเกณฑ์ใหม่ กรุณายืนยันหากต้องการบันทึกต่อ`,
        };
      }

      return {
        success: true,
        message: `บันทึกเกณฑ์การให้คะแนนของหมวด "${category.nameTh}" ประจำปี ${targetYear.year} เรียบร้อยแล้ว`,
        criteriaTree: validation.tree,
        recalculatedEvaluationsCount: result.recalculatedEvaluationsCount,
        incompatibleEvaluationsCount: result.incompatibleEvaluationsCount,
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        criteriaTree: t.Any(),
        force: t.Optional(t.Boolean()),
      }),
    }
  )

  // Reset Per-Category Criteria Tree to 2570 Default EAS Seed (Admin Only)
  .post(
    '/api/config/categories/:categoryCode/criteria-tree/reset',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถรีเซ็ตเกณฑ์การให้คะแนนได้',
        };
      }

      const requestedYear = body?.year;
      const targetYear = requestedYear
        ? await prisma.competitionYear.findUnique({ where: { year: requestedYear } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      const category = await prisma.category.findUnique({
        where: { code: params.categoryCode },
      });
      if (!category) {
        set.status = 404;
        return { success: false, message: 'ไม่พบหมวดนวัตกรรมที่ระบุ' };
      }

      const yearCat = await prisma.competitionYearCategory.findUnique({
        where: {
          competitionYearId_categoryId: {
            competitionYearId: targetYear.id,
            categoryId: category.id,
          },
        },
      });
      if (!yearCat) {
        set.status = 404;
        return {
          success: false,
          message: `ไม่พบหมวดนวัตกรรม "${category.code}" ในปีการแข่งขัน ${targetYear.year}`,
        };
      }

      const defaultTree = getDefaultCriteriaTree2570(category.code);
      if (!defaultTree) {
        set.status = 400;
        return {
          success: false,
          message: `ไม่พบเกณฑ์มาตรฐานเริ่มต้นประจำปี 2570 สำหรับหมวด "${category.code}"`,
        };
      }

      const result = await applyCriteriaTreeWithRecalculation({
        targetYearId: targetYear.id,
        categoryId: category.id,
        yearCatId: yearCat.id,
        nextTree: defaultTree,
        force: body?.force === true,
      });

      if (result.conflict) {
        set.status = 409;
        return {
          success: false,
          requiresConfirmation: true,
          affectedEvaluationsCount: result.affectedEvaluationsCount,
          incompatibleCount: result.incompatibleCount,
          message: `พบผลการประเมินเดิม ${result.incompatibleCount} จาก ${result.affectedEvaluationsCount} รายการที่ไม่สอดคล้องกับเกณฑ์มาตรฐานเริ่มต้น กรุณายืนยันหากต้องการรีเซ็ตต่อ`,
        };
      }

      return {
        success: true,
        message: `รีเซ็ตเกณฑ์การให้คะแนนของหมวด "${category.nameTh}" เป็นค่ามาตรฐานปี 2570 เรียบร้อยแล้ว`,
        criteriaTree: defaultTree,
        recalculatedEvaluationsCount: result.recalculatedEvaluationsCount,
        incompatibleEvaluationsCount: result.incompatibleEvaluationsCount,
      };
    },
    {
      body: t.Optional(
        t.Object({
          year: t.Optional(t.Number()),
          force: t.Optional(t.Boolean()),
        })
      ),
    }
  )

  // Add or Update Dynamic Competition Level for a Competition Year (Admin Only)
  .post(
    '/api/config/levels',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถจัดการประเภทการแข่งขันได้',
        };
      }

      const cleanCode = body.code
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_');
      if (!cleanCode || !body.nameTh.trim()) {
        set.status = 400;
        return { success: false, message: 'กรุณาระบุรหัสและชื่อประเภทการแข่งขัน' };
      }

      const targetYear = body.year
        ? await prisma.competitionYear.findUnique({ where: { year: body.year } })
        : await prisma.competitionYear.findFirst({ where: { isCurrent: true } });

      if (!targetYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขันที่ระบุ' };
      }

      let eduLevel = await prisma.educationLevel.findUnique({
        where: { code: cleanCode },
      });

      if (!eduLevel) {
        const existingCount = await prisma.educationLevel.count();
        eduLevel = await prisma.educationLevel.create({
          data: {
            code: cleanCode,
            nameTh: body.nameTh.trim(),
            nameEn: body.nameEn?.trim() || body.nameTh.trim(),
            eligibleTh: body.eligibleTh?.trim() || '',
            eligibleEn: '',
            orderIndex: body.orderIndex ?? existingCount + 1,
            isActive: targetYear.isCurrent ? (body.isActive ?? true) : false,
          },
        });
      } else if (
        targetYear.isCurrent &&
        body.isActive !== undefined &&
        eduLevel.isActive !== body.isActive
      ) {
        eduLevel = await prisma.educationLevel.update({
          where: { id: eduLevel.id },
          data: { isActive: body.isActive },
        });
      }

      const existingYearLevel = await prisma.competitionYearLevel.findUnique({
        where: {
          competitionYearId_educationLevelId: {
            competitionYearId: targetYear.id,
            educationLevelId: eduLevel.id,
          },
        },
      });

      const resolvedIsRoyal =
        body.isRoyalTrophy !== undefined
          ? body.isRoyalTrophy
          : (existingYearLevel?.isRoyalTrophy ?? false);

      const resolvedTrophyTitleTh =
        (typeof body.trophyTitleTh === 'string' && body.trophyTitleTh.trim()) ||
        (existingYearLevel &&
        (body.isRoyalTrophy === undefined ||
          body.isRoyalTrophy === existingYearLevel.isRoyalTrophy) &&
        existingYearLevel.trophyTitleTh.trim()
          ? existingYearLevel.trophyTitleTh.trim()
          : resolvedIsRoyal
            ? ROYAL_TROPHY_TITLE_TH
            : KMUTNB_TROPHY_TITLE_TH);

      const resolvedTrophyShortTh =
        (typeof body.trophyShortTh === 'string' && body.trophyShortTh.trim()) ||
        (existingYearLevel &&
        (body.isRoyalTrophy === undefined ||
          body.isRoyalTrophy === existingYearLevel.isRoyalTrophy) &&
        existingYearLevel.trophyShortTh.trim()
          ? existingYearLevel.trophyShortTh.trim()
          : resolvedIsRoyal
            ? ROYAL_TROPHY_SHORT_TH
            : KMUTNB_TROPHY_SHORT_TH);

      const resolvedTotalPrizeAmount =
        body.totalPrizeAmount !== undefined && Number.isFinite(body.totalPrizeAmount)
          ? Math.max(0, Math.round(body.totalPrizeAmount))
          : (existingYearLevel?.totalPrizeAmount ?? 75000);

      const resolvedPrizeBreakdown =
        body.prizeBreakdown !== undefined
          ? sanitizePrizeBreakdown(body.prizeBreakdown)
          : existingYearLevel?.prizeBreakdown != null
            ? sanitizePrizeBreakdown(existingYearLevel.prizeBreakdown)
            : undefined;

      const resolvedRequiresPrototype =
        body.requiresPrototype !== undefined
          ? body.requiresPrototype
          : (existingYearLevel?.requiresPrototype ?? true);

      const resolvedIsActive =
        body.isActive !== undefined ? body.isActive : (existingYearLevel?.isActive ?? true);

      const resolvedOrderIndex =
        body.orderIndex !== undefined
          ? body.orderIndex
          : (existingYearLevel?.orderIndex ?? eduLevel.orderIndex);

      const yearLevel = await prisma.competitionYearLevel.upsert({
        where: {
          competitionYearId_educationLevelId: {
            competitionYearId: targetYear.id,
            educationLevelId: eduLevel.id,
          },
        },
        update: {
          customNameTh: body.nameTh.trim(),
          customNameEn:
            body.nameEn !== undefined
              ? body.nameEn.trim() || body.nameTh.trim()
              : existingYearLevel?.customNameEn,
          customEligibleTh:
            body.eligibleTh !== undefined
              ? body.eligibleTh.trim()
              : existingYearLevel?.customEligibleTh,
          trophyTitleTh: resolvedTrophyTitleTh,
          trophyShortTh: resolvedTrophyShortTh,
          isRoyalTrophy: resolvedIsRoyal,
          totalPrizeAmount: resolvedTotalPrizeAmount,
          prizeBreakdown: resolvedPrizeBreakdown as any,
          requiresPrototype: resolvedRequiresPrototype,
          prototypeRuleTh: existingYearLevel?.prototypeRuleTh || PROTOTYPE_RULE_TH,
          isActive: resolvedIsActive,
          orderIndex: resolvedOrderIndex,
        },
        create: {
          competitionYearId: targetYear.id,
          educationLevelId: eduLevel.id,
          customNameTh: body.nameTh.trim(),
          customNameEn: body.nameEn?.trim() || eduLevel.nameEn || body.nameTh.trim(),
          customEligibleTh: body.eligibleTh?.trim() ?? eduLevel.eligibleTh ?? '',
          trophyTitleTh: resolvedTrophyTitleTh,
          trophyShortTh: resolvedTrophyShortTh,
          isRoyalTrophy: resolvedIsRoyal,
          totalPrizeAmount: resolvedTotalPrizeAmount,
          prizeBreakdown: resolvedPrizeBreakdown as any,
          requiresPrototype: resolvedRequiresPrototype,
          prototypeRuleTh: PROTOTYPE_RULE_TH,
          isActive: resolvedIsActive,
          orderIndex: resolvedOrderIndex,
        },
      });

      const royalTrophyPublished = Boolean(targetYear.royalTrophyPublished);
      const responseBreakdown = maskPrizeBreakdown(yearLevel.prizeBreakdown, royalTrophyPublished);
      const { trophyTitleTh: publicTrophyTitleTh, trophyShortTh: publicTrophyShortTh } =
        resolvePublicTrophyFields({
          isRoyalTrophy: yearLevel.isRoyalTrophy,
          royalTrophyPublished,
          trophyTitleTh: yearLevel.trophyTitleTh,
          trophyShortTh: yearLevel.trophyShortTh,
        });

      return {
        success: true,
        message: 'อัปเดตประเภทการแข่งขันประจำปีเรียบร้อยแล้ว',
        data: {
          id: eduLevel.code,
          code: eduLevel.code,
          educationLevelId: eduLevel.id,
          nameTh: yearLevel.customNameTh || eduLevel.nameTh,
          nameEn: yearLevel.customNameEn || eduLevel.nameEn,
          eligible: yearLevel.customEligibleTh || eduLevel.eligibleTh || '',
          trophyTitleTh: publicTrophyTitleTh,
          trophyShortTh: publicTrophyShortTh,
          isRoyalTrophy: yearLevel.isRoyalTrophy,
          totalPrizeAmount: yearLevel.totalPrizeAmount,
          requiresPrototype: yearLevel.requiresPrototype,
          prototypeRuleTh: yearLevel.prototypeRuleTh || PROTOTYPE_RULE_TH,
          prizeBreakdown: responseBreakdown,
          prizeSummary: formatLevelPrizeSummaryLine({
            prizeBreakdown: responseBreakdown,
            trophyShortTh: publicTrophyShortTh,
            totalPrizeAmount: yearLevel.totalPrizeAmount,
          }),
          isActive: yearLevel.isActive,
          orderIndex: yearLevel.orderIndex,
        },
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        code: t.String({ minLength: 2 }),
        nameTh: t.String({ minLength: 2 }),
        nameEn: t.Optional(t.String()),
        eligibleTh: t.Optional(t.String()),
        trophyTitleTh: t.Optional(t.String()),
        trophyShortTh: t.Optional(t.String()),
        isRoyalTrophy: t.Optional(t.Boolean()),
        totalPrizeAmount: t.Optional(t.Number()),
        prizeBreakdown: t.Optional(t.Array(t.Any())),
        requiresPrototype: t.Optional(t.Boolean()),
        isActive: t.Optional(t.Boolean()),
        orderIndex: t.Optional(t.Number()),
      }),
    }
  )

  // Create or Activate Competition Year (Multi-Year Rollover, Admin Only)
  .post(
    '/api/config/years',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถจัดการปีการแข่งขันได้',
        };
      }

      const yearNum = Number(body.year);
      if (!Number.isInteger(yearNum) || yearNum < 2500 || yearNum > 2700) {
        set.status = 400;
        return { success: false, message: 'กรุณาระบุปี พ.ศ. ให้ถูกต้อง (เช่น 2571)' };
      }

      const yearAd = body.yearAd || yearNum - 543;
      const requestedCloneYear =
        body.cloneFromYear && Number.isInteger(Number(body.cloneFromYear))
          ? await prisma.competitionYear.findUnique({
              where: { year: Number(body.cloneFromYear) },
              include: yearConfigInclude,
            })
          : null;
      const previousCurrent =
        requestedCloneYear ||
        (await prisma.competitionYear.findFirst({
          where: { isCurrent: true },
          include: yearConfigInclude,
        }));

      const clonedRubric = previousCurrent?.rubricConfig
        ? normalizeRubricConfig(previousCurrent.rubricConfig)
        : DEFAULT_RUBRIC_CONFIG;
      const clonedSharedCriteria = previousCurrent?.sharedCriteriaConfig
        ? normalizeSharedCriteriaConfig(previousCurrent.sharedCriteriaConfig)
        : DEFAULT_SHARED_CRITERIA_2570;

      const setAsCurrent = body.setAsCurrent !== undefined ? body.setAsCurrent : true;
      if (setAsCurrent) {
        await prisma.competitionYear.updateMany({
          where: { isCurrent: true },
          data: { isCurrent: false },
        });
      }

      const submissionEnd = body.submissionDeadline
        ? new Date(body.submissionDeadline)
        : new Date(`${yearAd}-02-28T16:59:59.000Z`);

      const createdYear = await prisma.competitionYear.upsert({
        where: { year: yearNum },
        update: {
          yearAd,
          titleTh:
            body.titleTh ||
            `โครงการประกวดสิ่งประดิษฐ์ และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี ${yearNum}`,
          titleEn: body.titleEn || `KMUTNB Innovation Awards ${yearAd}`,
          submissionEnd: !Number.isNaN(submissionEnd.getTime()) ? submissionEnd : undefined,
          isCurrent: setAsCurrent,
        },
        create: {
          year: yearNum,
          yearAd,
          titleTh:
            body.titleTh ||
            `โครงการประกวดสิ่งประดิษฐ์ และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี ${yearNum}`,
          titleEn: body.titleEn || `KMUTNB Innovation Awards ${yearAd}`,
          themeTh: 'นวัตกรรมขับเคลื่อนเศรษฐกิจและสังคมที่ยั่งยืน',
          submissionEnd: !Number.isNaN(submissionEnd.getTime()) ? submissionEnd : undefined,
          isCurrent: setAsCurrent,
          royalTrophyPublished: false,
          rubricConfig: clonedRubric as any,
          sharedCriteriaConfig: clonedSharedCriteria as any,
        },
      });

      const defaultPrizeSummary =
        'ชิงถ้วยพระราชทานฯ และถ้วยรางวัล มจพ. เงินรางวัลรวม 255,000 บาท พร้อมเกียรติบัตร';

      const existingYearCategoriesCount = await prisma.competitionYearCategory.count({
        where: { competitionYearId: createdYear.id },
      });

      if (existingYearCategoriesCount === 0) {
        // Clone active categories from previous current year (or fallback to CATEGORIES_2570_DEFAULTS)
        let sourceCategories: Array<{
          categoryId: string;
          customNameTh: string | null;
          customNameEn: string | null;
          customDescription: string | null;
          summaryTh: string | null;
          subTopics: unknown;
          exampleWorks: unknown;
          overlapHintTh: string | null;
          extraCriteria: unknown;
          criteriaTree: unknown;
          prizeSummary: string | null;
          orderIndex: number;
        }> = [];

        if (previousCurrent && previousCurrent.categories.length > 0) {
          sourceCategories = previousCurrent.categories.map((yc) => ({
            categoryId: yc.categoryId,
            customNameTh: yc.customNameTh,
            customNameEn: yc.customNameEn,
            customDescription: yc.customDescription,
            summaryTh: yc.summaryTh,
            subTopics: yc.subTopics,
            exampleWorks: yc.exampleWorks,
            overlapHintTh: yc.overlapHintTh,
            extraCriteria: yc.extraCriteria,
            criteriaTree: yc.criteriaTree,
            prizeSummary: yc.prizeSummary,
            orderIndex: yc.orderIndex,
          }));
        } else {
          for (const catSpec of CATEGORIES_2570_DEFAULTS) {
            const cat = await prisma.category.upsert({
              where: { code: catSpec.code },
              update: {},
              create: {
                code: catSpec.code,
                nameTh: catSpec.nameTh,
                nameEn: catSpec.nameEn,
                descriptionTh: catSpec.descriptionTh,
                descriptionEn: catSpec.descriptionEn,
                icon: catSpec.icon,
                color: catSpec.color,
                bgImage: catSpec.bgImage,
                orderIndex: catSpec.orderIndex,
                isActive: true,
              },
            });
            sourceCategories.push({
              categoryId: cat.id,
              customNameTh: null,
              customNameEn: catSpec.nameEn,
              customDescription: null,
              summaryTh: catSpec.summaryTh,
              subTopics: catSpec.subTopics,
              exampleWorks: catSpec.exampleWorks,
              overlapHintTh: catSpec.overlapHintTh,
              extraCriteria: catSpec.extraCriteria,
              criteriaTree: getDefaultCriteriaTree2570(catSpec.code) ?? null,
              prizeSummary: defaultPrizeSummary,
              orderIndex: catSpec.orderIndex,
            });
          }
        }

        for (const sc of sourceCategories) {
          const sanitizedSubTopics =
            sc.subTopics != null ? sanitizeSubTopics(sc.subTopics) : undefined;
          const sanitizedExamples =
            sc.exampleWorks != null ? sanitizeExampleWorks(sc.exampleWorks) : undefined;
          const sanitizedExtra =
            sc.extraCriteria != null ? sanitizeExtraCriteria(sc.extraCriteria) : undefined;
          const sanitizedTree = normalizeCriteriaTree(sc.criteriaTree);

          await prisma.competitionYearCategory.upsert({
            where: {
              competitionYearId_categoryId: {
                competitionYearId: createdYear.id,
                categoryId: sc.categoryId,
              },
            },
            update: {
              customNameTh: sc.customNameTh,
              customNameEn: sc.customNameEn,
              customDescription: sc.customDescription,
              summaryTh: sc.summaryTh,
              ...(sanitizedSubTopics !== undefined ? { subTopics: sanitizedSubTopics as any } : {}),
              ...(sanitizedExamples !== undefined ? { exampleWorks: sanitizedExamples as any } : {}),
              overlapHintTh: sc.overlapHintTh,
              ...(sanitizedExtra !== undefined ? { extraCriteria: sanitizedExtra as any } : {}),
              ...(sanitizedTree !== null ? { criteriaTree: sanitizedTree as any } : {}),
              prizeSummary: sc.prizeSummary,
              isActive: true,
              orderIndex: sc.orderIndex,
            },
            create: {
              competitionYearId: createdYear.id,
              categoryId: sc.categoryId,
              customNameTh: sc.customNameTh,
              customNameEn: sc.customNameEn,
              customDescription: sc.customDescription,
              summaryTh: sc.summaryTh,
              subTopics: sanitizedSubTopics as any,
              exampleWorks: sanitizedExamples as any,
              overlapHintTh: sc.overlapHintTh,
              extraCriteria: sanitizedExtra as any,
              ...(sanitizedTree !== null ? { criteriaTree: sanitizedTree as any } : {}),
              prizeSummary: sc.prizeSummary,
              isActive: true,
              orderIndex: sc.orderIndex,
            },
          });
        }
      }

      const existingYearLevelsCount = await prisma.competitionYearLevel.count({
        where: { competitionYearId: createdYear.id },
      });

      if (existingYearLevelsCount === 0) {
        // Clone active CompetitionYearLevels from previous current year (or fallback to LEVELS_2570_DEFAULTS)
        let sourceLevels: Array<{
          educationLevelId: string;
          customNameTh: string | null;
          customNameEn: string | null;
          customEligibleTh: string | null;
          trophyTitleTh: string;
          trophyShortTh: string;
          isRoyalTrophy: boolean;
          totalPrizeAmount: number;
          prizeBreakdown: unknown;
          requiresPrototype: boolean;
          prototypeRuleTh: string | null;
          orderIndex: number;
        }> = [];

        if (previousCurrent && previousCurrent.levels.length > 0) {
          sourceLevels = previousCurrent.levels.map((yl) => ({
            educationLevelId: yl.educationLevelId,
            customNameTh: yl.customNameTh,
            customNameEn: yl.customNameEn,
            customEligibleTh: yl.customEligibleTh,
            trophyTitleTh: yl.trophyTitleTh,
            trophyShortTh: yl.trophyShortTh,
            isRoyalTrophy: yl.isRoyalTrophy,
            totalPrizeAmount: yl.totalPrizeAmount,
            prizeBreakdown: yl.prizeBreakdown,
            requiresPrototype: yl.requiresPrototype,
            prototypeRuleTh: yl.prototypeRuleTh,
            orderIndex: yl.orderIndex,
          }));
        } else {
          for (const lvlSpec of LEVELS_2570_DEFAULTS) {
            const eduLevel = await prisma.educationLevel.upsert({
              where: { code: lvlSpec.code },
              update: {},
              create: {
                code: lvlSpec.code,
                nameTh: lvlSpec.nameTh,
                nameEn: lvlSpec.nameEn,
                eligibleTh: lvlSpec.eligibleTh,
                eligibleEn: lvlSpec.eligibleEn,
                orderIndex: lvlSpec.orderIndex,
                isActive: true,
              },
            });
            sourceLevels.push({
              educationLevelId: eduLevel.id,
              customNameTh: lvlSpec.nameTh,
              customNameEn: lvlSpec.nameEn,
              customEligibleTh: lvlSpec.eligibleTh,
              trophyTitleTh: lvlSpec.trophyTitleTh,
              trophyShortTh: lvlSpec.trophyShortTh,
              isRoyalTrophy: lvlSpec.isRoyalTrophy,
              totalPrizeAmount: lvlSpec.totalPrizeAmount,
              prizeBreakdown: lvlSpec.prizeBreakdown,
              requiresPrototype: lvlSpec.requiresPrototype,
              prototypeRuleTh: lvlSpec.prototypeRuleTh,
              orderIndex: lvlSpec.orderIndex,
            });
          }
        }

        for (const sl of sourceLevels) {
          const sanitizedBreakdown =
            sl.prizeBreakdown != null ? sanitizePrizeBreakdown(sl.prizeBreakdown) : undefined;
          await prisma.competitionYearLevel.upsert({
            where: {
              competitionYearId_educationLevelId: {
                competitionYearId: createdYear.id,
                educationLevelId: sl.educationLevelId,
              },
            },
            update: {
              customNameTh: sl.customNameTh,
              customNameEn: sl.customNameEn,
              customEligibleTh: sl.customEligibleTh,
              trophyTitleTh: sl.trophyTitleTh,
              trophyShortTh: sl.trophyShortTh,
              isRoyalTrophy: sl.isRoyalTrophy,
              totalPrizeAmount: sl.totalPrizeAmount,
              prizeBreakdown: sanitizedBreakdown as any,
              requiresPrototype: sl.requiresPrototype,
              prototypeRuleTh: sl.prototypeRuleTh || PROTOTYPE_RULE_TH,
              isActive: true,
              orderIndex: sl.orderIndex,
            },
            create: {
              competitionYearId: createdYear.id,
              educationLevelId: sl.educationLevelId,
              customNameTh: sl.customNameTh,
              customNameEn: sl.customNameEn,
              customEligibleTh: sl.customEligibleTh,
              trophyTitleTh: sl.trophyTitleTh,
              trophyShortTh: sl.trophyShortTh,
              isRoyalTrophy: sl.isRoyalTrophy,
              totalPrizeAmount: sl.totalPrizeAmount,
              prizeBreakdown: sanitizedBreakdown as any,
              requiresPrototype: sl.requiresPrototype,
              prototypeRuleTh: sl.prototypeRuleTh || PROTOTYPE_RULE_TH,
              isActive: true,
              orderIndex: sl.orderIndex,
            },
          });
        }
      }

      return {
        success: true,
        message: `บันทึกปีการแข่งขัน ${yearNum} เรียบร้อยแล้ว`,
        data: createdYear,
      };
    },
    {
      body: t.Object({
        year: t.Number(),
        yearAd: t.Optional(t.Number()),
        titleTh: t.Optional(t.String()),
        titleEn: t.Optional(t.String()),
        submissionDeadline: t.Optional(t.String()),
        cloneFromYear: t.Optional(t.Number()),
        setAsCurrent: t.Optional(t.Boolean()),
      }),
    }
  );
