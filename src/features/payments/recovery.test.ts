import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  createLink: vi.fn(),
  deactivateLink: vi.fn(),
  sync: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.admin }));
vi.mock("@/lib/prisma", () => ({
  prisma: { charge: { findFirst: mocks.findFirst, updateMany: mocks.updateMany } },
}));
vi.mock("./asaas", () => ({
  createChargePaymentLink: mocks.createLink,
  deactivateAsaasPaymentLink: mocks.deactivateLink,
}));
vi.mock("./sync", () => ({ syncChargeWithAsaas: mocks.sync }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { recoverCharge } from "./recovery";

function charge(overrides: object = {}) {
  return {
    id: "charge-a",
    status: "PENDING",
    amountCents: 60000,
    asaasPaymentLinkId: null,
    plan: { name: "Pacote", maxInstallments: 6, trip: { name: "Chapada" } },
    member: { user: { name: "Ana" } },
    _count: { installments: 0 },
    ...overrides,
  };
}

describe("recovering a charge", () => {
  beforeEach(() => {
    mocks.admin.mockResolvedValue({ id: "admin" });
    mocks.findFirst.mockResolvedValue(charge());
    mocks.createLink.mockResolvedValue({ id: "link-new", url: "https://sandbox.asaas.com/c/link-new" });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.deactivateLink.mockResolvedValue(undefined);
    mocks.sync.mockResolvedValue("synced");
  });

  it("generates the missing payment link and claims only an unlinked charge", async () => {
    await expect(recoverCharge("trip-a", "charge-a")).resolves.toEqual({ error: "", success: true });

    expect(mocks.createLink).toHaveBeenCalledWith(expect.objectContaining({ chargeId: "charge-a", maxInstallments: 6 }));
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "charge-a", asaasPaymentLinkId: null },
      data: { asaasPaymentLinkId: "link-new", paymentUrl: "https://sandbox.asaas.com/c/link-new" },
    });
    expect(mocks.sync).not.toHaveBeenCalled();
  });

  it("closes its new link when a concurrent attempt linked the charge first", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    const result = await recoverCharge("trip-a", "charge-a");

    expect(result.error).toContain("outra operação");
    expect(mocks.deactivateLink).toHaveBeenCalledWith("link-new");
  });

  it("refreshes a linked charge from Asaas instead of creating another link", async () => {
    mocks.findFirst.mockResolvedValue(charge({ asaasPaymentLinkId: "link-a" }));

    await expect(recoverCharge("trip-a", "charge-a")).resolves.toEqual({ error: "", success: true });

    expect(mocks.sync).toHaveBeenCalledWith("charge-a");
    expect(mocks.createLink).not.toHaveBeenCalled();
  });

  it("only refreshes charges issued before payment links", async () => {
    mocks.findFirst.mockResolvedValue(charge({ _count: { installments: 1 } }));

    await recoverCharge("trip-a", "charge-a");

    expect(mocks.sync).toHaveBeenCalledWith("charge-a");
    expect(mocks.createLink).not.toHaveBeenCalled();
  });

  it("reports totals that do not match the charge", async () => {
    mocks.findFirst.mockResolvedValue(charge({ asaasPaymentLinkId: "link-a" }));
    mocks.sync.mockResolvedValue("divergent");

    const result = await recoverCharge("trip-a", "charge-a");

    expect(result.error).toContain("não correspondem");
  });

  it("leaves cancelled and refunded charges alone", async () => {
    mocks.findFirst.mockResolvedValue(charge({ status: "REFUNDED" }));

    const result = await recoverCharge("trip-a", "charge-a");

    expect(result.error).not.toBe("");
    expect(mocks.createLink).not.toHaveBeenCalled();
    expect(mocks.sync).not.toHaveBeenCalled();
  });

  it("prevents access by non-admins", async () => {
    mocks.admin.mockRejectedValue(new ExpectedError("Forbidden"));

    const result = await recoverCharge("trip-a", "charge-a");

    expect(result.error).toBe("Apenas administradoras podem atualizar cobranças.");
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});
