import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { scheduleMonthlyReminders } from "@/features/notifications/monthly";
import { prisma } from "@/lib/prisma";

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== "1")("monthly payment reminders", () => {
  const suffix = randomUUID();
  const phoneSuffix = String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
  // 09:00 on November 30th in Brazil: reminders set for the 30th and 31st are due.
  const now = new Date("2026-11-30T12:00:00Z");
  const addedLastMonth = new Date("2026-10-30T15:00:00Z");
  let tripId = "";
  const userIds: string[] = [];
  const chargeIds: Record<string, string> = {};

  beforeAll(async () => {
    vi.stubEnv("WHATSAPP_REMINDERS_ENABLED", "true");
    const trip = await prisma.trip.create({ data: { name: "Reminder integration", slug: `reminder-integration-${suffix}` } });
    tripId = trip.id;
    const plan = await prisma.paymentPlan.create({ data: { tripId, name: "Pacote", amountCents: 30000 } });

    async function participant(key: string, user: { whatsapp?: string | null; consent?: boolean } = {}) {
      const created = await prisma.user.create({ data: {
        name: key,
        email: `${key}-${suffix}@example.test`,
        googleSubject: `google-${key}-${suffix}`,
        // WhatsApp numbers are unique per user.
        whatsapp: user.whatsapp === undefined ? `55119${String(userIds.length).padStart(4, "0")}${phoneSuffix}` : user.whatsapp,
        paymentReminderConsentAt: user.consent === false ? null : new Date("2026-10-01"),
      } });
      userIds.push(created.id);
      return prisma.tripMember.create({ data: { tripId, userId: created.id } });
    }

    async function charge(key: string, data: Partial<{ reminderDay: number; status: "PENDING" | "OVERDUE" | "PAID"; remindersStoppedAt: Date; createdAt: Date }> = {}, user?: Parameters<typeof participant>[1]) {
      const member = await participant(key, user);
      const created = await prisma.charge.create({ data: {
        paymentPlanId: plan.id,
        memberId: member.id,
        amountCents: 30000,
        dueAt: new Date("2026-12-10T12:00:00Z"),
        paymentUrl: `https://sandbox.asaas.com/i/${key}`,
        reminderDay: 30,
        createdAt: addedLastMonth,
        ...data,
      } });
      chargeIds[key] = created.id;
    }

    await charge("due");
    await charge("overdue31", { status: "OVERDUE", reminderDay: 31 });
    await charge("otherDay", { reminderDay: 15 });
    await charge("paid", { status: "PAID" });
    await charge("stopped", { remindersStoppedAt: new Date("2026-11-20") });
    await charge("addedToday", { createdAt: new Date("2026-11-30T10:00:00Z") });
    await charge("noConsent", {}, { consent: false });
    await charge("noWhatsapp", {}, { whatsapp: null });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await prisma.notification.deleteMany({ where: { referenceId: { in: Object.values(chargeIds) } } });
    if (tripId) {
      await prisma.paymentPlan.deleteMany({ where: { tripId } });
      await prisma.trip.delete({ where: { id: tripId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("queues one reminder per open charge due today, once, and skips the rest", async () => {
    await expect(scheduleMonthlyReminders(now)).resolves.toEqual({ scheduled: 2 });
    // A second run the same day (e.g. a retried cron) adds nothing.
    await expect(scheduleMonthlyReminders(now)).resolves.toEqual({ scheduled: 0 });

    const queued = await prisma.notification.findMany({
      where: { referenceId: { in: Object.values(chargeIds) } },
      select: { referenceId: true, scheduledFor: true, status: true },
      orderBy: { referenceId: "asc" },
    });
    expect(queued).toEqual([chargeIds.due, chargeIds.overdue31].sort().map((referenceId) => ({
      referenceId,
      scheduledFor: new Date("2026-11-30T15:00:00Z"),
      status: "PENDING",
    })));
  });
});
