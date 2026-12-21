-- Opportunity Scout v2: judge eligibility for the user's passport, keep only fully funded finds where asked,
-- rule out words, rotate sections in the background; each find records its funding, eligibility and details.
-- Additive only (defaults fill existing rows).
ALTER TABLE "ScoutProfile"
  ADD COLUMN "nationality" TEXT NOT NULL DEFAULT 'Nigerian',
  ADD COLUMN "fundedOnly" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "exclude" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "sectionCursor" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Opportunity"
  ADD COLUMN "funding" TEXT,
  ADD COLUMN "eligible" TEXT,
  ADD COLUMN "details" JSONB;

ALTER TABLE "ScoutProfile" ALTER COLUMN "types" SET DEFAULT 'school,event,scholarship,fellowship,job,internship,grant,competition';
