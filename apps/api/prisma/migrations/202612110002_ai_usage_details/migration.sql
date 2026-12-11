-- Additive accounting metadata; existing usage and reservations stay intact.
ALTER TABLE "AiCall" ADD COLUMN "durationMs" INTEGER,
                     ADD COLUMN "usageDetails" JSONB;
ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_duration_nonnegative"
  CHECK ("durationMs" IS NULL OR "durationMs" >= 0);
