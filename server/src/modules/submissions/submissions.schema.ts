import { t } from 'elysia';
import { AwardTier, RoundStatus, SubmissionStatus } from '@prisma/client';

const memberObjectSchema = t.Object({
  fullName: t.String({ minLength: 1, maxLength: 200 }),
  role: t.Optional(t.String({ maxLength: 100 })),
  memberStatus: t.Optional(t.String({ maxLength: 50 })),
  idCard: t.Optional(t.String({ maxLength: 50 })),
});

const coordinatorObjectSchema = t.Object({
  name: t.Optional(t.String({ maxLength: 200 })),
  idCard: t.Optional(t.String({ maxLength: 50 })),
  phone: t.Optional(t.String({ maxLength: 50 })),
  email: t.Optional(t.String({ maxLength: 200 })),
});

const filesObjectSchema = t.Object({
  proposalPdfUrl: t.Optional(t.String({ maxLength: 1000 })),
  videoUrl: t.Optional(t.String({ maxLength: 1000 })),
  posterUrl: t.Optional(t.String({ maxLength: 1000 })),
  imageUrl: t.Optional(t.String({ maxLength: 1000 })),
  presentationUrl: t.Optional(t.String({ maxLength: 1000 })),
});

export const submissionPayloadSchema = t.Object({
  id: t.Optional(t.String({ maxLength: 100 })),
  userId: t.Optional(t.String({ maxLength: 100 })),
  titleTh: t.String({ minLength: 3, maxLength: 500 }),
  titleEn: t.Optional(t.String({ maxLength: 500 })),
  category: t.String({ minLength: 1, maxLength: 200 }), // category code or id
  educationLevel: t.String({ minLength: 1, maxLength: 200 }), // level code or id
  year: t.Optional(t.Union([t.Number(), t.String({ maxLength: 10 })])),
  teamName: t.Optional(t.String({ maxLength: 300 })),
  affiliation: t.Optional(t.String({ maxLength: 500 })),
  institution: t.Optional(t.String({ maxLength: 500 })),
  advisorName: t.Optional(t.String({ maxLength: 200 })),
  advisorAffiliation: t.Optional(t.String({ maxLength: 500 })),
  advisorPhone: t.Optional(t.String({ maxLength: 50 })),
  advisorEmail: t.Optional(t.String({ maxLength: 200 })),
  members: t.Optional(
    t.Union([
      t.Array(t.String({ maxLength: 200 }), { maxItems: 20 }),
      t.Array(memberObjectSchema, { maxItems: 20 }),
      t.String({ maxLength: 2000 }),
    ])
  ),
  primaryCoordinator: t.Optional(coordinatorObjectSchema),
  secondaryCoordinator: t.Optional(coordinatorObjectSchema),
  files: t.Optional(filesObjectSchema),
  authorName: t.Optional(t.String({ maxLength: 200 })),
  abstractTh: t.Optional(t.String({ maxLength: 10000 })),
  abstractEn: t.Optional(t.String({ maxLength: 10000 })),
  proposalPdfUrl: t.Optional(t.String({ maxLength: 1000 })),
  coverImage: t.Optional(t.String({ maxLength: 1000 })),
  videoUrl: t.Optional(t.String({ maxLength: 1000 })),
  posterUrl: t.Optional(t.String({ maxLength: 1000 })),
  presentationUrl: t.Optional(t.String({ maxLength: 1000 })),
  documentUrl: t.Optional(t.String({ maxLength: 1000 })),
  round1Status: t.Optional(t.String({ maxLength: 50 })),
  round2Status: t.Optional(t.String({ maxLength: 50 })),
  round3Status: t.Optional(t.String({ maxLength: 50 })),
  round3Result: t.Optional(t.String({ maxLength: 300 })),
  developmentStatus: t.Optional(t.String({ maxLength: 50 })),
  developmentNote: t.Optional(t.String({ maxLength: 5000 })),
  priorAwardStatus: t.Optional(t.String({ maxLength: 50 })),
  priorAwardDetail: t.Optional(t.String({ maxLength: 5000 })),
  prototypeStage: t.Optional(t.String({ maxLength: 50 })),
  targetUsers: t.Optional(t.Array(t.String({ maxLength: 100 }), { maxItems: 20 })),
  targetUsersOther: t.Optional(t.String({ maxLength: 500 })),
  ipStatus: t.Optional(t.String({ maxLength: 50 })),
  ipType: t.Optional(t.String({ maxLength: 50 })),
  ipApplicationNo: t.Optional(t.String({ maxLength: 100 })),
  ipFilingDate: t.Optional(t.String({ maxLength: 100 })),
  hasPrototypeConfirmed: t.Optional(t.Boolean()),
  ipOriginalityConfirmed: t.Optional(t.Boolean()),
  publicationConsentConfirmed: t.Optional(t.Boolean()),
  isDraft: t.Optional(t.Boolean()),
});

export const reassignCategorySchema = t.Object({
  category: t.String({ minLength: 1, maxLength: 200 }),
  forceClearEvaluations: t.Optional(t.Boolean()),
});

export const updateArtifactsSchema = t.Object({
  proposalPdfUrl: t.Optional(t.String({ maxLength: 1000 })),
  videoUrl: t.Optional(t.String({ maxLength: 1000 })),
  posterUrl: t.Optional(t.String({ maxLength: 1000 })),
  imageUrl: t.Optional(t.String({ maxLength: 1000 })),
  coverImage: t.Optional(t.String({ maxLength: 1000 })),
  presentationUrl: t.Optional(t.String({ maxLength: 1000 })),
  documentUrl: t.Optional(t.String({ maxLength: 1000 })),
});

export const updateStatusSchema = t.Object({
  status: t.Optional(t.Enum(SubmissionStatus)),
  round1Status: t.Optional(t.Enum(RoundStatus)),
  round2Status: t.Optional(t.Enum(RoundStatus)),
  round3Status: t.Optional(t.Enum(RoundStatus)),
  round3Result: t.Optional(t.String({ maxLength: 300 })),
  feedback: t.Optional(t.String({ maxLength: 2000 })),
  awardTier: t.Optional(t.Enum(AwardTier)),
  awardNameTh: t.Optional(t.String({ maxLength: 300 })),
  awardNameEn: t.Optional(t.String({ maxLength: 300 })),
  awardBadgeText: t.Optional(t.String({ maxLength: 300 })),
  prizeDetails: t.Optional(t.String({ maxLength: 2000 })),
});

export const bulkStatusSchema = t.Object({
  submissionIds: t.Array(t.String({ minLength: 1, maxLength: 100 }), {
    minItems: 1,
    maxItems: 200,
  }),
  status: t.Enum(SubmissionStatus),
  feedback: t.Optional(t.String({ maxLength: 2000 })),
});
