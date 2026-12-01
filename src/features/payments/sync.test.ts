import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExternalServiceError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  lock: vi.fn(),
  findCharge: vi.fn(),
  createEvent: vi.fn(),
  upsertInstallment: vi.fn(),
  updateInstallments: vi.fn(),
  updateCharge: vi.fn(),
  listPayments: vi.fn(),
  deactivateLink: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: async (callback: (transaction: unknown) => unknown) => callback({
      $queryRaw: mocks.lock,
      charge: { findUniqueOrThrow: mocks.findCharge, update: mocks.updateCharge },
      paymentEvent: { create: mocks.createEvent },
      chargeInstallment: { upsert: mocks.upsertInstallment, updateMany: mocks.updateInstallments },
    }),
  },
}));
vi.mock("./asaas", () => ({
  listAsaasPaymentsForCharge: mocks.listPayments,
  deactivateAsaasPaymentLink: mocks.deactivateLink,
}));

import { chargeStatusFor, installmentStatus, syncChargeWithAsaas } from "./sync";

const noon = (date: string) => new Date(`${date}T12:00:00Z`);

function payment(number: number, status: string, overrides: object = {}) {
  const month = String(10 + number).padStart(2, "0");
  return {
    id: `pay-${number}`,
    status,
    value: 200,
    dueDate: `2026-${month}-30`,
    invoiceUrl: `https://sandbox.asaas.com/i/${number}`,
    externalReference: "charge-a",
    paymentLink: "link-a",
    installmentNumber: number,
    ...overrides,
  };
}

const event = { id: "evt-1", type: "PAYMENT_CONFIRMED", payload: { id: "evt-1" } };

describe("installment and charge status", () => {
  it.each([
    ["CONFIRMED", "PAID"], ["RECEIVED", "PAID"], ["RECEIVED_IN_CASH", "PAID"],
    ["OVERDUE", "OVERDUE"], ["REFUNDED", "REFUNDED"], ["CHARGEBACK_REQUESTED", "REFUNDED"],
    ["PENDING", "PENDING"], ["AWAITING_RISK_ANALYSIS", "PENDING"],
  ])("maps Asaas %s to %s", (asaas, local) => {
    expect(installmentStatus(asaas)).toBe(local);
  });

  it("is paid only when every installment is paid", () => {
    expect(chargeStatusFor([{ status: "PAID" }, { status: "PAID" }])).toBe("PAID");
    expect(chargeStatusFor([{ status: "PAID" }, { status: "PENDING" }])).toBe("PENDING");
    expect(chargeStatusFor([{ status: "PAID" }, { status: "OVERDUE" }, { status: "PENDING" }])).toBe("OVERDUE");
    expect(chargeStatusFor([{ status: "PAID" }, { status: "REFUNDED" }])).toBe("REFUNDED");
  });
});

