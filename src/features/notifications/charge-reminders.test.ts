import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateCharges: vi.fn(),
  updateNotifications: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ requireUserId: async () => "user-ana" }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    charge: { updateMany: mocks.updateCharges },
    notification: { updateMany: mocks.updateNotifications },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { setChargeReminderDay, setChargeRemindersStopped } from "./charge-reminders";

describe("participant reminder settings", () => {
  beforeEach(() => {
    mocks.updateCharges.mockReset().mockResolvedValue({ count: 1 });
    mocks.updateNotifications.mockReset().mockResolvedValue({ count: 1 });
    mocks.revalidatePath.mockReset();
  });

  it("changes the reminder day of the participant's own charge", async () => {
    await expect(setChargeReminderDay("charge-1", 31)).resolves.toEqual({ error: "", success: true });

    expect(mocks.updateCharges).toHaveBeenCalledWith({
      where: { id: "charge-1", member: { userId: "user-ana" } },
      data: { reminderDay: 31 },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/payments", "page");
  });

  it.each([0, 32, 1.5, Number.NaN])("rejects day %s", async (day) => {
    await expect(setChargeReminderDay("charge-1", day)).resolves.toEqual({ error: "Escolha um dia entre 1 e 31." });
    expect(mocks.updateCharges).not.toHaveBeenCalled();
  });

  it("does not touch someone else's charge", async () => {
    mocks.updateCharges.mockResolvedValue({ count: 0 });

    await expect(setChargeReminderDay("charge-2", 10)).resolves.toEqual({ error: "Cobrança não encontrada." });
    await expect(setChargeRemindersStopped("charge-2", true)).resolves.toEqual({ error: "Cobrança não encontrada." });
    expect(mocks.updateNotifications).not.toHaveBeenCalled();
  });

  it("stops the reminders and cancels any that are queued", async () => {
    await expect(setChargeRemindersStopped("charge-1", true)).resolves.toEqual({ error: "", success: true });

    expect(mocks.updateCharges).toHaveBeenCalledWith({
      where: { id: "charge-1", member: { userId: "user-ana" } },
      data: { remindersStoppedAt: expect.any(Date) },
    });
    expect(mocks.updateNotifications).toHaveBeenCalledWith({
      where: { kind: "PAYMENT_REMINDER", referenceId: "charge-1", status: "PENDING" },
      data: { status: "CANCELLED" },
    });
  });

  it("resumes the reminders", async () => {
    await expect(setChargeRemindersStopped("charge-1", false)).resolves.toEqual({ error: "", success: true });

    expect(mocks.updateCharges).toHaveBeenCalledWith(expect.objectContaining({ data: { remindersStoppedAt: null } }));
    expect(mocks.updateNotifications).not.toHaveBeenCalled();
  });
});
