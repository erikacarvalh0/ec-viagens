import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), createMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { charge: { findMany: mocks.findMany }, notification: { createMany: mocks.createMany } },
}));

import { reminderDaysFor, scheduleMonthlyReminders } from "./monthly";

const charge = (id: string, email: string, paymentUrl: string | null = `https://asaas.test/${id}`) => ({ id, paymentUrl, member: { user: { email } } });

describe("monthly reminder days", () => {
  it.each([
    ["2026-11-15", [15]],
    ["2026-11-30", [30, 31]],
    ["2026-12-30", [30]],
    ["2026-12-31", [31]],
    ["2027-02-28", [28, 29, 30, 31]],
    ["2028-02-28", [28]],
    ["2028-02-29", [29, 30, 31]],
  ])("on %s, reminders set for days %j are due", (date, days) => {
    expect(reminderDaysFor(date)).toEqual(days);
  });
});

describe("scheduling monthly reminders", () => {
  beforeEach(() => {
    vi.stubEnv("EMAIL_REMINDERS_ENABLED", "true");
    mocks.findMany.mockReset().mockResolvedValue([]);
    mocks.createMany.mockReset().mockImplementation(async ({ data }) => ({ count: data.length }));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("queues nothing while e-mail sending is off", async () => {
    vi.stubEnv("EMAIL_REMINDERS_ENABLED", "false");

    await expect(scheduleMonthlyReminders()).resolves.toEqual({ scheduled: 0, disabled: true });
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("queues one reminder at noon in Brazil for each open charge due today", async () => {
    mocks.findMany.mockResolvedValue([charge("charge-1", "ana@example.test"), charge("charge-2", "bia@example.test")]);

    // 22:30 on the 30th in Brazil (already December 1st in UTC).
    const result = await scheduleMonthlyReminders(new Date("2026-12-01T01:30:00Z"));

    expect(result).toEqual({ scheduled: 2, withoutLink: [] });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        status: { in: ["PENDING", "OVERDUE"] },
        reminderDay: { in: [30, 31] },
        remindersStoppedAt: null,
        createdAt: { lt: new Date("2026-11-30T03:00:00Z") },
        plan: { trip: { archivedAt: null } },
        member: { user: { paymentReminderConsentAt: { not: null } } },
      },
    }));
    expect(mocks.createMany).toHaveBeenCalledWith({
      data: ["charge-1", "charge-2"].map((referenceId, index) => ({
        recipient: ["ana@example.test", "bia@example.test"][index],
        kind: "PAYMENT_REMINDER",
        referenceId,
        scheduledFor: new Date("2026-11-30T15:00:00Z"),
        status: "PENDING",
      })),
      skipDuplicates: true,
    });
  });

  it("leaves out charges without a payment link and reports them", async () => {
    mocks.findMany.mockResolvedValue([charge("charge-1", "ana@example.test"), charge("charge-2", "bia@example.test", null)]);

    const result = await scheduleMonthlyReminders(new Date("2026-12-09T15:00:00Z"));

    expect(result).toEqual({ scheduled: 1, withoutLink: ["charge-2"] });
    expect(mocks.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({ referenceId: "charge-1" })],
    }));
  });

  it("reports charges without a link even when nothing is queued", async () => {
    mocks.findMany.mockResolvedValue([charge("charge-2", "bia@example.test", null)]);

    await expect(scheduleMonthlyReminders(new Date("2026-12-09T15:00:00Z"))).resolves.toEqual({ scheduled: 0, withoutLink: ["charge-2"] });
    expect(mocks.createMany).not.toHaveBeenCalled();
  });

  it("does not write when no charge is due", async () => {
    await expect(scheduleMonthlyReminders(new Date("2026-11-15T15:00:00Z"))).resolves.toEqual({ scheduled: 0, withoutLink: [] });
    expect(mocks.createMany).not.toHaveBeenCalled();
  });
});
