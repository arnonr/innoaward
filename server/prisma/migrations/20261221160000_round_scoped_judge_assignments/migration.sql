DO $$ BEGIN
  CREATE TYPE "EvaluationRound" AS ENUM ('ROUND_1', 'ROUND_2', 'ROUND_3');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "judge_category_assignments" (
  "id" TEXT NOT NULL,
  "competitionYearId" TEXT NOT NULL,
  "judgeId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "round" "EvaluationRound" NOT NULL DEFAULT 'ROUND_1',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "judge_category_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "judge_category_assignments_competitionYearId_fkey" FOREIGN KEY ("competitionYearId") REFERENCES "competition_years"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "judge_category_assignments_judgeId_fkey" FOREIGN KEY ("judgeId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "judge_category_assignments_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "judge_category_assignments"
ADD COLUMN IF NOT EXISTS "round" "EvaluationRound" NOT NULL DEFAULT 'ROUND_1';

-- PostgreSQL truncates identifiers to 63 characters; these are the exact names Prisma generates.
DROP INDEX IF EXISTS "judge_category_assignments_competitionYearId_judgeId_catego_key";
DROP INDEX IF EXISTS "judge_category_assignments_competitionYearId_categoryId_idx";

CREATE UNIQUE INDEX "judge_category_assignments_competitionYearId_judgeId_catego_key"
ON "judge_category_assignments"("competitionYearId", "judgeId", "categoryId", "round");

CREATE INDEX IF NOT EXISTS "judge_category_assignments_competitionYearId_judgeId_idx"
ON "judge_category_assignments"("competitionYearId", "judgeId");

CREATE INDEX IF NOT EXISTS "judge_category_assignments_competitionYearId_categoryId_rou_idx"
ON "judge_category_assignments"("competitionYearId", "categoryId", "round");
