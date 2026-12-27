import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isOpenStatus } from "@/features/payments/status";

import { sendPaymentReminderEmail } from "./email";
import { markStaleProcessingForReview } from "./stale";

/** The trip's payments page, where the participant changes or stops the reminder. */
function paymentsPageUrl(tripSlug: string) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  return baseUrl ? `${baseUrl}/trips/${tripSlug}/payments` : undefined;
}

export async function dispatchDuePaymentReminders() {
  if (process.env.EMAIL_REMINDERS_ENABLED !== "true") {
    return { processed: 0, disabled: true };
  }

  const now = new Date();
  await markStaleProcessingForReview(now);
  const due = await prisma.notification.findMany({
    where: {
      kind: "PAYMENT_REMINDER",
      status: "PENDING",
      scheduledFor: { lte: now },
    },
    orderBy: { scheduledFor: "asc" },
    // The cron runs once a day, so a day's monthly reminders go out in one run.
    take: 50,
  });

  let processed = 0;

  for (const notification of due) {
    // Claim before contacting the provider. Never automatically retry a
    // claimed item: a timeout can occur after Resend accepted the message.
    const claim = await prisma.notification.updateMany({
      where: { id: notification.id, status: "PENDING" },
      data: { status: "PROCESSING", processingStartedAt: new Date() },
    });

    if (claim.count !== 1) {
      continue;
    }

    try {
      const charge = await prisma.charge.findUnique({
        where: { id: notification.referenceId },
        include: {
          member: { include: { user: true } },
          plan: { select: { name: true, trip: { select: { name: true, slug: true } } } },
        },
      });

      const user = charge?.member.user;
      if (
        !charge ||
        !isOpenStatus(charge.status) ||
        !charge.paymentUrl ||
        charge.remindersStoppedAt ||
        !user?.paymentReminderConsentAt ||
        user.email !== notification.recipient
      ) {
        await prisma.notification.update({
          where: { id: notification.id },
          data: { status: "CANCELLED" },
        });
        continue;
      }

      const messageId = await sendPaymentReminderEmail({
        to: user.email,
        name: user.name,
        tripName: charge.plan.trip.name,
        planName: charge.plan.name,
        paymentUrl: charge.paymentUrl,
        manageUrl: paymentsPageUrl(charge.plan.trip.slug),
      }, `payment-reminder/${notification.id}`);

      await prisma.notification.update({
        where: { id: notification.id },
        data: {
          status: "SENT",
          sentAt: new Date(),
          providerMessageId: messageId,
        },
      });
      processed++;
    } catch (error) {
      logUnexpectedError("notifications.dispatchDuePaymentReminders", error);
      // Unknown delivery outcome. Require manual reconciliation before retry.
      await prisma.notification.update({
        where: { id: notification.id },
        data: { status: "REVIEW_REQUIRED" },
      });
    }
  }

  return { processed };
}
