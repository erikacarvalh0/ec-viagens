import { randomUUID, timingSafeEqual } from "node:crypto";

import { recordCronRun } from "@/features/notifications/cron-runs";
import { dispatchDuePaymentReminders } from "@/features/notifications/dispatch";
import { scheduleMonthlyReminders } from "@/features/notifications/monthly";
import { countRemindersToReview } from "@/features/notifications/stale";
import { alertOperator } from "@/lib/operator-alert";

export const runtime = "nodejs";
// Called once a day (vercel.json): queues the day's monthly reminders, then sends what is due.
export const maxDuration = 60;

const JOB = "payment-reminders";

export async function GET(request: Request) {
  const requestId = randomUUID();
  const startedAt = new Date();
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return Response.json({ error: "Cron is not configured." }, { status: 503 });
  }

  const provided = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  // Each run is stored in CronRun: the host keeps its logs only briefly.
  let scheduled = 0;
  let chargesWithoutLink: string[] = [];
  try {
    const monthly = await scheduleMonthlyReminders();
    scheduled = monthly.scheduled;
    chargesWithoutLink = monthly.withoutLink ?? [];
    if (chargesWithoutLink.length) {
      // Charge IDs only: enough for an admin to find them, nothing personal.
      console.warn(JSON.stringify({ event: "reminder_skipped_without_link", requestId, chargeIds: chargesWithoutLink }));
      alertOperator({ event: "reminder_skipped_without_link", detail: `total: ${chargesWithoutLink.length}` });
    }
    const result = await dispatchDuePaymentReminders();
    const toReview = await countRemindersToReview();
    if (toReview) alertOperator({ event: "reminder_review_required", detail: `total: ${toReview}` });
    await recordCronRun({
      job: JOB,
      requestId,
      startedAt,
      status: "SUCCEEDED",
      disabled: Boolean(result.disabled),
      scheduled,
      sent: result.processed,
      chargesWithoutLink,
    });
    return Response.json({ scheduled, ...result, withoutLink: chargesWithoutLink.length });
  } catch (error) {
    console.warn(JSON.stringify({ event: "reminder_processing_failed", requestId, status: 500, durationMs: Date.now() - startedAt.getTime() }));
    alertOperator({ event: "reminder_processing_failed" });
    await recordCronRun({ job: JOB, requestId, startedAt, status: "FAILED", scheduled, chargesWithoutLink, error });
    return Response.json({ error: "Reminder processing failed." }, { status: 500, headers: { "X-Request-Id": requestId } });
  }
}
