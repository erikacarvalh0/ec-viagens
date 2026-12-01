import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), sync: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { charge: { findFirst: mocks.findFirst } } }));
vi.mock("./sync", () => ({ syncChargeWithAsaas: mocks.sync }));

import { reconcileAsaasEvent } from "./webhook";

const event = {
  id: "evt-1",
  event: "PAYMENT_CONFIRMED",
  payment: { id: "pay-1", externalReference: "charge-a", paymentLink: "link-a", value: 200, customer: "cus-private" },
};

describe("Asaas webhook reconciliation", () => {
  beforeEach(() => {
    mocks.findFirst.mockReset().mockResolvedValue({ id: "charge-a", asaasPaymentLinkId: "link-a" });
    mocks.sync.mockReset().mockResolvedValue("synced");
  });

  it("syncs the charge named by the event and keeps only identifiers of the payload", async () => {
    await expect(reconcileAsaasEvent(event)).resolves.toBe("processed");

    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { id: "charge-a" },
          { asaasPaymentLinkId: "link-a" },
          { installments: { some: { asaasPaymentId: "pay-1" } } },
        ],
      },
      select: { id: true, asaasPaymentLinkId: true },
    });
    expect(mocks.sync).toHaveBeenCalledWith("charge-a", {
      id: "evt-1",
      type: "PAYMENT_CONFIRMED",
      payload: {
        id: "evt-1",
        event: "PAYMENT_CONFIRMED",
        payment: { id: "pay-1", externalReference: "charge-a", paymentLink: "link-a" },
      },
    });
  });

  it("finds charges issued before payment links by their stored payment", async () => {
    await reconcileAsaasEvent({ id: "evt-1", event: "PAYMENT_RECEIVED", payment: { id: "pay-old" } });

    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ installments: { some: { asaasPaymentId: "pay-old" } } }] },
    }));
  });

  it.each([
    ["divergent", "divergent"],
    ["duplicate", "duplicate"],
  ])("passes the %s sync result through", async (syncResult, expected) => {
    mocks.sync.mockResolvedValue(syncResult);

    await expect(reconcileAsaasEvent(event)).resolves.toBe(expected);
  });

  it("ignores events that do not change payments", async () => {
    await expect(reconcileAsaasEvent({ ...event, event: "PAYMENT_CHECKOUT_VIEWED" })).resolves.toBe("ignored");
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("rejects malformed payloads", async () => {
    await expect(reconcileAsaasEvent({ event: "PAYMENT_CONFIRMED" })).resolves.toBe("invalid");
    await expect(reconcileAsaasEvent(null)).resolves.toBe("invalid");
  });

  it("reports events for unknown charges", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(reconcileAsaasEvent(event)).resolves.toBe("unmatched");
    expect(mocks.sync).not.toHaveBeenCalled();
  });

  it("refuses an event whose reference or link belongs to another charge", async () => {
    mocks.findFirst.mockResolvedValue({ id: "charge-b", asaasPaymentLinkId: "link-a" });
    await expect(reconcileAsaasEvent(event)).resolves.toBe("mismatched");

    mocks.findFirst.mockResolvedValue({ id: "charge-a", asaasPaymentLinkId: "link-other" });
    await expect(reconcileAsaasEvent(event)).resolves.toBe("mismatched");

    expect(mocks.sync).not.toHaveBeenCalled();
  });
});
