import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireTripAdmin: vi.fn(),
  findPlan: vi.fn(),
  lock: vi.fn(),
  countInstallments: vi.fn(),
  deletePlan: vi.fn(),
  listPayments: vi.fn(),
  deactivateLink: vi.fn(),
  sync: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.requireTripAdmin }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentPlan: { findFirst: mocks.findPlan },
    $transaction: async (callback: (transaction: unknown) => unknown) => callback({
      $queryRaw: mocks.lock,
      chargeInstallment: { count: mocks.countInstallments },
      paymentPlan: { delete: mocks.deletePlan },
    }),
  },
}));
vi.mock("./asaas", () => ({
  listAsaasPaymentsForCharge: mocks.listPayments,
  deactivateAsaasPaymentLink: mocks.deactivateLink,
}));
vi.mock("./sync", () => ({ syncChargeWithAsaas: mocks.sync }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { deletePaymentPlan } from "./actions";

function charge(id: string, overrides: object = {}) {
  return { id, status: "PENDING", asaasPaymentLinkId: `link-${id}`, _count: { installments: 0 }, ...overrides };
}

describe("payment plan deletion", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.requireTripAdmin.mockResolvedValue({ id: "admin" });
    mocks.findPlan.mockResolvedValue({ id: "plan-a", charges: [charge("a"), charge("b", { asaasPaymentLinkId: null })] });
    mocks.listPayments.mockResolvedValue([]);
    mocks.deactivateLink.mockResolvedValue(undefined);
    mocks.countInstallments.mockResolvedValue(0);
  });

  it("closes the unpaid links, then deletes the plan with its charges", async () => {
    await expect(deletePaymentPlan("trip-a", "plan-a")).resolves.toEqual({ error: "", success: true });

    expect(mocks.findPlan).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "plan-a", tripId: "trip-a" } }));
    expect(mocks.listPayments).toHaveBeenCalledWith("a");
    expect(mocks.deactivateLink).toHaveBeenCalledTimes(1);
    expect(mocks.deactivateLink).toHaveBeenCalledWith("link-a");
    expect(mocks.lock).toHaveBeenCalled();
    expect(mocks.deletePlan).toHaveBeenCalledWith({ where: { id: "plan-a" } });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/payments", "page");
  });

  it.each([
    ["installments", charge("a", { _count: { installments: 3 } })],
    ["a paid charge", charge("a", { status: "PAID" })],
    ["a refunded charge", charge("a", { status: "REFUNDED" })],
  ])("keeps a plan with %s", async (_case, paid) => {
    mocks.findPlan.mockResolvedValue({ id: "plan-a", charges: [paid, charge("b")] });

    const result = await deletePaymentPlan("trip-a", "plan-a");

    expect(result.error).toContain("não pode ser excluído");
    expect(mocks.deactivateLink).not.toHaveBeenCalled();
    expect(mocks.deletePlan).not.toHaveBeenCalled();
  });

  it("keeps the plan and records a purchase whose webhook has not arrived yet", async () => {
    mocks.listPayments.mockResolvedValue([{ id: "pay-1" }]);

    const result = await deletePaymentPlan("trip-a", "plan-a");

    expect(result.error).toContain("não pode ser excluído");
    expect(mocks.sync).toHaveBeenCalledWith("a");
    expect(mocks.deactivateLink).not.toHaveBeenCalled();
    expect(mocks.deletePlan).not.toHaveBeenCalled();
  });

  it("keeps the plan when a webhook stored installments while the links were closing", async () => {
    mocks.countInstallments.mockResolvedValue(1);

    const result = await deletePaymentPlan("trip-a", "plan-a");

    expect(result.error).toContain("não pode ser excluído");
    expect(mocks.deletePlan).not.toHaveBeenCalled();
  });

  it("does not delete when a link cannot be closed", async () => {
    mocks.deactivateLink.mockRejectedValue(new Error("Asaas API request failed."));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await deletePaymentPlan("trip-a", "plan-a");

    expect(result.error).toBe("Não foi possível excluir o plano. Tente novamente.");
    expect(mocks.deletePlan).not.toHaveBeenCalled();
  });

  it("rejects plans from another trip and non-admins", async () => {
    mocks.findPlan.mockResolvedValue(null);
    await expect(deletePaymentPlan("trip-a", "plan-x")).resolves.toEqual({ error: "Plano não encontrado nesta viagem." });

    mocks.requireTripAdmin.mockRejectedValue(new ExpectedError("Forbidden"));
    const result = await deletePaymentPlan("trip-a", "plan-a");
    expect(result.error).not.toBe("");
    expect(mocks.deletePlan).not.toHaveBeenCalled();
  });
});
