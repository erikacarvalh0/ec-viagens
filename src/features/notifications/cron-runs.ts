import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type CronRunInput = {
  job: string;
  requestId: string;
  startedAt: Date;
  status: "SUCCEEDED" | "FAILED";
  disabled?: boolean;
  scheduled?: number;
  sent?: number;
  chargesWithoutLink?: string[];
  error?: unknown;
};

/** The error's class and Prisma code only: messages can carry e-mails or query data. */
export function errorKind(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return `${error.name} ${error.code}`;
  return error instanceof Error ? error.name : typeof error;
}

/**
 * Stores one execution of a scheduled job. Never throws: failing to record a
 * run must not fail the run itself, so the failure is only logged.
 */
export async function recordCronRun({ error, ...run }: CronRunInput) {
  try {
    await prisma.cronRun.create({
      data: {
        ...run,
        finishedAt: new Date(),
        error: error === undefined ? null : errorKind(error),
      },
    });
  } catch (recordError) {
    console.warn(JSON.stringify({
      event: "cron_run_not_recorded",
      job: run.job,
      requestId: run.requestId,
      error: errorKind(recordError),
    }));
  }
}
