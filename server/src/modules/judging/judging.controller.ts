import { Elysia, t } from 'elysia';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { authPlugin } from '../../middlewares/auth.middleware';
import {
  Role,
  SubmissionStatus,
  RoundStatus,
  EvaluationRound,
  AnnouncementType,
  CompetitionStatus,
} from '@prisma/client';
import { hashPassword } from '../../lib/auth-utils';
import { getAppPublicUrl, sendJudgeInvitationEmail } from '../../lib/mailer';
import { formatDossierResponse } from '../submissions/dossier-utils';
import {
  normalizeRubricConfig,
  computeWeightedRubricTotal,
} from './rubric-utils';
import {
  calculateAggregateMetrics,
  calculateCompetitionRankings,
  computeCriteriaTreeScore,
  normalizeCriteriaTree,
  type CategoryCriteriaTree,
  type EvalRoundKey,
} from './criteria-tree-utils';
import { maskRoyalTrophyText } from '../config/competition-defaults';
import { getDefaultCriteriaTree2570, getRoundRuleTh } from '../config/criteria-2570-defaults';

const TEMP_PASSWORD_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';

function generateTemporaryPassword(length: number = 16): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += TEMP_PASSWORD_ALPHABET[randomInt(0, TEMP_PASSWORD_ALPHABET.length)];
  }
  return out;
}

const ROUND_1_ELIGIBLE_STATUSES: SubmissionStatus[] = [
  SubmissionStatus.UNDER_REVIEW,
  SubmissionStatus.PASSED_FIRST_ROUND,
  SubmissionStatus.FINALIST,
  SubmissionStatus.AWARDED,
];

function resolveCategoryCriteriaTree(
  rawTree: unknown,
  categoryCode: string,
  yearNum: number
): CategoryCriteriaTree | null {
  const custom = normalizeCriteriaTree(rawTree);
  if (custom) return custom;
  if (yearNum >= 2570) {
    return getDefaultCriteriaTree2570(categoryCode) ?? null;
  }
  return null;
}

async function resolveCompetitionYear(yearParam?: string | number) {
  const hasExplicitYear =
    yearParam !== undefined && yearParam !== null && String(yearParam).trim() !== '';
  if (hasExplicitYear) {
    const yearNum = Number(yearParam);
    if (!Number.isInteger(yearNum) || yearNum <= 2000) {
      return null;
    }
    return prisma.competitionYear.findUnique({ where: { year: yearNum } });
  }
  return prisma.competitionYear.findFirst({ where: { isCurrent: true } });
}