describe("syncing a charge with Asaas", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.deactivateLink.mockResolvedValue(undefined);
    mocks.findCharge.mockResolvedValue({
      id: "charge-a",
      amountCents: 60000,
      asaasPaymentLinkId: "link-a",
      paymentUrl: "https://sandbox.asaas.com/c/link-a",
      installments: [],
    });
  });

  it("stores a card purchase in 3x, closes the link and marks the charge paid", async () => {
    mocks.listPayments.mockResolvedValue([
      payment(1, "CONFIRMED", { confirmedDate: "2026-11-30" }),
      payment(2, "CONFIRMED", { confirmedDate: "2026-11-30" }),
      payment(3, "CONFIRMED", { confirmedDate: "2026-11-30" }),
    ]);

    await expect(syncChargeWithAsaas("charge-a", event)).resolves.toBe("synced");

    expect(mocks.lock).toHaveBeenCalled();
    expect(mocks.createEvent).toHaveBeenCalledWith({
      data: { chargeId: "charge-a", externalEventId: "evt-1", eventType: "PAYMENT_CONFIRMED", payload: { id: "evt-1" } },
    });
    expect(mocks.deactivateLink).toHaveBeenCalledWith("link-a");
    expect(mocks.upsertInstallment).toHaveBeenCalledTimes(3);
    expect(mocks.upsertInstallment).toHaveBeenCalledWith({
      where: { asaasPaymentId: "pay-2" },
      create: expect.objectContaining({ chargeId: "charge-a", number: 2, amountCents: 20000, status: "PAID" }),
      update: expect.objectContaining({ dueAt: noon("2026-12-30"), paidAt: noon("2026-11-30") }),
    });
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-a" },
      data: { status: "PAID", paidAt: noon("2026-11-30"), paymentUrl: "https://sandbox.asaas.com/c/link-a" },
    });
  });

  it("keeps a boleto purchase pending and points to the next unpaid installment", async () => {
    mocks.findCharge.mockResolvedValue({
      id: "charge-a",
      amountCents: 60000,
      asaasPaymentLinkId: "link-a",
      paymentUrl: "https://sandbox.asaas.com/i/1",
      installments: [{ asaasPaymentId: "pay-1", paidAt: null }],
    });
    mocks.listPayments.mockResolvedValue([
      payment(1, "RECEIVED", { paymentDate: "2026-11-30" }),
      payment(3, "PENDING"),
      payment(2, "PENDING"),
    ]);

    await syncChargeWithAsaas("charge-a");

    expect(mocks.deactivateLink).not.toHaveBeenCalled();
    expect(mocks.createEvent).not.toHaveBeenCalled();
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-a" },
      data: { status: "PENDING", paidAt: null, paymentUrl: "https://sandbox.asaas.com/i/2" },
    });
  });

  it("marks the charge overdue when an installment is late", async () => {
    mocks.listPayments.mockResolvedValue([payment(1, "RECEIVED"), payment(2, "OVERDUE"), payment(3, "PENDING")]);

    await syncChargeWithAsaas("charge-a");

    expect(mocks.updateCharge).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "OVERDUE", paymentUrl: "https://sandbox.asaas.com/i/2" }),
    }));
  });

  it("ignores payments from another link with the same reference", async () => {
    mocks.listPayments.mockResolvedValue([
      payment(1, "CONFIRMED"), payment(2, "CONFIRMED"), payment(3, "CONFIRMED"),
      payment(9, "CONFIRMED", { id: "pay-orphan", paymentLink: "link-old" }),
    ]);

    await expect(syncChargeWithAsaas("charge-a")).resolves.toBe("synced");
    expect(mocks.upsertInstallment).toHaveBeenCalledTimes(3);
  });

  it("flags totals that differ from the charge without changing it", async () => {
    // The link paid twice before it was closed.
    mocks.listPayments.mockResolvedValue([payment(1, "CONFIRMED", { value: 600 }), payment(2, "CONFIRMED", { value: 600 })]);

    await expect(syncChargeWithAsaas("charge-a", event)).resolves.toBe("divergent");

    expect(mocks.createEvent).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventType: "PAYMENT_AMOUNT_MISMATCH",
        payload: { event: { id: "evt-1" }, localAmountCents: 60000, remoteAmountCents: 120000 },
      }),
    });
    expect(mocks.upsertInstallment).not.toHaveBeenCalled();
    expect(mocks.updateCharge).not.toHaveBeenCalled();
  });

  it("flags amounts with fractions of a cent", async () => {
    mocks.listPayments.mockResolvedValue([payment(1, "CONFIRMED", { value: 600.001 })]);

    await expect(syncChargeWithAsaas("charge-a")).resolves.toBe("divergent");
  });

  it("does nothing while the link has not been bought", async () => {
    mocks.listPayments.mockResolvedValue([]);

    await expect(syncChargeWithAsaas("charge-a")).resolves.toBe("synced");
    expect(mocks.updateCharge).not.toHaveBeenCalled();
  });

  it("cancels the charge when Asaas deleted every payment of the purchase", async () => {
    mocks.findCharge.mockResolvedValue({
      id: "charge-a", amountCents: 60000, asaasPaymentLinkId: "link-a", paymentUrl: null,
      installments: [{ asaasPaymentId: "pay-1", paidAt: null }],
    });
    mocks.listPayments.mockResolvedValue([]);

    await syncChargeWithAsaas("charge-a");

    expect(mocks.updateInstallments).toHaveBeenCalledWith({
      where: { chargeId: "charge-a" }, data: { status: "CANCELLED", paidAt: null },
    });
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-a" }, data: { status: "CANCELLED", paidAt: null },
    });
  });

  it("treats a link already removed in the Asaas panel as closed", async () => {
    mocks.listPayments.mockResolvedValue([payment(1, "CONFIRMED", { value: 600 })]);
    mocks.deactivateLink.mockRejectedValue(new ExternalServiceError("not found", { status: 404, codes: [] }));

    await expect(syncChargeWithAsaas("charge-a")).resolves.toBe("synced");
  });

  it("lets other failures to close the link roll back for a retry", async () => {
    mocks.listPayments.mockResolvedValue([payment(1, "CONFIRMED", { value: 600 })]);
    mocks.deactivateLink.mockRejectedValue(new ExternalServiceError("unavailable", { status: 503, codes: [] }));

    await expect(syncChargeWithAsaas("charge-a", event)).rejects.toThrow("unavailable");
    expect(mocks.updateCharge).not.toHaveBeenCalled();
  });

  it("reports a replayed webhook event as a duplicate", async () => {
    mocks.listPayments.mockResolvedValue([payment(1, "CONFIRMED", { value: 600 })]);
    mocks.createEvent.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
    }));

    await expect(syncChargeWithAsaas("charge-a", event)).resolves.toBe("duplicate");
    expect(mocks.updateCharge).not.toHaveBeenCalled();
  });
});
