import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireTripAdmin: vi.fn(),
  findPlan: vi.fn(),
  findMember: vi.fn(),
  createCharge: vi.fn(),
  updateCharge: vi.fn(),
  createLink: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({
  requireTripAdmin: mocks.requireTripAdmin,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentPlan: { findFirst: mocks.findPlan },
    tripMember: { findFirst: mocks.findMember },
    charge: { create: mocks.createCharge, update: mocks.updateCharge },
  },
}));
vi.mock("./asaas", () => ({ createChargePaymentLink: mocks.createLink }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { issueCharge } from "./charges";

function form() {
  const data = new FormData();
  data.set("planId", "plan-a");
  data.set("memberId", "member-a");
  data.set("dueAt", "2027-03-10");
  return data;
}

describe("charge issuing", () => {
  beforeEach(() => {
    mocks.requireTripAdmin.mockResolvedValue({ id: "admin" });
    mocks.findPlan.mockResolvedValue({
      id: "plan-a",
      tripId: "trip-a",
      name: "Pacote",
      amountCents: 60000,
      maxInstallments: 6,
      trip: { name: "Chapada" },
    });
    mocks.findMember.mockResolvedValue({ id: "member-a", user: { name: "Ana" } });
    mocks.createCharge.mockResolvedValue({ id: "charge-a" });
    mocks.createLink.mockResolvedValue({ id: "link-a", url: "https://sandbox.asaas.com/c/link-a" });
  });

  it("creates a payment link carrying the charge ID and the plan's installment limit", async () => {
    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result).toEqual({ error: "", success: true });
    expect(mocks.createCharge).toHaveBeenCalledWith({
      data: expect.objectContaining({ paymentPlanId: "plan-a", memberId: "member-a", amountCents: 60000, status: "PENDING" }),
    });
    expect(mocks.createLink).toHaveBeenCalledWith({
      chargeId: "charge-a",
      amountCents: 60000,
      maxInstallments: 6,
      tripName: "Chapada",
      planName: "Pacote",
      memberName: "Ana",
    });
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-a" },
      data: { asaasPaymentLinkId: "link-a", paymentUrl: "https://sandbox.asaas.com/c/link-a" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/trip-a/payments");
  });

  it("points to recovery when Asaas fails after the charge is saved", async () => {
    mocks.createLink.mockRejectedValue(new Error("Asaas API request failed (HTTP 500)."));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).toContain("Gerar link de pagamento");
    expect(mocks.updateCharge).not.toHaveBeenCalled();
  });

  it("rejects non-administrators before calling Asaas", async () => {
    mocks.requireTripAdmin.mockRejectedValue(new ExpectedError("Forbidden"));

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createLink).not.toHaveBeenCalled();
  });

  it("rejects members from another trip", async () => {
    mocks.findMember.mockResolvedValue(null);

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });

  it("rejects invalid dates before database writes", async () => {
    const data = form();
    data.set("dueAt", "not-a-date");

    const result = await issueCharge("trip-a", { error: "" }, data);

    expect(result.error).not.toBe("");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });
});
