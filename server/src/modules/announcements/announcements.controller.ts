import { Elysia, t } from 'elysia';
import { prisma } from '../../lib/prisma';
import { AnnouncementType, Role } from '@prisma/client';
import { maskRoyalTrophyText } from '../config/competition-defaults';
import { authPlugin } from '../../middlewares/auth.middleware';
import { validateArtifactUrl } from '../../lib/url-validator';

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

function resolveDefaultBadgeClass(type: AnnouncementType): string {
  if (type === AnnouncementType.FINALISTS) return 'announcement-badge-finalist';
  if (type === AnnouncementType.WINNERS) return 'announcement-badge-winner';
  return 'announcement-badge-general';
}

function resolveDefaultBadgeText(type: AnnouncementType, year: number): string {
  if (type === AnnouncementType.FINALISTS) return `ประกาศรายชื่อผู้เข้ารอบ • ${year}`;
  if (type === AnnouncementType.WINNERS) return `ประกาศผลผู้ชนะเลิศ • ${year}`;
  return `ข่าวประชาสัมพันธ์ • ${year}`;
}

function formatThaiDateStr(date: Date = new Date()): string {
  const monthName = THAI_MONTHS[date.getMonth()] || THAI_MONTHS[0];
  return `${date.getDate()} ${monthName} ${date.getFullYear() + 543}`;
}

