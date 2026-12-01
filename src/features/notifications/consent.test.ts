import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  findMany: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ requireUserId: mocks.userId }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { update: mocks.update },
    notification: { updateMany: mocks.updateMany },
    charge: { findMany: mocks.findMany },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { updateReminderConsent } from "./consent";

describe("e-mail reminder consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userId.mockResolvedValue("user-1");
    mocks.update.mockResolvedValue({});
    mocks.updateMany.mockResolvedValue({ count: 2 });
    mocks.findMany.mockResolvedValue([{ id: "charge-1" }]);
  });

  it("records explicit opt-in for the authenticated user", async () => {
    await expect(updateReminderConsent(true)).resolves.toEqual({ error: "", success: true });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { paymentReminderConsentAt: expect.any(Date) },
    });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("revokes consent and cancels only the user's queued reminders", async () => {
    await expect(updateReminderConsent(false)).resolves.toEqual({ error: "", success: true });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { paymentReminderConsentAt: null },
    });
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { member: { userId: "user-1" } },
      select: { id: true },
    });
    // Reminders already sent or being sent keep their status.
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { kind: "PAYMENT_REMINDER", status: "PENDING", referenceId: { in: ["charge-1"] } },
      data: { status: "CANCELLED" },
    });
  });

  it("does not run a cancellation when the user has no charges", async () => {
    mocks.findMany.mockResolvedValue([]);
    await updateReminderConsent(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects non-boolean consent values", async () => {
    const result = await updateReminderConsent("yes" as unknown as boolean);

    expect(result.error).not.toBe("");
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
