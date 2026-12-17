-- Record each execution of a scheduled job (the payment reminder cron).
CREATE TYPE "CronRunStatus" AS ENUM ('SUCCEEDED', 'FAILED');

CREATE TABLE "CronRun" (
    "id" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL,
    "status" "CronRunStatus" NOT NULL,
    "disabled" BOOLEAN NOT NULL DEFAULT false,
    "scheduled" INTEGER NOT NULL DEFAULT 0,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "chargesWithoutLink" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "error" TEXT,

    CONSTRAINT "CronRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CronRun_job_startedAt_idx" ON "CronRun"("job", "startedAt");
