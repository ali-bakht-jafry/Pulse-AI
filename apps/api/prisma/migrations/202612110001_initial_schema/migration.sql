-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RunState" AS ENUM ('running', 'completed', 'uncertain');

-- CreateEnum
CREATE TYPE "BodyKind" AS ENUM ('json', 'text', 'empty');

-- CreateEnum
CREATE TYPE "IncidentSeverity" AS ENUM ('warning', 'critical');

-- CreateEnum
CREATE TYPE "EnrichmentState" AS ENUM ('pending', 'completed', 'fallback');

-- CreateEnum
CREATE TYPE "AiPurpose" AS ENUM ('intent', 'answer', 'incident', 'payload');

-- CreateEnum
CREATE TYPE "AiState" AS ENUM ('reserved', 'succeeded', 'failed', 'uncertain');

-- CreateTable
CREATE TABLE "MonitoringRun" (
    "id" UUID NOT NULL,
    "slotStart" TIMESTAMPTZ(3) NOT NULL,
    "state" "RunState" NOT NULL DEFAULT 'running',
    "leaseToken" UUID NOT NULL,
    "leaseExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "MonitoringRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonitoringRecord" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "requestedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL,
    "endpoint" VARCHAR(512) NOT NULL,
    "method" VARCHAR(8) NOT NULL,
    "latencyMs" DOUBLE PRECISION NOT NULL,
    "statusCode" INTEGER,
    "success" BOOLEAN NOT NULL,
    "requestPayload" JSONB NOT NULL,
    "bodyKind" "BodyKind" NOT NULL,
    "responseBody" JSONB,
    "contentType" VARCHAR(128),
    "responseBytes" INTEGER,
    "bodyTruncated" BOOLEAN NOT NULL DEFAULT false,
    "errorCode" VARCHAR(64),
    "errorMessage" VARCHAR(256),

    CONSTRAINT "MonitoringRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incident" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "detectedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "severity" "IncidentSeverity" NOT NULL,
    "baselineMs" DOUBLE PRECISION NOT NULL,
    "observedMs" DOUBLE PRECISION NOT NULL,
    "baselineSamples" INTEGER NOT NULL,
    "baselineStart" TIMESTAMPTZ(3) NOT NULL,
    "baselineEnd" TIMESTAMPTZ(3) NOT NULL,
    "description" TEXT NOT NULL,
    "hypotheses" JSONB NOT NULL DEFAULT '[]',
    "recommendations" JSONB NOT NULL DEFAULT '[]',
    "enrichmentState" "EnrichmentState" NOT NULL DEFAULT 'pending',
    "model" VARCHAR(128),

    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiCall" (
    "id" UUID NOT NULL,
    "reservedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "purpose" "AiPurpose" NOT NULL,
    "model" VARCHAR(128) NOT NULL,
    "state" "AiState" NOT NULL DEFAULT 'reserved',
    "estimatedInputTokens" INTEGER NOT NULL,
    "maxOutputTokens" INTEGER NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "estimatedEquivalentCost" DECIMAL(18,8),
    "errorCode" VARCHAR(64),
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AiCall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonitoringRun_slotStart_key" ON "MonitoringRun"("slotStart");

-- CreateIndex
CREATE INDEX "MonitoringRun_state_leaseExpiresAt_idx" ON "MonitoringRun"("state", "leaseExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "MonitoringRecord_runId_key" ON "MonitoringRecord"("runId");

-- CreateIndex
CREATE INDEX "MonitoringRecord_requestedAt_id_idx" ON "MonitoringRecord"("requestedAt", "id");

-- CreateIndex
CREATE INDEX "MonitoringRecord_endpoint_success_requestedAt_idx" ON "MonitoringRecord"("endpoint", "success", "requestedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_recordId_key" ON "Incident"("recordId");

-- CreateIndex
CREATE INDEX "Incident_detectedAt_id_idx" ON "Incident"("detectedAt", "id");

-- CreateIndex
CREATE INDEX "AiCall_reservedAt_idx" ON "AiCall"("reservedAt");

-- AddForeignKey
ALTER TABLE "MonitoringRecord" ADD CONSTRAINT "MonitoringRecord_runId_fkey" FOREIGN KEY ("runId") REFERENCES "MonitoringRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "MonitoringRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reviewed domain checks: additive only; Prisma schema cannot express CHECK constraints.
ALTER TABLE "MonitoringRun" ADD CONSTRAINT "MonitoringRun_completion_check"
  CHECK (("state" = 'running' AND "completedAt" IS NULL) OR ("state" <> 'running' AND "completedAt" IS NOT NULL));
ALTER TABLE "MonitoringRun" ADD CONSTRAINT "MonitoringRun_slot_check"
  CHECK (EXTRACT(EPOCH FROM "slotStart") % 300 = 0);
ALTER TABLE "MonitoringRecord" ADD CONSTRAINT "MonitoringRecord_metrics_check"
  CHECK ("latencyMs" >= 0 AND "latencyMs" < 'Infinity'::float8 AND ("responseBytes" IS NULL OR "responseBytes" >= 0) AND "completedAt" >= "requestedAt");
ALTER TABLE "MonitoringRecord" ADD CONSTRAINT "MonitoringRecord_status_check"
  CHECK (("statusCode" IS NULL OR "statusCode" BETWEEN 100 AND 599) AND "success" = COALESCE("statusCode" BETWEEN 200 AND 299, FALSE));
ALTER TABLE "MonitoringRecord" ADD CONSTRAINT "MonitoringRecord_body_check"
  CHECK (("bodyKind" = 'empty' AND "responseBody" IS NULL) OR ("bodyKind" <> 'empty' AND "responseBody" IS NOT NULL));
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_baseline_check"
  CHECK ("baselineMs" > 0 AND "baselineMs" < 'Infinity'::float8 AND "observedMs" >= 0 AND "observedMs" < 'Infinity'::float8 AND "baselineSamples" >= 12 AND "baselineEnd" >= "baselineStart");
ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_usage_check"
  CHECK ("estimatedInputTokens" >= 0 AND "maxOutputTokens" > 0 AND ("inputTokens" IS NULL OR "inputTokens" >= 0) AND ("outputTokens" IS NULL OR "outputTokens" >= 0) AND ("estimatedEquivalentCost" IS NULL OR "estimatedEquivalentCost" >= 0));

