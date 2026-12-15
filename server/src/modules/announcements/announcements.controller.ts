import { Elysia, t } from 'elysia';
import { prisma } from '../../lib/prisma';
import { AnnouncementType, Role } from '@prisma/client';
import { maskRoyalTrophyText } from '../config/competition-defaults';
import { authPlugin } from '../../middlewares/auth.middleware';

export const announcementsController = new Elysia()
  .use(authPlugin)
  // List Announcements
  .get(
    '/api/announcements',
    async ({ query }) => {
      const { category, type, year, search } = query;

      const whereClause: any = {
        isPublished: true,
      };

      const targetType = type || category;
      if (targetType && targetType !== 'all') {
        const typeUpper = targetType.toUpperCase();
        if (typeUpper === 'GENERAL' || typeUpper === 'FINALISTS' || typeUpper === 'WINNERS') {
          whereClause.type = typeUpper as AnnouncementType;
        }
      }

      if (year && year !== 'all') {
        const yearInt = parseInt(year, 10);
        if (!isNaN(yearInt)) {
          whereClause.competitionYear = { year: yearInt };
        }
      }

      if (search && search.trim()) {
        const q = search.trim();
        whereClause.OR = [
          { title: { contains: q, mode: 'insensitive' } },
          { abstract: { contains: q, mode: 'insensitive' } },
        ];
      }

      const list = await prisma.announcement.findMany({
        where: whereClause,
        include: {
          competitionYear: true,
          roster: {
            orderBy: { orderIndex: 'asc' },
          },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      });

      const formatted = list.map((a) => {
        const isPub = Boolean(a.competitionYear?.royalTrophyPublished);
        return {
          id: a.id,
          category: a.type.toLowerCase(),
          badgeText: a.badgeText,
          badgeClass: a.badgeClass || 'announcement-badge-general',
          date: a.dateStr,
          title: maskRoyalTrophyText(a.title, isPub),
          abstract: maskRoyalTrophyText(a.abstract, isPub),
          content: a.content != null ? maskRoyalTrophyText(a.content, isPub) : a.content,
          pdfUrl: a.pdfUrl || '#',
          coverImage: a.coverImage,
          year: a.competitionYear.year,
          roster: a.roster.map((r) => ({
            code: r.code,
            title: r.title,
            team: r.team,
            institution: r.institution,
            level: r.level,
            categoryName: r.categoryName,
            awardTierText:
              r.awardTierText != null ? maskRoyalTrophyText(r.awardTierText, isPub) : r.awardTierText,
          })),
        };
      });

      return {
        success: true,
        data: formatted,
      };
    },
    {
      query: t.Object({
        category: t.Optional(t.String()),
        type: t.Optional(t.String()),
        year: t.Optional(t.String()),
        search: t.Optional(t.String()),
      }),
    }
  )

  // Alias for /api/news to maintain 100% backward compatibility
  .get('/api/news', async () => {
    const list = await prisma.announcement.findMany({
      where: { isPublished: true },
      include: {
        competitionYear: true,
        roster: { orderBy: { orderIndex: 'asc' } },
      },
      orderBy: { publishedAt: 'desc' },
    });

    const formatted = list.map((a) => {
      const isPub = Boolean(a.competitionYear?.royalTrophyPublished);
      return {
        id: a.id,
        title: maskRoyalTrophyText(a.title, isPub),
        date: a.dateStr,
        category: a.badgeText,
        summary: maskRoyalTrophyText(a.abstract, isPub),
        pdfUrl: a.pdfUrl,
        roster: a.roster.map((r) => ({
          ...r,
          awardTierText:
            r.awardTierText != null ? maskRoyalTrophyText(r.awardTierText, isPub) : r.awardTierText,
        })),
      };
    });

    return {
      success: true,
      data: formatted,
    };
  })

  // Get Single Announcement by ID
  .get(
    '/api/announcements/:id',
    async ({ params, currentUser, set }) => {
      const found = await prisma.announcement.findUnique({
        where: { id: params.id },
        include: {
          competitionYear: true,
          roster: { orderBy: { orderIndex: 'asc' } },
        },
      });

      if (!found || (!found.isPublished && currentUser?.role !== Role.ADMIN)) {
        set.status = 404;
        return { success: false, message: 'ไม่พบประกาศข่าวสารที่ระบุ' };
      }

      const isPub = Boolean(found.competitionYear?.royalTrophyPublished);
      return {
        success: true,
        data: {
          id: found.id,
          category: found.type.toLowerCase(),
          badgeText: found.badgeText,
          badgeClass: found.badgeClass,
          date: found.dateStr,
          title: maskRoyalTrophyText(found.title, isPub),
          abstract: maskRoyalTrophyText(found.abstract, isPub),
          content: found.content != null ? maskRoyalTrophyText(found.content, isPub) : found.content,
          pdfUrl: found.pdfUrl,
          coverImage: found.coverImage,
          year: found.competitionYear.year,
          roster: found.roster.map((r) => ({
            ...r,
            awardTierText:
              r.awardTierText != null ? maskRoyalTrophyText(r.awardTierText, isPub) : r.awardTierText,
          })),
        },
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  );
