import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  updateMany: vi.fn(),
  update: vi.fn(),
  findUnique: vi.fn(),
  send: vi.fn(),
  stale: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    notification: {
      findMany: mocks.findMany,
      updateMany: mocks.updateMany,
      update: mocks.update,
    },
    charge: { findUnique: mocks.findUnique },
  },
}));
vi.mock("./email", () => ({
  sendPaymentReminderEmail: mocks.send,
}));

vi.mock("./stale", () => ({ markStaleProcessingForReview: mocks.stale }));

import { dispatchDuePaymentReminders } from "./dispatch";

const notification = {
  id: "notification-1",
  referenceId: "charge-1",
  recipient: "ana@example.test",
};
const charge = {
  status: "PENDING",
  paymentUrl: "https://sandbox.asaas.com/i/test",
  plan: { name: "Pacote", trip: { name: "Chapada", slug: "chapada" } },
  member: {
    user: {
      name: "Ana",
      email: "ana@example.test",
      paymentReminderConsentAt: new Date("2026-11-15"),
    },
  },
};

beforeEach(() => {
  vi.stubEnv("EMAIL_REMINDERS_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://viagens.example/");
  mocks.findMany.mockResolvedValue([notification]);
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.findUnique.mockResolvedValue(charge);
  mocks.update.mockResolvedValue({});
  mocks.send.mockResolvedValue("email-1");
});
afterEach(() => vi.unstubAllEnvs());

describe("payment reminder dispatcher", () => {
  it("stays disabled unless explicitly enabled", async () => {
    vi.stubEnv("EMAIL_REMINDERS_ENABLED", "false");
    expect(await dispatchDuePaymentReminders()).toEqual({
      processed: 0,
      disabled: true,
    });
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("claims and sends eligible reminders", async () => {
    expect(await dispatchDuePaymentReminders()).toEqual({ processed: 1 });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "notification-1", status: "PENDING" },
      data: { status: "PROCESSING", processingStartedAt: expect.any(Date) },
    });
    expect(mocks.send).toHaveBeenCalledWith({
      to: "ana@example.test",
      name: "Ana",
      tripName: "Chapada",
      planName: "Pacote",
      paymentUrl: "https://sandbox.asaas.com/i/test",
      manageUrl: "https://viagens.example/trips/chapada/payments",
    }, "payment-reminder/notification-1");
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notification-1" },
      data: expect.objectContaining({
        status: "SENT",
        providerMessageId: "email-1",
      }),
    });
  });

  it("cancels a reminder addressed to an e-mail the participant no longer uses", async () => {
    mocks.findUnique.mockResolvedValue({
      ...charge,
      member: { user: { ...charge.member.user, email: "ana.nova@example.test" } },
    });
    await dispatchDuePaymentReminders();
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "notification-1" }, data: { status: "CANCELLED" } });
  });

  it("does not send when consent was withdrawn", async () => {
    mocks.findUnique.mockResolvedValue({
      ...charge,
      member: {
        user: { ...charge.member.user, paymentReminderConsentAt: null },
      },
    });
    expect(await dispatchDuePaymentReminders()).toEqual({ processed: 0 });
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notification-1" },
      data: { status: "CANCELLED" },
    });
  });

  it("does not send already paid charges", async () => {
    mocks.findUnique.mockResolvedValue({ ...charge, status: "PAID" });
    await dispatchDuePaymentReminders();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("cancels a reminder whose participant stopped the reminders", async () => {
    mocks.findUnique.mockResolvedValue({ ...charge, remindersStoppedAt: new Date("2026-11-20") });
    await dispatchDuePaymentReminders();
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "notification-1" }, data: { status: "CANCELLED" } });
  });

  it("never sends a reminder claimed by another worker", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    await dispatchDuePaymentReminders();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("sends only once when two dispatch workers claim the same reminder", async () => {
    let claimed = false;
    mocks.updateMany.mockImplementation(async () => {
      if (claimed) return { count: 0 };
      claimed = true;
      return { count: 1 };
    });
    const results = await Promise.all([
      dispatchDuePaymentReminders(),
      dispatchDuePaymentReminders(),
    ]);
    expect(results.map((result) => result.processed).sort()).toEqual([0, 1]);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("never automatically retries an uncertain timeout on the next run", async () => {
    mocks.send.mockRejectedValueOnce(new Error("provider timeout"));
    expect(await dispatchDuePaymentReminders()).toEqual({ processed: 0 });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notification-1" },
      data: { status: "REVIEW_REQUIRED" },
    });
    mocks.findMany.mockResolvedValueOnce([]);
    expect(await dispatchDuePaymentReminders()).toEqual({ processed: 0 });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("flags uncertain provider outcomes for review", async () => {
    mocks.send.mockRejectedValue(new Error("timeout"));
    await dispatchDuePaymentReminders();
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notification-1" },
      data: { status: "REVIEW_REQUIRED" },
    });
  });
});
