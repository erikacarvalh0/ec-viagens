import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireTripAdmin: vi.fn(),
  findPlan: vi.fn(),
  findMembers: vi.fn(),
  createCharge: vi.fn(),
  updateCharge: vi.fn(),
  claimCharge: vi.fn(),
  findUnlinked: vi.fn(),
  createLink: vi.fn(),
  deactivateLink: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.requireTripAdmin }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentPlan: { findFirst: mocks.findPlan },
    tripMember: { findMany: mocks.findMembers },
    charge: {
      create: mocks.createCharge,
      update: mocks.updateCharge,
      updateMany: mocks.claimCharge,
      findFirst: mocks.findUnlinked,
    },
  },
}));
vi.mock("./asaas", () => ({ createChargePaymentLink: mocks.createLink, deactivateAsaasPaymentLink: mocks.deactivateLink }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { issueCharges } from "./charges";

const members = ["Ana", "Bia", "Carla", "Duda", "Eva", "Flor"].map((name) => ({
  id: `member-${name}`,
  user: { name },
}));

function form(memberIds: string[] = ["member-Ana"]) {
  const data = new FormData();
  data.set("planId", "plan-a");
  for (const id of memberIds) data.append("memberId", id);
  data.set("dueAt", "2027-03-10");
  return data;
}

describe("charge issuing", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.requireTripAdmin.mockResolvedValue({ id: "admin" });
    mocks.findPlan.mockResolvedValue({
      id: "plan-a", name: "Pacote", amountCents: 60000, maxInstallments: 6, trip: { name: "Chapada" },
    });
    mocks.findMembers.mockImplementation(async ({ where }) =>
      members.filter((member) => where.id.in.includes(member.id)));
    mocks.createCharge.mockImplementation(async ({ data }) => ({ id: `charge-${data.memberId}` }));
    mocks.createLink.mockImplementation(async ({ chargeId }) => ({ id: `link-${chargeId}`, url: `https://asaas/c/${chargeId}` }));
    mocks.findUnlinked.mockResolvedValue(null);
    mocks.claimCharge.mockResolvedValue({ count: 1 });
    mocks.updateCharge.mockImplementation(async ({ where }) => ({ id: where.id }));
    mocks.deactivateLink.mockResolvedValue(undefined);
  });

  it("creates a payment link carrying the charge ID and the plan's installment limit", async () => {
    // 23:30 on the 14th in Brazil is already the 15th in UTC; the reminder day follows Brazil.
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-15T02:30:00Z") });
    try {
      await expect(issueCharges("trip-a", { error: "" }, form())).resolves.toEqual({ error: "", success: true, issued: 1 });
    } finally {
      vi.useRealTimers();
    }

    expect(mocks.createCharge).toHaveBeenCalledWith({
      data: expect.objectContaining({ paymentPlanId: "plan-a", memberId: "member-Ana", amountCents: 60000, status: "PENDING", reminderDay: 14 }),
    });
    expect(mocks.createLink).toHaveBeenCalledWith({
      chargeId: "charge-member-Ana", amountCents: 60000, maxInstallments: 6,
      tripName: "Chapada", planName: "Pacote", memberName: "Ana",
    });
    expect(mocks.claimCharge).toHaveBeenCalledWith({
      where: { id: "charge-member-Ana", asaasPaymentLinkId: null },
      data: { asaasPaymentLinkId: "link-charge-member-Ana", paymentUrl: "https://asaas/c/charge-member-Ana" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/payments", "page");
  });

  it("issues one charge per selected participant, a few Asaas requests at a time", async () => {
    let inFlight = 0;
    let peak = 0;
    mocks.createLink.mockImplementation(async ({ chargeId }) => {
      peak = Math.max(peak, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
      return { id: `link-${chargeId}`, url: `https://asaas/c/${chargeId}` };
    });

    const result = await issueCharges("trip-a", { error: "" }, form(members.map((member) => member.id)));

    expect(result).toEqual({ error: "", success: true, issued: 6 });
    expect(mocks.createCharge).toHaveBeenCalledTimes(6);
    expect(peak).toBe(4);
  });

  it("ignores a participant selected twice", async () => {
    await issueCharges("trip-a", { error: "" }, form(["member-Ana", "member-Ana"]));

    expect(mocks.createCharge).toHaveBeenCalledTimes(1);
  });

  it("names the participants whose link failed and keeps the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.createLink.mockImplementation(async ({ chargeId, memberName }) => {
      if (memberName === "Bia" || memberName === "Carla") throw new Error("Asaas API request failed (HTTP 500).");
      return { id: `link-${chargeId}`, url: `https://asaas/c/${chargeId}` };
    });

    const result = await issueCharges("trip-a", { error: "" }, form(["member-Carla", "member-Ana", "member-Bia"]));

    expect(result.issued).toBe(1);
    expect(result.success).toBe(true);
    expect(result.error).toContain("Não foi possível gerar o link para Bia e Carla.");
    expect(result.error).toContain("Gerar link de pagamento");
    expect(mocks.claimCharge).toHaveBeenCalledTimes(1);
  });

  it("on a retry, links the charge an attempt left without a link instead of creating another", async () => {
    mocks.findUnlinked.mockResolvedValue({ id: "charge-left" });

    const result = await issueCharges("trip-a", { error: "" }, form());

    expect(result).toEqual({ error: "", success: true, issued: 1 });
    expect(mocks.findUnlinked).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ paymentPlanId: "plan-a", memberId: "member-Ana", asaasPaymentLinkId: null }),
    }));
    expect(mocks.createCharge).not.toHaveBeenCalled();
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-left" },
      data: expect.objectContaining({ dueAt: new Date("2027-03-10T12:00:00Z") }),
    });
    expect(mocks.createLink).toHaveBeenCalledWith(expect.objectContaining({ chargeId: "charge-left" }));
  });

  it("closes its new link when another operation linked the charge first", async () => {
    mocks.claimCharge.mockResolvedValue({ count: 0 });

    await issueCharges("trip-a", { error: "" }, form());

    expect(mocks.deactivateLink).toHaveBeenCalledWith("link-charge-member-Ana");
  });

  it("refreshes the page even when every link failed, so the saved charges show", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.createLink.mockRejectedValue(new Error("Asaas API request failed (HTTP 400)."));

    const result = await issueCharges("trip-a", { error: "" }, form());

    expect(result.issued).toBe(0);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/payments", "page");
  });

  it("asks for at least one participant", async () => {
    const result = await issueCharges("trip-a", { error: "" }, form([]));

    expect(result.error).toContain("ao menos uma participante");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });

  it("rejects the whole request when a participant is from another trip", async () => {
    const result = await issueCharges("trip-a", { error: "" }, form(["member-Ana", "member-other"]));

    expect(result.error).toBe("Plano ou participante não pertence a esta viagem.");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });

  it("rejects non-administrators before calling Asaas", async () => {
    mocks.requireTripAdmin.mockRejectedValue(new ExpectedError("Forbidden"));

    const result = await issueCharges("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createLink).not.toHaveBeenCalled();
  });

  it("rejects invalid dates before database writes", async () => {
    const data = form();
    data.set("dueAt", "not-a-date");

    const result = await issueCharges("trip-a", { error: "" }, data);

    expect(result.error).not.toBe("");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });
});