function formatAdminAnnouncementRow(a: any) {
  return {
    id: a.id,
    type: a.type,
    category: a.type.toLowerCase(),
    badgeText: a.badgeText,
    badgeClass: a.badgeClass || resolveDefaultBadgeClass(a.type),
    dateStr: a.dateStr,
    date: a.dateStr,
    title: a.title,
    abstract: a.abstract,
    content: a.content,
    pdfUrl: a.pdfUrl || '#',
    coverImage: a.coverImage || '',
    isPublished: Boolean(a.isPublished),
    publishedAt: a.publishedAt,
    year: a.competitionYear.year,
    rosterCount: a._count?.roster ?? a.roster?.length ?? 0,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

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

  // Admin List All Announcements (including unpublished) — MUST be registered BEFORE /api/announcements/:id
  .get(
    '/api/announcements/admin',
    async ({ query, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้น' };
      }

      const whereClause: any = {};
      if (query.year && query.year !== 'all') {
        const yearInt = parseInt(query.year, 10);
        if (!isNaN(yearInt)) {
          whereClause.competitionYear = { year: yearInt };
        }
      }

      const list = await prisma.announcement.findMany({
        where: whereClause,
        include: {
          competitionYear: true,
          _count: { select: { roster: true } },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      });

      return {
        success: true,
        data: list.map(formatAdminAnnouncementRow),
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
      }),
    }
  )

  // Admin Create Announcement
  .post(
    '/api/announcements',
    async ({ body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถสร้างประกาศได้' };
      }

      let normalizedPdfUrl = '#';
      if (body.pdfUrl !== undefined && body.pdfUrl.trim() !== '' && body.pdfUrl.trim() !== '#') {
        const pdfCheck = validateArtifactUrl(body.pdfUrl);
        if (!pdfCheck.valid) {
          set.status = 400;
          return { success: false, message: pdfCheck.error };
        }
        normalizedPdfUrl = pdfCheck.normalized;
      }

      let normalizedCoverImage = '';
      if (body.coverImage !== undefined && body.coverImage.trim() !== '') {
        const imgCheck = validateArtifactUrl(body.coverImage);
        if (!imgCheck.valid) {
          set.status = 400;
          return { success: false, message: imgCheck.error };
        }
        normalizedCoverImage = imgCheck.normalized;
      }

      let compYear = null;
      if (body.year !== undefined && body.year !== null) {
        compYear = await prisma.competitionYear.findUnique({
          where: { year: body.year },
        });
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

      const type = body.type ?? AnnouncementType.GENERAL;
      const badgeClass = resolveDefaultBadgeClass(type);
      const badgeText = body.badgeText?.trim() || resolveDefaultBadgeText(type, compYear.year);
      const dateStr = body.dateStr?.trim() || formatThaiDateStr();
      const isPublished = body.isPublished ?? true;

      const created = await prisma.announcement.create({
        data: {
          competitionYearId: compYear.id,
          type,
          badgeText,
          badgeClass,
          dateStr,
          title: body.title.trim(),
          abstract: body.abstract.trim(),
          content: body.content !== undefined ? body.content.trim() : null,
          pdfUrl: normalizedPdfUrl,
          coverImage: normalizedCoverImage,
          isPublished,
          publishedAt: new Date(),
        },
        include: {
          competitionYear: true,
          _count: { select: { roster: true } },
        },
      });

      return {
        success: true,
        message: 'สร้างประกาศข่าวสารเรียบร้อยแล้ว',
        data: formatAdminAnnouncementRow(created),
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        type: t.Optional(t.Enum(AnnouncementType)),
        badgeText: t.Optional(t.String({ maxLength: 200 })),
        dateStr: t.Optional(t.String({ maxLength: 100 })),
        title: t.String({ minLength: 1, maxLength: 500 }),
        abstract: t.String({ minLength: 1, maxLength: 5000 }),
        content: t.Optional(t.String({ maxLength: 20000 })),
        pdfUrl: t.Optional(t.String({ maxLength: 1000 })),
        coverImage: t.Optional(t.String({ maxLength: 1000 })),
        isPublished: t.Optional(t.Boolean()),
      }),
    }
  )

  // Admin Update Announcement
  .patch(
    '/api/announcements/:id',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถแก้ไขประกาศได้' };
      }

      const existing = await prisma.announcement.findUnique({
        where: { id: params.id },
      });
      if (!existing) {
        set.status = 404;
        return { success: false, message: 'ไม่พบประกาศข่าวสารที่ระบุ' };
      }

      const data: any = {};

      if (body.type !== undefined) {
        data.type = body.type;
        data.badgeClass = resolveDefaultBadgeClass(body.type);
      }
      if (body.badgeText !== undefined) {
        data.badgeText = body.badgeText.trim();
      }
      if (body.dateStr !== undefined) {
        data.dateStr = body.dateStr.trim();
      }
      if (body.title !== undefined) {
        const trimmed = body.title.trim();
        if (!trimmed) {
          set.status = 400;
          return { success: false, message: 'กรุณาระบุหัวข้อประกาศ' };
        }
        data.title = trimmed;
      }
      if (body.abstract !== undefined) {
        const trimmed = body.abstract.trim();
        if (!trimmed) {
          set.status = 400;
          return { success: false, message: 'กรุณาระบุข้อความสรุปประกาศ' };
        }
        data.abstract = trimmed;
      }
      if (body.content !== undefined) {
        data.content = body.content.trim();
      }
      if (body.pdfUrl !== undefined) {
        const rawPdf = body.pdfUrl.trim();
        if (!rawPdf || rawPdf === '#') {
          data.pdfUrl = '#';
        } else {
          const pdfCheck = validateArtifactUrl(rawPdf);
          if (!pdfCheck.valid) {
            set.status = 400;
            return { success: false, message: pdfCheck.error };
          }
          data.pdfUrl = pdfCheck.normalized;
        }
      }
      if (body.coverImage !== undefined) {
        const rawImg = body.coverImage.trim();
        if (!rawImg) {
          data.coverImage = '';
        } else {
          const imgCheck = validateArtifactUrl(rawImg);
          if (!imgCheck.valid) {
            set.status = 400;
            return { success: false, message: imgCheck.error };
          }
          data.coverImage = imgCheck.normalized;
        }
      }
      if (body.isPublished !== undefined) {
        data.isPublished = body.isPublished;
      }

      const updated = await prisma.announcement.update({
        where: { id: existing.id },
        data,
        include: {
          competitionYear: true,
          _count: { select: { roster: true } },
        },
      });

      return {
        success: true,
        message: 'อัปเดตประกาศข่าวสารเรียบร้อยแล้ว',
        data: formatAdminAnnouncementRow(updated),
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        type: t.Optional(t.Enum(AnnouncementType)),
        badgeText: t.Optional(t.String({ maxLength: 200 })),
        dateStr: t.Optional(t.String({ maxLength: 100 })),
        title: t.Optional(t.String({ maxLength: 500 })),
        abstract: t.Optional(t.String({ maxLength: 5000 })),
        content: t.Optional(t.String({ maxLength: 20000 })),
        pdfUrl: t.Optional(t.String({ maxLength: 1000 })),
        coverImage: t.Optional(t.String({ maxLength: 1000 })),
        isPublished: t.Optional(t.Boolean()),
      }),
    }
  )

  // Admin Delete Announcement
  .delete(
    '/api/announcements/:id',
    async ({ params, currentUser, set }) => {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
      }

      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถลบประกาศได้' };
      }

      const existing = await prisma.announcement.findUnique({
        where: { id: params.id },
        select: { id: true },
      });
      if (!existing) {
        set.status = 404;
        return { success: false, message: 'ไม่พบประกาศข่าวสารที่ระบุ' };
      }

      await prisma.announcement.delete({
        where: { id: existing.id },
      });

      return {
        success: true,
        message: 'ลบประกาศข่าวสารเรียบร้อยแล้ว',
        deletedId: existing.id,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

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