export const judgingController = new Elysia({ prefix: '/api/judging' })
  .use(authPlugin)

  // List Judges and their assigned categories for a competition year (ADMIN only)
  .get(
    '/judges',
    async ({ query, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const compYear = await resolveCompetitionYear(query.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const [judges, eligibleR1Grouped, eligibleR2Grouped, eligibleR3Grouped] = await Promise.all([
        prisma.user.findMany({
          where: { role: Role.JUDGE },
          include: {
            judgeAssignments: {
              where: { competitionYearId: compYear.id },
              include: { category: true },
            },
            evaluations: {
              where: {
                submission: { competitionYearId: compYear.id },
              },
              select: {
                id: true,
                round: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.submission.groupBy({
          by: ['categoryId'],
          where: {
            competitionYearId: compYear.id,
            status: { in: ROUND_1_ELIGIBLE_STATUSES },
          },
          _count: { _all: true },
        }),
        prisma.submission.groupBy({
          by: ['categoryId'],
          where: {
            competitionYearId: compYear.id,
            status: { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] },
            OR: [
              { round1Status: RoundStatus.PASSED },
              { status: { in: [SubmissionStatus.PASSED_FIRST_ROUND, SubmissionStatus.FINALIST, SubmissionStatus.AWARDED] } },
            ],
          },
          _count: { _all: true },
        }),
        prisma.submission.groupBy({
          by: ['categoryId'],
          where: {
            competitionYearId: compYear.id,
            status: { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] },
            OR: [
              { round2Status: RoundStatus.PASSED },
              { status: { in: [SubmissionStatus.FINALIST, SubmissionStatus.AWARDED] } },
            ],
          },
          _count: { _all: true },
        }),
      ]);

      const eligibleByRound = {
        ROUND_1: new Map(eligibleR1Grouped.map((row) => [row.categoryId, row._count._all])),
        ROUND_2: new Map(eligibleR2Grouped.map((row) => [row.categoryId, row._count._all])),
        ROUND_3: new Map(eligibleR3Grouped.map((row) => [row.categoryId, row._count._all])),
      };

      return {
        success: true,
        year: compYear.year,
        data: judges.map((j) => {
          const evaluationsByRound = {
            ROUND_1: 0,
            ROUND_2: 0,
            ROUND_3: 0,
          };
          for (const ev of j.evaluations) {
            if (ev.round === EvaluationRound.ROUND_1) evaluationsByRound.ROUND_1 += 1;
            else if (ev.round === EvaluationRound.ROUND_2) evaluationsByRound.ROUND_2 += 1;
            else if (ev.round === EvaluationRound.ROUND_3) evaluationsByRound.ROUND_3 += 1;
          }
          const assignedCategoriesByRound = {
            ROUND_1: j.judgeAssignments.filter((a) => a.round === EvaluationRound.ROUND_1).map((a) => a.category.code),
            ROUND_2: j.judgeAssignments.filter((a) => a.round === EvaluationRound.ROUND_2).map((a) => a.category.code),
            ROUND_3: j.judgeAssignments.filter((a) => a.round === EvaluationRound.ROUND_3).map((a) => a.category.code),
          };
          const eligibleSubmissionsCountByRound = { ROUND_1: 0, ROUND_2: 0, ROUND_3: 0 };
          for (const assignment of j.judgeAssignments) {
            const key = assignment.round as keyof typeof eligibleByRound;
            eligibleSubmissionsCountByRound[key] += eligibleByRound[key].get(assignment.categoryId) ?? 0;
          }

          return {
            id: j.id,
            email: j.email,
            fullName: j.fullName,
            phone: j.phone || '',
            institution: j.institution || '',
            assignedCategories: assignedCategoriesByRound.ROUND_1,
            assignedCategoriesByRound,
            evaluationsCount: j.evaluations.length,
            evaluationsByRound,
            eligibleSubmissionsCount: eligibleSubmissionsCountByRound.ROUND_1,
            eligibleSubmissionsCountByRound,
          };
        }),
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
      }),
    }
  )

  // Create or Update Judge Account + Category Assignments for a Competition Year (ADMIN only)
  .post(
    '/judges',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const compYear = await resolveCompetitionYear(body.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const emailLower = body.email.trim().toLowerCase();
      let eduLevel = await prisma.educationLevel.findUnique({
        where: { code: 'general_public' },
      });
      if (!eduLevel) {
        eduLevel =
          (await prisma.educationLevel.findFirst({
            where: { isActive: true },
            orderBy: { orderIndex: 'asc' },
          })) ?? (await prisma.educationLevel.findFirst());
      }
      if (!eduLevel) {
        set.status = 400;
        return { success: false, message: 'ไม่พบข้อมูลระดับการศึกษาเริ่มต้นในระบบ' };
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: emailLower },
      });

      if (existingUser && existingUser.role === Role.ADMIN) {
        set.status = 409;
        return {
          success: false,
          message: 'ไม่สามารถเปลี่ยนสิทธิ์บัญชีผู้ดูแลระบบ (ADMIN) เป็นกรรมการได้',
        };
      }

      const trimmedPassword = body.password?.trim() ?? '';
      if (trimmedPassword.length > 0 && trimmedPassword.length < 8) {
        set.status = 400;
        return {
          success: false,
          message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
        };
      }

      const categoryCodes = Array.isArray(body.categories) ? body.categories : [];
      const requestedRound = (body.round || EvaluationRound.ROUND_1).toUpperCase();
      if (!['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(requestedRound)) {
        set.status = 400;
        return { success: false, message: 'รอบการมอบหมายไม่ถูกต้อง' };
      }
      const round = requestedRound as EvaluationRound;
      const categories = await prisma.category.findMany({
        where: {
          OR: [{ code: { in: categoryCodes } }, { id: { in: categoryCodes } }],
        },
      });

      let temporaryPassword: string | undefined;
      let preHashedPassword: string | undefined;
      if (existingUser) {
        if (trimmedPassword.length >= 8) {
          preHashedPassword = await hashPassword(trimmedPassword);
        }
      } else {
        const rawPassword = trimmedPassword.length >= 8 ? trimmedPassword : generateTemporaryPassword(16);
        if (trimmedPassword.length < 8) {
          temporaryPassword = rawPassword;
        }
        preHashedPassword = await hashPassword(rawPassword);
      }

      const judgeUser = await prisma.$transaction(async (tx) => {
        let userRecord;
        if (existingUser) {
          const updateData: any = {
            fullName: body.fullName.trim() || existingUser.fullName,
            phone: body.phone !== undefined ? body.phone : existingUser.phone,
            institution:
              body.institution !== undefined ? body.institution : existingUser.institution,
            role: Role.JUDGE,
          };
          if (preHashedPassword) {
            updateData.passwordHash = preHashedPassword;
          }
          userRecord = await tx.user.update({
            where: { id: existingUser.id },
            data: updateData,
          });
        } else {
          userRecord = await tx.user.create({
            data: {
              email: emailLower,
              passwordHash: preHashedPassword!,
              fullName: body.fullName.trim(),
              phone: body.phone || '',
              institution:
                body.institution || 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
              educationLevelId: eduLevel!.id,
              role: Role.JUDGE,
            },
          });
        }

        await tx.judgeCategoryAssignment.deleteMany({
          where: {
            competitionYearId: compYear.id,
            judgeId: userRecord.id,
            round,
          },
        });

        if (categories.length > 0) {
          await tx.judgeCategoryAssignment.createMany({
            data: categories.map((cat) => ({
              competitionYearId: compYear.id,
              judgeId: userRecord.id,
              categoryId: cat.id,
              round,
            })),
          });
        }

        return userRecord;
      });

      return {
        success: true,
        message: 'บันทึกข้อมูลกรรมการและกลุ่มนวัตกรรมที่รับผิดชอบเรียบร้อยแล้ว',
        data: {
          id: judgeUser.id,
          email: judgeUser.email,
          fullName: judgeUser.fullName,
          phone: judgeUser.phone || '',
          institution: judgeUser.institution || '',
          assignedCategories: categories.map((c) => c.code),
          ...(temporaryPassword ? { temporaryPassword } : {}),
        },
      };
    },
    {
      body: t.Object({
        email: t.String({ minLength: 3, maxLength: 200 }),
        password: t.Optional(t.String({ maxLength: 200 })),
        fullName: t.String({ minLength: 2, maxLength: 200 }),
        phone: t.Optional(t.String({ maxLength: 50 })),
        institution: t.Optional(t.String({ maxLength: 300 })),
        categories: t.Array(t.String({ maxLength: 100 }), { maxItems: 50 }),
        round: t.Optional(t.String({ maxLength: 50 })),
        year: t.Optional(t.Number()),
      }),
    }
  )

  // Update Judge's Category Assignments for a Competition Year (ADMIN only)
  .put(
    '/judges/:judgeId/categories',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const targetJudge = await prisma.user.findUnique({
        where: { id: params.judgeId },
        select: { id: true, role: true },
      });
      if (!targetJudge) {
        set.status = 404;
        return { success: false, message: 'ไม่พบบัญชีกรรมการที่ระบุ' };
      }
      if (targetJudge.role !== Role.JUDGE) {
        set.status = 400;
        return { success: false, message: 'ผู้ใช้ที่ระบุไม่ได้อยู่ในบทบาทกรรมการ (JUDGE)' };
      }

      const compYear = await resolveCompetitionYear(body.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const roundUpper = (body.round || EvaluationRound.ROUND_1).toUpperCase();
      if (!['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(roundUpper)) {
        set.status = 400;
        return { success: false, message: 'รอบการมอบหมายไม่ถูกต้อง' };
      }
      const round = roundUpper as EvaluationRound;
      const categories = await prisma.category.findMany({
        where: {
          OR: [{ code: { in: body.categories } }, { id: { in: body.categories } }],
        },
      });

      await prisma.$transaction(async (tx) => {
        await tx.judgeCategoryAssignment.deleteMany({
          where: {
            competitionYearId: compYear.id,
            judgeId: params.judgeId,
            round,
          },
        });

        if (categories.length > 0) {
          await tx.judgeCategoryAssignment.createMany({
            data: categories.map((cat) => ({
              competitionYearId: compYear.id,
              judgeId: params.judgeId,
              categoryId: cat.id,
              round,
            })),
          });
        }
      });

      return {
        success: true,
        message: 'อัปเดตกลุ่มนวัตกรรมของกรรมการเรียบร้อยแล้ว',
        assignedCategories: categories.map((c) => c.code),
      };
    },
    {
      body: t.Object({
        categories: t.Array(t.String({ maxLength: 100 }), { maxItems: 50 }),
        round: t.Optional(t.String({ maxLength: 50 })),
        year: t.Optional(t.Number()),
      }),
    }
  )

  // Update Judge Account Details (ADMIN only)
  .patch(
    '/judges/:judgeId',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const targetJudge = await prisma.user.findUnique({
        where: { id: params.judgeId },
        select: {
          id: true,
          role: true,
          email: true,
          fullName: true,
          phone: true,
          institution: true,
        },
      });
      if (!targetJudge) {
        set.status = 404;
        return { success: false, message: 'ไม่พบบัญชีกรรมการที่ระบุ' };
      }
      if (targetJudge.role !== Role.JUDGE) {
        set.status = 400;
        return { success: false, message: 'ผู้ใช้ที่ระบุไม่ได้อยู่ในบทบาทกรรมการ (JUDGE)' };
      }

      const updateData: {
        fullName?: string;
        phone?: string;
        institution?: string;
        passwordHash?: string;
      } = {};

      if (body.fullName !== undefined) {
        const trimmedName = body.fullName.trim();
        if (trimmedName.length < 2) {
          set.status = 400;
          return { success: false, message: 'กรุณาระบุชื่อ-นามสกุลอย่างน้อย 2 ตัวอักษร' };
        }
        updateData.fullName = trimmedName;
      }
      if (body.phone !== undefined) {
        updateData.phone = body.phone;
      }
      if (body.institution !== undefined) {
        updateData.institution = body.institution;
      }
      if (body.password !== undefined) {
        const trimmedPassword = body.password.trim();
        if (trimmedPassword.length > 0 && trimmedPassword.length < 8) {
          set.status = 400;
          return {
            success: false,
            message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
          };
        }
        if (trimmedPassword.length >= 8) {
          updateData.passwordHash = await hashPassword(trimmedPassword);
        }
      }

      const updated =
        Object.keys(updateData).length > 0
          ? await prisma.user.update({
              where: { id: params.judgeId },
              data: updateData,
              select: {
                id: true,
                email: true,
                fullName: true,
                phone: true,
                institution: true,
              },
            })
          : targetJudge;

      return {
        success: true,
        message: 'อัปเดตข้อมูลบัญชีกรรมการเรียบร้อยแล้ว',
        data: {
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          phone: updated.phone || '',
          institution: updated.institution || '',
        },
      };
    },
    {
      body: t.Object({
        fullName: t.Optional(t.String({ maxLength: 200 })),
        phone: t.Optional(t.String({ maxLength: 50 })),
        institution: t.Optional(t.String({ maxLength: 300 })),
        password: t.Optional(t.String({ maxLength: 200 })),
      }),
    }
  )

  // Delete or Demote Judge Account (ADMIN only)
  .delete(
    '/judges/:judgeId',
    async ({ params, query, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const targetJudge = await prisma.user.findUnique({
        where: { id: params.judgeId },
        select: { id: true, role: true },
      });
      if (!targetJudge) {
        set.status = 404;
        return { success: false, message: 'ไม่พบบัญชีกรรมการที่ระบุ' };
      }
      if (targetJudge.role !== Role.JUDGE) {
        set.status = 400;
        return { success: false, message: 'ผู้ใช้ที่ระบุไม่ได้อยู่ในบทบาทกรรมการ (JUDGE)' };
      }

      const [evaluationsCount, submissionsCount] = await Promise.all([
        prisma.submissionEvaluation.count({
          where: { judgeId: params.judgeId },
        }),
        prisma.submission.count({
          where: { userId: params.judgeId },
        }),
      ]);

      if (evaluationsCount > 0 && query.force !== 'true') {
        set.status = 409;
        return {
          success: false,
          requiresConfirmation: true,
          evaluationsCount,
          message: `กรรมการท่านนี้มีผลการประเมินในระบบแล้ว ${evaluationsCount} รายการ การถอดสิทธิ์จะเก็บประวัติคะแนนเดิมไว้และเปลี่ยนบัญชีกลับเป็นผู้สมัครทั่วไป ยืนยันหรือไม่`,
        };
      }

      const action = await prisma.$transaction(async (tx) => {
        await tx.judgeCategoryAssignment.deleteMany({
          where: { judgeId: params.judgeId },
        });
        if (evaluationsCount === 0 && submissionsCount === 0) {
          await tx.user.delete({
            where: { id: params.judgeId },
          });
          return 'deleted' as const;
        }
        await tx.user.update({
          where: { id: params.judgeId },
          data: { role: Role.CONTESTANT },
        });
        return 'demoted' as const;
      });

      return {
        success: true,
        action,
        evaluationsCount,
        message:
          action === 'deleted'
            ? 'ลบบัญชีกรรมการเรียบร้อยแล้ว'
            : `ถอดสิทธิ์กรรมการและเก็บประวัติคะแนนเดิม (${evaluationsCount} รายการ) เรียบร้อยแล้ว`,
      };
    },
    {
      query: t.Object({
        force: t.Optional(t.String()),
      }),
    }
  )

  // Send On-Demand Judge Invitation Email with 72-hour Single-Use Password Setup Link (ADMIN only)
  .post(
    '/judges/:judgeId/send-invite',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น' };
      }

      const compYear = await resolveCompetitionYear(body?.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const targetJudge = await prisma.user.findUnique({
        where: { id: params.judgeId },
        include: {
          judgeAssignments: {
            where: { competitionYearId: compYear.id },
            include: { category: true },
          },
        },
      });
      if (!targetJudge) {
        set.status = 404;
        return { success: false, message: 'ไม่พบบัญชีกรรมการที่ระบุ' };
      }
      if (targetJudge.role !== Role.JUDGE) {
        set.status = 400;
        return { success: false, message: 'ผู้ใช้ที่ระบุไม่ได้อยู่ในบทบาทกรรมการ (JUDGE)' };
      }

      const yearCategories = await prisma.competitionYearCategory.findMany({
        where: {
          competitionYearId: compYear.id,
          categoryId: { in: targetJudge.judgeAssignments.map((a) => a.categoryId) },
        },
        select: { categoryId: true, customNameTh: true },
      });
      const customNameByCatId = new Map<string, string>();
      for (const yc of yearCategories) {
        if (yc.customNameTh?.trim()) {
          customNameByCatId.set(yc.categoryId, yc.customNameTh.trim());
        }
      }
      // A judge may hold the same category in several rounds; list it once
      const categoryNames = [
        ...new Set(
          targetJudge.judgeAssignments.map(
            (a) => customNameByCatId.get(a.categoryId) || a.category.nameTh
          )
        ),
      ];

      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken, 'utf8').digest('hex');
      const expiresHours = 72;
      const expiresAt = new Date(Date.now() + expiresHours * 60 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.deleteMany({
          where: { userId: targetJudge.id },
        });
        await tx.passwordResetToken.create({
          data: {
            userId: targetJudge.id,
            tokenHash,
            expiresAt,
          },
        });
      });

      const portalUrl = getAppPublicUrl();
      const setupPasswordUrl = `${portalUrl}/#/reset-password?token=${encodeURIComponent(rawToken)}`;
      const sent = await sendJudgeInvitationEmail({
        to: targetJudge.email,
        fullName: targetJudge.fullName,
        year: compYear.year,
        categoryNames,
        setupPasswordUrl,
        portalUrl,
        expiresHours,
      });

      if (!sent) {
        set.status = 503;
        return {
          success: false,
          message:
            'ไม่สามารถส่งอีเมลเชิญกรรมการได้ในขณะนี้ กรุณาตรวจสอบการตั้งค่า SMTP หรือคัดลอกรหัสผ่านชั่วคราวส่งให้กรรมการด้วยตนเอง',
        };
      }

      return {
        success: true,
        message: `ส่งอีเมลเชิญและลิงก์ตั้งรหัสผ่านไปยัง ${targetJudge.email} เรียบร้อยแล้ว (ลิงก์มีอายุ ${expiresHours} ชั่วโมง)`,
        data: {
          judgeId: targetJudge.id,
          email: targetJudge.email,
          fullName: targetJudge.fullName,
          year: compYear.year,
          assignedCategories: [
            ...new Set(targetJudge.judgeAssignments.map((a) => a.category.code)),
          ],
          expiresHours,
        },
      };
    },
    {
      body: t.Optional(
        t.Object({
          year: t.Optional(t.Number()),
        })
      ),
    }
  )

  // List Submissions for Judging & Screening Queue (ADMIN or JUDGE)
  .get(
    '/submissions',
    async ({ query, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN && currentUser.role !== Role.JUDGE) {
        set.status = 403;
        return { success: false, message: 'เฉพาะผู้ดูแลระบบหรือคณะกรรมการเท่านั้น' };
      }

      const compYear = await resolveCompetitionYear(query.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const requestedRoundUpper = (query.round || 'ROUND_1').toUpperCase();
      if (!['ROUND_1', 'ROUND_2', 'ROUND_3'].includes(requestedRoundUpper)) {
        set.status = 400;
        return { success: false, message: 'รอบการประเมินไม่ถูกต้อง (ROUND_1, ROUND_2, ROUND_3)' };
      }
      const requestedRound = requestedRoundUpper as EvaluationRound;

      const yearCats = await prisma.competitionYearCategory.findMany({
        where: { competitionYearId: compYear.id, isActive: true },
        include: { category: true },
        orderBy: { orderIndex: 'asc' },
      });

      const categoryCriteriaTrees: Record<string, CategoryCriteriaTree> = {};
      for (const yc of yearCats) {
        const tree = resolveCategoryCriteriaTree(
          yc.criteriaTree,
          yc.category.code,
          compYear.year
        );
        if (tree) {
          categoryCriteriaTrees[yc.category.code] = tree;
        }
      }

      let assignedCategoryIds: string[] = [];
      let assignedCategoryCodes: string[] = [];

      const assignedCategoriesByRound: Record<EvaluationRound, string[]> = {
        ROUND_1: [],
        ROUND_2: [],
        ROUND_3: [],
      };

      if (currentUser.role === Role.JUDGE) {
        const assignments = await prisma.judgeCategoryAssignment.findMany({
          where: {
            competitionYearId: compYear.id,
            judgeId: currentUser.id,
          },
          include: { category: true },
        });
        for (const a of assignments) {
          assignedCategoriesByRound[a.round].push(a.category.code);
        }
        const forRound = assignments.filter((a) => a.round === requestedRound);
        assignedCategoryIds = forRound.map((a) => a.categoryId);
        assignedCategoryCodes = forRound.map((a) => a.category.code);
      } else {
        assignedCategoryIds = yearCats.map((yc) => yc.categoryId);
        assignedCategoryCodes = yearCats.map((yc) => yc.category.code);
      }

      const whereClause: any = {
        competitionYearId: compYear.id,
      };
      if (currentUser.role === Role.JUDGE) {
        if (requestedRound === EvaluationRound.ROUND_1) {
          whereClause.status = { in: ROUND_1_ELIGIBLE_STATUSES };
        } else if (requestedRound === EvaluationRound.ROUND_2) {
          whereClause.status = { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] };
          whereClause.OR = [
            { round1Status: RoundStatus.PASSED },
            { status: { in: [SubmissionStatus.PASSED_FIRST_ROUND, SubmissionStatus.FINALIST, SubmissionStatus.AWARDED] } },
          ];
        } else {
          whereClause.status = { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] };
          whereClause.OR = [
            { round2Status: RoundStatus.PASSED },
            { status: { in: [SubmissionStatus.FINALIST, SubmissionStatus.AWARDED] } },
          ];
        }
        whereClause.categoryId = { in: assignedCategoryIds };
      }

      if (query.category && query.category !== 'all') {
        const filterCat = await prisma.category.findFirst({
          where: { OR: [{ code: query.category }, { id: query.category }] },
        });
        if (filterCat) {
          if (
            currentUser.role === Role.JUDGE &&
            !assignedCategoryIds.includes(filterCat.id)
          ) {
            whereClause.categoryId = '__none__';
          } else {
            whereClause.categoryId = filterCat.id;
          }
        } else {
          whereClause.categoryId = '__none__';
        }
      }

      if (query.educationLevel && query.educationLevel !== 'all') {
        whereClause.educationLevel = {
          OR: [{ code: query.educationLevel }, { id: query.educationLevel }],
        };
      }

      const submissions = await prisma.submission.findMany({
        where: whereClause,
        include: {
          category: true,
          competitionYearCategory: true,
          educationLevel: true,
          competitionYearLevel: true,
          competitionYear: true,
          members: { orderBy: { orderIndex: 'asc' } },
          evaluations: {
            include: {
              judge: {
                select: { id: true, fullName: true, email: true },
              },
            },
          },
        },
        orderBy: [{ createdAt: 'asc' }],
      });

      const rounds: EvaluationRound[] = [
        EvaluationRound.ROUND_1,
        EvaluationRound.ROUND_2,
        EvaluationRound.ROUND_3,
      ];

      const isAdmin = currentUser.role === Role.ADMIN;

      const formatted = submissions.map((s) => {
        const dossier = formatDossierResponse(s, true);
        const myEvaluations: Record<string, any> = {
          ROUND_1: null,
          ROUND_2: null,
          ROUND_3: null,
        };
        const roundSummaries: Record<string, any> = {};

        for (const r of rounds) {
          const evalsForRound = s.evaluations.filter((e) => e.round === r);
          const myEval = evalsForRound.find((e) => e.judgeId === currentUser.id) || null;
          myEvaluations[r] = myEval
            ? {
                id: myEval.id,
                round: myEval.round,
                scores: myEval.scores,
                weightedTotal: myEval.weightedTotal,
                comment: myEval.comment || '',
                updatedAt: myEval.updatedAt.toISOString(),
              }
            : null;

          if (isAdmin) {
            const metrics = calculateAggregateMetrics(
              evalsForRound.map((item) => item.weightedTotal)
            );
            roundSummaries[r] = {
              avgScore: metrics.mean,
              sd: metrics.sd,
              trimmedMean: metrics.trimmedMean,
              minScore: metrics.minScore,
              maxScore: metrics.maxScore,
              count: metrics.count,
              evaluations: evalsForRound.map((ev) => ({
                id: ev.id,
                judgeId: ev.judgeId,
                judgeName: ev.judge.fullName,
                judgeEmail: ev.judge.email,
                weightedTotal: ev.weightedTotal,
                scores: ev.scores,
                comment: ev.comment || '',
                updatedAt: ev.updatedAt.toISOString(),
              })),
            };
          } else {
            // Blind Scoring: JUDGE only sees their own evaluation without peer metrics
            roundSummaries[r] = {
              avgScore: myEval ? myEval.weightedTotal : null,
              sd: null,
              trimmedMean: null,
              minScore: null,
              maxScore: null,
              count: myEval ? 1 : 0,
              evaluations: myEval
                ? [
                    {
                      id: myEval.id,
                      judgeId: myEval.judgeId,
                      judgeName: myEval.judge.fullName,
                      weightedTotal: myEval.weightedTotal,
                      scores: myEval.scores,
                      comment: myEval.comment || '',
                      updatedAt: myEval.updatedAt.toISOString(),
                    },
                  ]
                : [],
            };
          }
        }

        const posterUrl = (s.posterUrl || '').trim();
        const presentationUrl = (s.presentationUrl || '').trim();

        return {
          ...dossier,
          hasPoster: Boolean(posterUrl),
          hasPresentation: Boolean(presentationUrl),
          myEvaluations,
          roundSummaries,
        };
      });

      return {
        success: true,
        year: compYear.year,
        rubricConfig: normalizeRubricConfig(compYear.rubricConfig),
        categoryCriteriaTrees,
        assignedCategories: assignedCategoryCodes,
        ...(isAdmin ? {} : { assignedCategoriesByRound }),
        data: formatted,
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
        category: t.Optional(t.String()),
        educationLevel: t.Optional(t.String()),
        round: t.Optional(t.String()),
      }),
    }
  )

  // Submit or Update Weighted 0..5 Criteria Tree / Legacy Rubric Evaluation for a Round (JUDGE only)
  .post(
    '/submissions/:submissionId/evaluate',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.JUDGE) {
        set.status = 403;
        return {
          success: false,
          message:
            'เฉพาะคณะกรรมการ (JUDGE) เท่านั้นที่สามารถให้คะแนนได้ ผู้ดูแลระบบสามารถตรวจสอบและจัดการคะแนนได้เท่านั้น',
        };
      }

      const submission = await prisma.submission.findUnique({
        where: { id: params.submissionId },
        include: {
          competitionYear: true,
          category: true,
          competitionYearCategory: true,
        },
      });

      if (!submission) {
        set.status = 404;
        return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
      }

      if (submission.competitionYear.status === CompetitionStatus.COMPLETED) {
        set.status = 400;
        return {
          success: false,
          message: 'ไม่สามารถให้คะแนนได้ เนื่องจากปีการแข่งขันนี้สิ้นสุดและประกาศผลแล้ว',
        };
      }

      if (
        submission.status === SubmissionStatus.DRAFT ||
        submission.status === SubmissionStatus.REJECTED
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'ไม่สามารถให้คะแนนผลงานที่เป็นแบบร่างหรือไม่ผ่านการคัดกรองเบื้องต้นได้',
        };
      }

      const roundUpper = body.round.toUpperCase();
      if (
        roundUpper !== 'ROUND_1' &&
        roundUpper !== 'ROUND_2' &&
        roundUpper !== 'ROUND_3'
      ) {
        set.status = 400;
        return { success: false, message: 'รอบการประเมินไม่ถูกต้อง (ROUND_1, ROUND_2, ROUND_3)' };
      }
      const round = roundUpper as EvaluationRound;

      const assignment = await prisma.judgeCategoryAssignment.findUnique({
        where: {
          competitionYearId_judgeId_categoryId_round: {
            competitionYearId: submission.competitionYearId,
            judgeId: currentUser.id,
            categoryId: submission.categoryId,
            round,
          },
        },
      });
      if (!assignment) {
        set.status = 403;
        return {
          success: false,
          message: `คุณไม่ได้รับมอบหมายให้ประเมินผลงานในรอบ ${round} และกลุ่ม "${submission.category.nameTh}" ของปี ${submission.competitionYear.year}`,
        };
      }

      if (
        round === EvaluationRound.ROUND_1 &&
        !ROUND_1_ELIGIBLE_STATUSES.includes(submission.status)
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'ผลงานต้องผ่านการตรวจคัดกรองเบื้องต้นก่อนจึงจะให้คะแนนรอบที่ 1 ได้',
        };
      }
      if (round === EvaluationRound.ROUND_2) {
        const eligibleR2 =
          submission.round1Status === RoundStatus.PASSED ||
          submission.status === SubmissionStatus.PASSED_FIRST_ROUND ||
          submission.status === SubmissionStatus.FINALIST ||
          submission.status === SubmissionStatus.AWARDED;
        if (!eligibleR2) {
          set.status = 400;
          return {
            success: false,
            message: 'ไม่สามารถให้คะแนนรอบที่ 2 ได้ เนื่องจากผลงานยังไม่ผ่านการคัดเลือกรอบที่ 1',
          };
        }
      }
      if (round === EvaluationRound.ROUND_3) {
        const eligibleR3 =
          submission.round2Status === RoundStatus.PASSED ||
          submission.status === SubmissionStatus.FINALIST ||
          submission.status === SubmissionStatus.AWARDED;
        if (!eligibleR3) {
          set.status = 400;
          return {
            success: false,
            message: 'ไม่สามารถให้คะแนนรอบที่ 3 ได้ เนื่องจากผลงานยังไม่ผ่านการคัดเลือกรอบที่ 2',
          };
        }
      }

      const rubric = normalizeRubricConfig(submission.competitionYear.rubricConfig);
      const criteriaTree = resolveCategoryCriteriaTree(
        submission.competitionYearCategory?.criteriaTree,
        submission.category.code,
        submission.competitionYear.year
      );
      const calc = criteriaTree
        ? computeCriteriaTreeScore(body.scores, criteriaTree, round as EvalRoundKey)
        : computeWeightedRubricTotal(body.scores, rubric);
      if (!calc.valid || calc.weightedTotal === undefined || !calc.normalizedScores) {
        set.status = 400;
        return { success: false, message: calc.message };
      }

      const saved = await prisma.submissionEvaluation.upsert({
        where: {
          submissionId_judgeId_round: {
            submissionId: submission.id,
            judgeId: currentUser.id,
            round,
          },
        },
        update: {
          scores: calc.normalizedScores as any,
          weightedTotal: calc.weightedTotal,
          comment: body.comment?.trim() || '',
        },
        create: {
          submissionId: submission.id,
          judgeId: currentUser.id,
          round,
          scores: calc.normalizedScores as any,
          weightedTotal: calc.weightedTotal,
          comment: body.comment?.trim() || '',
        },
      });

      return {
        success: true,
        message: `บันทึกคะแนนประเมิน ${round} เรียบร้อยแล้ว (${calc.weightedTotal} / 100 คะแนน)`,
        data: {
          id: saved.id,
          submissionId: saved.submissionId,
          judgeId: saved.judgeId,
          round: saved.round,
          scores: saved.scores,
          weightedTotal: saved.weightedTotal,
          comment: saved.comment || '',
          updatedAt: saved.updatedAt.toISOString(),
        },
      };
    },
    {
      body: t.Object({
        round: t.String({ maxLength: 50 }),
        scores: t.Record(t.String({ maxLength: 100 }), t.Number()),
        comment: t.Optional(t.String({ maxLength: 2000 })),
      }),
    }
  )

  // Delete a Single Evaluation Record (ADMIN only)
  .delete('/evaluations/:evaluationId', async ({ params, currentUser, set }) => {
    if (!currentUser) {
      set.status = 401;
      return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
    }
    if (currentUser.role !== Role.ADMIN) {
      set.status = 403;
      return {
        success: false,
        message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถลบผลการประเมินได้',
      };
    }

    const evaluation = await prisma.submissionEvaluation.findUnique({
      where: { id: params.evaluationId },
      include: {
        submission: {
          include: {
            competitionYear: true,
          },
        },
      },
    });
    if (!evaluation) {
      set.status = 404;
      return { success: false, message: 'ไม่พบผลการประเมินที่ระบุ' };
    }

    if (evaluation.submission.competitionYear.status === CompetitionStatus.COMPLETED) {
      set.status = 400;
      return {
        success: false,
        message: 'ไม่สามารถลบผลการประเมินได้ เนื่องจากปีการแข่งขันนี้สิ้นสุดและประกาศผลแล้ว',
      };
    }

    await prisma.submissionEvaluation.delete({
      where: { id: evaluation.id },
    });

    return {
      success: true,
      message: 'ลบผลการประเมินเรียบร้อยแล้ว',
      deletedId: evaluation.id,
      submissionId: evaluation.submissionId,
      round: evaluation.round,
    };
  })

  // Judging Leaderboard with EAS Mean / SD / Trimmed Mean & Tied Competition Ranking (ADMIN only)
  .get(
    '/leaderboard',
    async ({ query, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถดูตารางจัดอันดับคะแนนรวมได้',
        };
      }

      const roundUpper = (query.round || 'ROUND_1').toUpperCase();
      if (
        roundUpper !== 'ROUND_1' &&
        roundUpper !== 'ROUND_2' &&
        roundUpper !== 'ROUND_3'
      ) {
        set.status = 400;
        return { success: false, message: 'รอบการประเมินไม่ถูกต้อง (ROUND_1, ROUND_2, ROUND_3)' };
      }
      const round = roundUpper as EvaluationRound;

      const compYear = await resolveCompetitionYear(query.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const whereClause: any = {
        competitionYearId: compYear.id,
      };
      if (round === EvaluationRound.ROUND_1) {
        whereClause.status = { in: ROUND_1_ELIGIBLE_STATUSES };
      } else if (round === EvaluationRound.ROUND_2) {
        whereClause.status = { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] };
        whereClause.OR = [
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
        ];
      } else {
        whereClause.status = { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] };
        whereClause.OR = [
          { round2Status: RoundStatus.PASSED },
          {
            status: {
              in: [SubmissionStatus.FINALIST, SubmissionStatus.AWARDED],
            },
          },
        ];
      }

      if (query.category && query.category !== 'all') {
        const filterCat = await prisma.category.findFirst({
          where: { OR: [{ code: query.category }, { id: query.category }] },
        });
        if (filterCat) {
          whereClause.categoryId = filterCat.id;
        } else {
          whereClause.categoryId = '__none__';
        }
      }

      if (query.educationLevel && query.educationLevel !== 'all') {
        whereClause.educationLevel = {
          OR: [{ code: query.educationLevel }, { id: query.educationLevel }],
        };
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
          },
        },
        orderBy: [{ trackingCode: 'asc' }],
      });

      const scoredItems: Array<{
        score: number;
        submissionId: string;
        trackingCode: string;
        titleTh: string;
        teamName: string;
        affiliation: string;
        categoryCode: string;
        categoryNameTh: string;
        educationLevelCode: string;
        educationLevelNameTh: string;
        status: SubmissionStatus;
        round1Status: string;
        round2Status: string;
        round3Status: string;
        avgScore: number;
        sd: number;
        trimmedMean: number | null;
        minScore: number;
        maxScore: number;
        judgeCount: number;
      }> = [];

      const unscoredEntries: Array<{
        submissionId: string;
        trackingCode: string;
        titleTh: string;
        teamName: string;
        affiliation: string;
        categoryCode: string;
        categoryNameTh: string;
        educationLevelCode: string;
        educationLevelNameTh: string;
        status: SubmissionStatus;
        round1Status: string;
        round2Status: string;
        round3Status: string;
        rank: number | null;
        isTied: boolean;
        avgScore: number | null;
        sd: number | null;
        trimmedMean: number | null;
        minScore: number | null;
        maxScore: number | null;
        judgeCount: number;
      }> = [];

      for (const s of submissions) {
        const metrics = calculateAggregateMetrics(
          s.evaluations.map((e) => e.weightedTotal)
        );
        const base = {
          submissionId: s.id,
          trackingCode: s.trackingCode,
          titleTh: s.titleTh,
          teamName: s.teamName,
          affiliation: s.affiliation || s.institution || '',
          categoryCode: s.category.code,
          categoryNameTh: s.competitionYearCategory?.customNameTh || s.category.nameTh,
          educationLevelCode: s.educationLevel.code,
          educationLevelNameTh:
            s.competitionYearLevel?.customNameTh || s.educationLevel.nameTh,
          status: s.status,
          round1Status: s.round1Status,
          round2Status: s.round2Status,
          round3Status: s.round3Status,
        };

        if (
          metrics.count > 0 &&
          metrics.mean !== null &&
          metrics.sd !== null &&
          metrics.minScore !== null &&
          metrics.maxScore !== null
        ) {
          scoredItems.push({
            ...base,
            score: metrics.mean,
            avgScore: metrics.mean,
            sd: metrics.sd,
            trimmedMean: metrics.trimmedMean,
            minScore: metrics.minScore,
            maxScore: metrics.maxScore,
            judgeCount: metrics.count,
          });
        } else {
          unscoredEntries.push({
            ...base,
            rank: null,
            isTied: false,
            avgScore: null,
            sd: null,
            trimmedMean: null,
            minScore: null,
            maxScore: null,
            judgeCount: 0,
          });
        }
      }

      const rankedScored = calculateCompetitionRankings(scoredItems).map(
        ({ score: _score, ...entry }) => entry
      );

      // Teams rejected after round-1 scoring had passed screening, so they stay in the quota base
      const rejected =
        round === EvaluationRound.ROUND_1
          ? await prisma.submission.findMany({
              where: {
                competitionYearId: compYear.id,
                status: SubmissionStatus.REJECTED,
                evaluations: { some: { round } },
              },
              select: {
                category: { select: { code: true } },
                educationLevel: { select: { code: true } },
              },
            })
          : [];

      return {
        success: true,
        year: compYear.year,
        round,
        roundRuleTh: getRoundRuleTh(round as EvalRoundKey),
        entries: [...rankedScored, ...unscoredEntries],
        rejectedAfterScoring: rejected.map((s) => ({
          categoryCode: s.category.code,
          educationLevelCode: s.educationLevel.code,
        })),
      };
    },
    {
      query: t.Object({
        year: t.Optional(t.String()),
        round: t.Optional(t.String()),
        educationLevel: t.Optional(t.String()),
        category: t.Optional(t.String()),
      }),
    }
  )

  // Publish Official Results Announcement + Roster for a Round (ADMIN only)
  .post(
    '/publish-results',
    async ({ body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' };
      }
      if (currentUser.role !== Role.ADMIN) {
        set.status = 403;
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่สามารถประกาศผลอย่างเป็นทางการได้',
        };
      }

      const compYear = await resolveCompetitionYear(body.year);
      if (!compYear) {
        set.status = 404;
        return { success: false, message: 'ไม่พบข้อมูลปีการแข่งขัน' };
      }

      const stage = body.stage.toUpperCase();
      if (stage !== 'ROUND_1' && stage !== 'ROUND_2' && stage !== 'ROUND_3') {
        set.status = 400;
        return { success: false, message: 'กรุณาระบุรอบที่ต้องการประกาศผล (ROUND_1, ROUND_2, ROUND_3)' };
      }

      let whereQualifying: any = {
        competitionYearId: compYear.id,
        status: { notIn: [SubmissionStatus.DRAFT, SubmissionStatus.REJECTED] },
      };
      let annType: AnnouncementType = AnnouncementType.GENERAL;
      let badgeText = `ประกาศผลรอบที่ 1 • ${compYear.year}`;
      let badgeClass = 'announcement-badge-general';
      let defaultTitle = `ประกาศรายชื่อผลงานที่ผ่านการคัดเลือกรอบที่ 1 (รอบคัดเลือกเอกสาร) ประจำปี ${compYear.year}`;
      let defaultAbstract = `อุทยานเทคโนโลยี มจพ. ขอประกาศรายชื่อผลงานที่ผ่านการคัดเลือกรอบที่ 1 เพื่อเข้าสู่รอบการประกวดออนไลน์ (ผู้ผ่านเข้ารอบต้องส่งไฟล์ POSTER เพิ่มเติมในระบบ)`;
      let nextYearStatus: CompetitionStatus = CompetitionStatus.REVIEWING;

      if (stage === 'ROUND_1') {
        whereQualifying.OR = [
          { round1Status: 'PASSED' },
          {
            status: {
              in: [
                SubmissionStatus.PASSED_FIRST_ROUND,
                SubmissionStatus.FINALIST,
                SubmissionStatus.AWARDED,
              ],
            },
          },
        ];
      } else if (stage === 'ROUND_2') {
        annType = AnnouncementType.FINALISTS;
        badgeText = `ประกาศผู้เข้ารอบชิงชนะเลิศ • ${compYear.year}`;
        badgeClass = 'announcement-badge-finalist';
        defaultTitle = `ประกาศรายชื่อผลงานที่ผ่านเข้าสู่รอบชิงชนะเลิศ (Finalists) ประจำปี ${compYear.year}`;
        defaultAbstract = `ประกาศรายชื่อทีมผู้ผ่านการคัดเลือกรอบที่ 2 เข้าสู่รอบตัดสินชิงชนะเลิศ โครงการประกวดสิ่งประดิษฐ์และนวัตกรรมพระจอมเกล้าพระนครเหนือ ประจำปี ${compYear.year}`;
        nextYearStatus = CompetitionStatus.FINALIST_ANNOUNCED;
        whereQualifying.OR = [
          { round2Status: 'PASSED' },
          { status: { in: [SubmissionStatus.FINALIST, SubmissionStatus.AWARDED] } },
        ];
      } else {
        annType = AnnouncementType.WINNERS;
        badgeText = `ประกาศผลผู้ชนะเลิศ • ${compYear.year}`;
        badgeClass = 'announcement-badge-winner';
        defaultTitle = `ประกาศผลการตัดสินรางวัลชนะเลิศ ถ้วยพระราชทานฯ และถ้วยรางวัล มจพ. ประจำปี ${compYear.year}`;
        defaultAbstract = `ประกาศผลการตัดสินรางวัลชนะเลิศ ถ้วยพระราชทานฯ และถ้วยรางวัล มจพ. รองชนะเลิศ และรางวัลชมเชย ประจำปี ${compYear.year}`;
        nextYearStatus = CompetitionStatus.COMPLETED;
        whereQualifying.status = SubmissionStatus.AWARDED;
      }

      const qualifying = await prisma.submission.findMany({
        where: whereQualifying,
        include: {
          category: true,
          competitionYearCategory: true,
          educationLevel: true,
          competitionYearLevel: true,
        },
        orderBy: [{ trackingCode: 'asc' }],
      });

      const dateStr = new Date().toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      const legacyRound3Title = `ประกาศผลการตัดสินรางวัลชนะเลิศ ถ้วยพระราชทานฯ ประจำปี ${compYear.year}`;
      const legacyRound3Abstract = `ประกาศรายชื่อผลงานที่ได้รับรางวัลชนะเลิศถ้วยพระราชทานฯ รองชนะเลิศ และรางวัลชมเชย ประจำปี ${compYear.year}`;

      const announcement = await prisma.$transaction(async (tx) => {
        const existingAnn = await tx.announcement.findFirst({
          where: {
            competitionYearId: compYear.id,
            badgeText,
          },
        });

        let annRecord;
        if (existingAnn) {
          await tx.announcementRoster.deleteMany({
            where: { announcementId: existingAnn.id },
          });
          const preservedTitle =
            stage === 'ROUND_3' && existingAnn.title === legacyRound3Title
              ? defaultTitle
              : existingAnn.title;
          const preservedAbstract =
            stage === 'ROUND_3' && existingAnn.abstract === legacyRound3Abstract
              ? defaultAbstract
              : existingAnn.abstract;
          annRecord = await tx.announcement.update({
            where: { id: existingAnn.id },
            data: {
              type: annType,
              title: body.title?.trim() || preservedTitle || defaultTitle,
              abstract: body.abstract?.trim() || preservedAbstract || defaultAbstract,
              dateStr,
              isPublished: true,
              publishedAt: new Date(),
            },
          });
        } else {
          annRecord = await tx.announcement.create({
            data: {
              competitionYearId: compYear.id,
              type: annType,
              badgeText,
              badgeClass,
              dateStr,
              title: body.title?.trim() || defaultTitle,
              abstract: body.abstract?.trim() || defaultAbstract,
              isPublished: true,
            },
          });
        }

        if (qualifying.length > 0) {
          await tx.announcementRoster.createMany({
            data: qualifying.map((q, i) => ({
              announcementId: annRecord.id,
              submissionId: q.id,
              code: q.trackingCode,
              title: q.titleTh,
              team: q.teamName,
              institution: q.affiliation || q.institution || 'มจพ.',
              level: q.competitionYearLevel?.customNameTh || q.educationLevel.nameTh,
              categoryName: q.competitionYearCategory?.customNameTh || q.category.nameTh,
              awardTierText:
                stage === 'ROUND_3'
                  ? q.awardNameTh || q.round3Result || 'รางวัลเกียรติยศ'
                  : stage === 'ROUND_2'
                    ? 'ผ่านเข้ารอบชิงชนะเลิศ'
                    : 'ผ่านรอบคัดเลือกเอกสาร',
              orderIndex: i + 1,
            })),
          });
        }

        await tx.competitionYear.update({
          where: { id: compYear.id },
          data: { status: nextYearStatus },
        });

        return annRecord;
      });

      const royalPublished = Boolean(compYear.royalTrophyPublished);
      return {
        success: true,
        message: maskRoyalTrophyText(
          `เผยแพร่ประกาศผล (${badgeText}) จำนวน ${qualifying.length} ผลงานขึ้นหน้าเว็บไซต์เรียบร้อยแล้ว`,
          royalPublished
        ),
        data: {
          announcementId: announcement.id,
          stage,
          year: compYear.year,
          rosterCount: qualifying.length,
          title: maskRoyalTrophyText(announcement.title, royalPublished),
          abstract: maskRoyalTrophyText(announcement.abstract, royalPublished),
        },
      };
    },
    {
      body: t.Object({
        year: t.Optional(t.Number()),
        stage: t.String({ maxLength: 50 }),
        title: t.Optional(t.String({ maxLength: 500 })),
        abstract: t.Optional(t.String({ maxLength: 2000 })),
      }),
    }
  );
