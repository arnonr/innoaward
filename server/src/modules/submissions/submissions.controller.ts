import { Elysia } from 'elysia';
import { prisma } from '../../lib/prisma';
import { authPlugin } from '../../middlewares/auth.middleware';
import { generateTrackingCode } from '../../lib/tracking';
import {
  reassignCategorySchema,
  submissionPayloadSchema,
  updateArtifactsSchema,
  updateStatusSchema,
} from './submissions.schema';
import {
  MAX_TEAM_MEMBERS,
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
} from '../config/competition-defaults';
import { SubmissionStatus, RoundStatus, AwardTier, Role } from '@prisma/client';

const submissionRelationsInclude = {
  category: true,
  competitionYearCategory: true,
  educationLevel: true,
  competitionYearLevel: true,
  competitionYear: true,
  members: { orderBy: { orderIndex: 'asc' as const } },
};

export const submissionsController = new Elysia({ prefix: '/api/submissions' })
  .use(authPlugin)

  // Create or Update Submission
  .post(
    '/',
    async ({ body, currentUser, set }) => {
      const payload = body;

      if (!payload.titleTh || !payload.category || !payload.educationLevel) {
        set.status = 400;
        return {
          success: false,
          message: 'กรุณากรอกชื่อผลงาน หมวดหมู่การแข่งขัน และระดับการศึกษาให้ครบถ้วน',
        };
      }

      // 1. Resolve Competition Year
      let compYear = await prisma.competitionYear.findFirst({
        where: payload.year ? { year: Number(payload.year) } : { isCurrent: true },
      });

      if (!compYear) {
        compYear = await prisma.competitionYear.findFirst({
          orderBy: { year: 'desc' },
        });
      }

      // Check configurable submission deadline for full-form create/update
      const deadlineDate = compYear?.submissionEnd
        ? compYear.submissionEnd
        : process.env.SUBMISSION_DEADLINE
        ? new Date(process.env.SUBMISSION_DEADLINE)
        : null;
      if (
        deadlineDate &&
        !Number.isNaN(deadlineDate.getTime()) &&
        Date.now() > deadlineDate.getTime() &&
        currentUser?.role !== Role.ADMIN
      ) {
        set.status = 403;
        return {
          success: false,
          message:
            'ปิดรับสมัครและสิ้นสุดเวลาแก้ไขข้อมูลใบสมัครแล้ว (หากต้องการแนบโปสเตอร์หรือสไลด์นำเสนอ กรุณาใช้เมนูแนบไฟล์เพิ่มเติม)',
        };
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
          where: { competitionYearId: compYear!.id, isActive: true },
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

      if (!category && (rawCat === 'others' || rawCat.includes('อื่นๆ') || rawCat.toLowerCase().includes('other'))) {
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
            competitionYearId: compYear!.id,
            categoryId: category.id,
          },
        },
      });

      const activeYearCategoryCount = await prisma.competitionYearCategory.count({
        where: {
          competitionYearId: compYear!.id,
          isActive: true,
        },
      });

      if (
        category.code !== 'others' &&
        activeYearCategoryCount > 0 &&
        (!yearCategory || !yearCategory.isActive) &&
        currentUser?.role !== Role.ADMIN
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
            competitionYearId: compYear!.id,
            educationLevelId: educationLevel.id,
          },
        },
      });

      const activeYearLevelCount = await prisma.competitionYearLevel.count({
        where: {
          competitionYearId: compYear!.id,
          isActive: true,
        },
      });

      if (
        activeYearLevelCount > 0 &&
        (!yearLevel || !yearLevel.isActive) &&
        currentUser?.role !== Role.ADMIN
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
      let targetUserId =
        currentUser?.role === Role.ADMIN ? payload.userId || currentUser.id : currentUser?.id;
      if (!targetUserId || targetUserId === 'guest-user') {
        let defaultUser = await prisma.user.findFirst({
          where: { role: Role.CONTESTANT },
        });
        if (!defaultUser) {
          const passHash = await Bun.password.hash('Contestant2026!', { algorithm: 'argon2id' });
          defaultUser = await prisma.user.create({
            data: {
              email: 'guest@kmutnb.ac.th',
              passwordHash: passHash,
              fullName: payload.authorName || 'ผู้เข้าแข่งขัน (Guest)',
              educationLevelId: educationLevel.id,
              role: Role.CONTESTANT,
            },
          });
        }
        targetUserId = defaultUser.id;
      }

      const status = isDraft ? SubmissionStatus.DRAFT : SubmissionStatus.SUBMITTED;

      // Normalize Members
      const normalizedMembers = normalizeMembersInput(
        payload.members,
        payload.authorName || currentUser?.fullName || 'หัวหน้าทีม'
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

      // Extract Coordinator & File fields
      const affiliation = payload.affiliation || payload.institution || '';
      const proposalPdfUrl =
        payload.files?.proposalPdfUrl || payload.proposalPdfUrl || payload.documentUrl || '';
      const rawVideoUrl = payload.files?.videoUrl || payload.videoUrl || '';
      const videoValidation = validateVideoUrl(rawVideoUrl);
      if (!videoValidation.valid) {
        set.status = 400;
        return {
          success: false,
          message: videoValidation.error,
        };
      }
      const videoUrl = videoValidation.normalized;
      const posterUrl = payload.files?.posterUrl || payload.posterUrl || '';
      const coverImage = payload.files?.imageUrl || payload.coverImage || '';
      const presentationUrl = payload.files?.presentationUrl || payload.presentationUrl || '';

      const primaryCoord = payload.primaryCoordinator || {};
      const secondaryCoord = payload.secondaryCoordinator || {};

      const commonData = {
        competitionYearId: compYear!.id,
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
        primaryCoordIdCard: primaryCoord.idCard || '',
        primaryCoordPhone: primaryCoord.phone || '',
        primaryCoordEmail: primaryCoord.email || '',
        secondaryCoordName: secondaryCoord.name || '',
        secondaryCoordIdCard: secondaryCoord.idCard || '',
        secondaryCoordPhone: secondaryCoord.phone || '',
        secondaryCoordEmail: secondaryCoord.email || '',
        status,
        submittedAt: isDraft ? undefined : new Date(),
        feedback: isDraft
          ? 'ฉบับร่าง (ยังไม่ได้ส่งผลงานฉบับสมบูรณ์)'
          : 'ยื่นผลงานเรียบร้อยแล้ว อยู่ระหว่างตรวจสอบเอกสาร',
      };

      // 6. Create or Update Submission (round1/2/3 statuses are never set by contestants)
      let submission;
      if (payload.id) {
        const existing = await prisma.submission.findUnique({
          where: { id: payload.id },
        });

        if (existing) {
          const canUpdateExisting = Boolean(
            currentUser &&
              (currentUser.id === existing.userId || currentUser.role === Role.ADMIN)
          );
          if (!canUpdateExisting) {
            set.status = 403;
            return {
              success: false,
              message: 'ไม่มีสิทธิ์แก้ไขผลงานของผู้ใช้อื่น',
            };
          }

          submission = await prisma.submission.update({
            where: { id: payload.id },
            data: commonData,
          });

          await prisma.teamMember.deleteMany({ where: { submissionId: submission.id } });
          for (let i = 0; i < normalizedMembers.length; i++) {
            const member = normalizedMembers[i];
            if (!member) continue;
            await prisma.teamMember.create({
              data: {
                submissionId: submission.id,
                fullName: member.fullName,
                role: member.role,
                memberStatus: member.memberStatus,
                idCard: member.idCard,
                orderIndex: i + 1,
              },
            });
          }
        }
      }

      if (!submission) {
        if (currentUser?.role !== Role.ADMIN) {
          const existingCount = await prisma.submission.count({
            where: {
              userId: targetUserId,
              competitionYearId: compYear!.id,
            },
          });
          if (existingCount >= 2) {
            set.status = 400;
            return {
              success: false,
              message: 'บัญชีนี้สร้างผลงานครบโควตาสูงสุด 2 โครงการแล้ว',
            };
          }
        }

        let trackingCode = generateTrackingCode(compYear!.year);
        for (let attempt = 0; attempt < 15; attempt++) {
          const existingByCode = await prisma.submission.findUnique({
            where: { trackingCode },
            select: { id: true },
          });
          if (!existingByCode) break;
          trackingCode = generateTrackingCode(compYear!.year);
        }

        submission = await prisma.submission.create({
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
                idCard: m.idCard,
                orderIndex: idx + 1,
              })),
            },
          },
        });
      }

      const fresh = await prisma.submission.findUnique({
        where: { id: submission.id },
        include: submissionRelationsInclude,
      });

      return {
        success: true,
        message: isDraft ? 'บันทึกร่างผลงานเรียบร้อยแล้ว' : 'ส่งผลงานเข้าประกวดสำเร็จเรียบร้อย!',
        data: fresh ? { ...maskSubmissionRecordForApi(fresh), members: fresh.members } : fresh,
      };
    },
    {
      body: submissionPayloadSchema,
    }
  )

  // Quick Status Check by Tracking Code (with PDPA masking for public lookup)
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

    const isOwnerOrAdmin = Boolean(
      currentUser &&
        (currentUser.id === found.userId ||
          currentUser.role === Role.ADMIN ||
          currentUser.role === Role.JUDGE)
    );

    return {
      success: true,
      data: formatDossierResponse(found, isOwnerOrAdmin),
    };
  })

  // Post-Submission Artifact Update (Poster & Presentation can be attached later by owner or ADMIN)
  .patch(
    '/tracking/:trackingCode/artifacts',
    async ({ params, body, currentUser, set }) => {
      if (!currentUser) {
        set.status = 401;
        return {
          success: false,
          message: 'กรุณาเข้าสู่ระบบด้วยอีเมลและรหัสผ่านก่อนแนบหรือแก้ไขไฟล์ประกอบผลงาน',
        };
      }

      const code = params.trackingCode.toUpperCase().trim();
      const found = await prisma.submission.findUnique({
        where: { trackingCode: code },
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

      const pickUrl = (val: string | undefined, prev: string | null) =>
        val && val.trim() ? val.trim() : prev || '';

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

      const isOwnerOrAdmin = Boolean(
        currentUser &&
          (currentUser.id === updated.userId ||
            currentUser.role === Role.ADMIN ||
            currentUser.role === Role.JUDGE)
      );

      return {
        success: true,
        message: 'อัปเดตไฟล์ประกอบผลงานเรียบร้อยแล้ว',
        data: formatDossierResponse(updated, isOwnerOrAdmin),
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
      if (!currentUser || (currentUser.role !== Role.ADMIN && currentUser.role !== Role.JUDGE)) {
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

      const toRoundStatus = (val?: string) => {
        if (!val) return undefined;
        const u = val.toUpperCase();
        if (u === 'PASSED' || u === 'FAILED' || u === 'PENDING') {
          return u as RoundStatus;
        }
        return undefined;
      };

      const nextAwardTier = body.awardTier
        ? (body.awardTier.toUpperCase() as AwardTier)
        : existing.awardTier;

      let resolvedRound3Result = body.round3Result ?? existing.round3Result;
      let resolvedAwardNameTh = body.awardNameTh ?? existing.awardNameTh;

      if (body.awardTier?.toUpperCase() === AwardTier.GRAND_WINNER) {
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
        const defaultGrandWinnerLabel = isRoyalTrophy
          ? `รางวัลชนะเลิศ (${ROYAL_TROPHY_SHORT_TH})`
          : `รางวัลชนะเลิศ (${trophyShortTh || KMUTNB_TROPHY_SHORT_TH})`;

        const manualRound3Result = body.round3Result?.trim();
        const manualAwardNameTh = body.awardNameTh?.trim();

        if (!manualRound3Result) {
          resolvedRound3Result = manualAwardNameTh || defaultGrandWinnerLabel;
          resolvedAwardNameTh = manualAwardNameTh || defaultGrandWinnerLabel;
        } else if (!manualAwardNameTh) {
          resolvedAwardNameTh = manualRound3Result;
        }
      }

      const updated = await prisma.submission.update({
        where: { id: params.id },
        data: {
          status: body.status
            ? (body.status.toUpperCase() as SubmissionStatus)
            : existing.status,
          round1Status: toRoundStatus(body.round1Status) ?? existing.round1Status,
          round2Status: toRoundStatus(body.round2Status) ?? existing.round2Status,
          round3Status: toRoundStatus(body.round3Status) ?? existing.round3Status,
          round3Result: resolvedRound3Result,
          feedback: body.feedback ?? existing.feedback,
          awardTier: nextAwardTier,
          awardNameTh: resolvedAwardNameTh,
          prizeDetails: body.prizeDetails ?? existing.prizeDetails,
        },
        include: submissionRelationsInclude,
      });

      return {
        success: true,
        data: formatDossierResponse(updated, true),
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
      data: submissions.map((s) => maskSubmissionRecordForApi(s)),
    };
  })

  // Delete Owner Draft Submission (strictly owner-only and DRAFT-only)
  .delete('/:id', async ({ params, currentUser, set }) => {
    if (!currentUser) {
      set.status = 401;
      return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)' };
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
  })

  // Get Single Submission by ID (with PDPA masking for public lookup)
  .get('/:id', async ({ params, currentUser, set }) => {
    const found = await prisma.submission.findUnique({
      where: { id: params.id },
      include: submissionRelationsInclude,
    });

    if (!found) {
      set.status = 404;
      return { success: false, message: 'ไม่พบผลงานที่ระบุ' };
    }

    const isOwnerOrAdmin = Boolean(
      currentUser &&
        (currentUser.id === found.userId ||
          currentUser.role === Role.ADMIN ||
          currentUser.role === Role.JUDGE)
    );

    return {
      success: true,
      data: formatDossierResponse(found, isOwnerOrAdmin),
    };
  });
