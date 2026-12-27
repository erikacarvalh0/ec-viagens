import { OPEN_STATUSES } from "@/features/payments/status";
import { brazilDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

/**
 * Reminder days due on `date` ("YYYY-MM-DD"). On a month's last day, the
 * reminders set for the days it lacks are due too (day 31 in November → 30th).
 */
export function reminderDaysFor(date: string): number[] {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day < lastDay ? [day] : Array.from({ length: 32 - day }, (_, index) => day + index);
}

/**
 * Queues today's monthly e-mail reminders: one per open charge whose
 * reminder day is today, unless the participant stopped them or does not
 * allow e-mail reminders. A paid charge is no longer open, so its reminders
 * stop by themselves. Safe to run twice: a charge gets one reminder per day.
 * A charge without a payment link gets no reminder (the e-mail is the link);
 * those are returned in `withoutLink`, so the cron run records them.
 */
export async function scheduleMonthlyReminders(now = new Date()) {
  if (process.env.EMAIL_REMINDERS_ENABLED !== "true") {
    // Queuing while sending is off would deliver a backlog of old reminders later.
    return { scheduled: 0, disabled: true };
  }

  const today = brazilDate(now);
  // Brazil has had no daylight saving time since 2019.
  const startOfToday = new Date(`${today}T00:00:00-03:00`);
  // 12:00 in Brazil, like reminders scheduled by admins, so the two never double up.
  const scheduledFor = new Date(`${today}T15:00:00Z`);

  const charges = await prisma.charge.findMany({
    where: {
      status: { in: [...OPEN_STATUSES] },
      reminderDay: { in: reminderDaysFor(today) },
      remindersStoppedAt: null,
      // The participant just got the link on the day they were added to the plan.
      createdAt: { lt: startOfToday },
      plan: { trip: { archivedAt: null } },
      member: { user: { paymentReminderConsentAt: { not: null } } },
    },
    select: { id: true, paymentUrl: true, member: { select: { user: { select: { email: true } } } } },
  });

  const withoutLink = charges.filter((charge) => !charge.paymentUrl).map((charge) => charge.id);
  const data = charges.filter((charge) => charge.paymentUrl).map((charge) => ({
    recipient: charge.member.user.email,
    kind: "PAYMENT_REMINDER" as const,
    referenceId: charge.id,
    scheduledFor,
    status: "PENDING" as const,
  }));
  if (!data.length) return { scheduled: 0, withoutLink };

  const { count } = await prisma.notification.createMany({ data, skipDuplicates: true });
  return { scheduled: count, withoutLink };
}
