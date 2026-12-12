import { Elysia, t } from 'elysia';
import { prisma } from '../../lib/prisma';
import {
  maskPrizeBreakdown,
  maskRoyalTrophyText,
  resolvePublicTrophyFields,
} from '../config/competition-defaults';

export const mastersController = new Elysia({ prefix: '/api/masters' })
  // Get all competition years
  .get('/years', async () => {
    const years = await prisma.competitionYear.findMany({
      orderBy: { year: 'desc' },
      include: {
        categories: {
          include: { category: true },
          orderBy: { orderIndex: 'asc' },
        },
        levels: {
          include: { educationLevel: true },
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    const maskedYears = years.map((y) => {
      const isPub = Boolean(y.royalTrophyPublished);
      return {
        ...y,
        grandPrize: maskRoyalTrophyText(y.grandPrize, isPub),
        categories: y.categories.map((yc) => ({
          ...yc,
          prizeSummary:
            yc.prizeSummary != null ? maskRoyalTrophyText(yc.prizeSummary, isPub) : yc.prizeSummary,
        })),
        levels: y.levels.map((yl) => {
          const { trophyTitleTh, trophyShortTh } = resolvePublicTrophyFields({
            isRoyalTrophy: yl.isRoyalTrophy,
            royalTrophyPublished: isPub,
            trophyTitleTh: yl.trophyTitleTh,
            trophyShortTh: yl.trophyShortTh,
          });
          return {
            ...yl,
            trophyTitleTh,
            trophyShortTh,
            prizeBreakdown: maskPrizeBreakdown(yl.prizeBreakdown, isPub),
          };
        }),
      };
    });

    return {
      success: true,
      data: maskedYears,
    };
  })

  // Get categories configured for a specific competition year (e.g. 2570)
  .get(
    '/years/:year/categories',
    async ({ params, set }) => {
      const yearInt = parseInt(params.year, 10);
      if (isNaN(yearInt)) {
        set.status = 400;
        return { success: false, message: 'ปีการแข่งขันไม่ถูกต้อง' };
      }

      const compYear = await prisma.competitionYear.findUnique({
        where: { year: yearInt },
      });

      if (!compYear) {
        set.status = 404;
        return { success: false, message: `ไม่พบข้อมูลปีการแข่งขัน ${yearInt}` };
      }

      const yearCategories = await prisma.competitionYearCategory.findMany({
        where: {
          competitionYearId: compYear.id,
          isActive: true,
        },
        include: {
          category: true,
        },
        orderBy: { orderIndex: 'asc' },
      });

      const isPub = Boolean(compYear.royalTrophyPublished);
      return {
        success: true,
        data: yearCategories.map((yc) => ({
          ...yc,
          prizeSummary:
            yc.prizeSummary != null ? maskRoyalTrophyText(yc.prizeSummary, isPub) : yc.prizeSummary,
        })),
      };
    },
    {
      params: t.Object({
        year: t.String(),
      }),
    }
  )

  // Get competition levels configured for a specific competition year (e.g. 2570, 2569)
  .get(
    '/years/:year/levels',
    async ({ params, set }) => {
      const yearInt = parseInt(params.year, 10);
      if (Number.isNaN(yearInt)) {
        set.status = 400;
        return { success: false, message: 'ปีการแข่งขันไม่ถูกต้อง' };
      }

      const compYear = await prisma.competitionYear.findUnique({
        where: { year: yearInt },
      });

      if (!compYear) {
        set.status = 404;
        return { success: false, message: `ไม่พบข้อมูลปีการแข่งขัน ${yearInt}` };
      }

      const yearLevels = await prisma.competitionYearLevel.findMany({
        where: {
          competitionYearId: compYear.id,
          isActive: true,
        },
        include: {
          educationLevel: true,
        },
        orderBy: { orderIndex: 'asc' },
      });

      const isPub = Boolean(compYear.royalTrophyPublished);
      return {
        success: true,
        data: yearLevels.map((yl) => {
          const { trophyTitleTh, trophyShortTh } = resolvePublicTrophyFields({
            isRoyalTrophy: yl.isRoyalTrophy,
            royalTrophyPublished: isPub,
            trophyTitleTh: yl.trophyTitleTh,
            trophyShortTh: yl.trophyShortTh,
          });
          return {
            ...yl,
            trophyTitleTh,
            trophyShortTh,
            prizeBreakdown: maskPrizeBreakdown(yl.prizeBreakdown, isPub),
          };
        }),
      };
    },
    {
      params: t.Object({
        year: t.String(),
      }),
    }
  )

  // Get all canonical categories
  .get('/categories', async () => {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { orderIndex: 'asc' },
    });

    return {
      success: true,
      data: categories,
    };
  })

  // Get all education levels
  .get('/education-levels', async () => {
    const levels = await prisma.educationLevel.findMany({
      where: { isActive: true },
      orderBy: { orderIndex: 'asc' },
    });

    return {
      success: true,
      data: levels,
    };
  });
