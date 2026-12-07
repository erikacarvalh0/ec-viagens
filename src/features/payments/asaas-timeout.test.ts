import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createChargePaymentLink, listAsaasPaymentsForCharge } from "./asaas";

const linkInput = {
  chargeId: "charge-1", amountCents: 10000, maxInstallments: 1, tripName: "Viagem", planName: "Plano", memberName: "Ana",
};

beforeEach(() => vi.stubEnv("ASAAS_API_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Asaas request deadlines", () => {
  it("sets a timeout on link creation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "link-1", url: "https://x" }) });
    vi.stubGlobal("fetch", fetchMock);
    await createChargePaymentLink(linkInput);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("sets a timeout on the payment lookup", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    await listAsaasPaymentsForCharge("charge-1");
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("does not leak transport errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private network details")));
    await expect(createChargePaymentLink(linkInput)).rejects.toThrow("Asaas API request failed.");
    await expect(listAsaasPaymentsForCharge("charge-1")).rejects.toThrow("Asaas API request failed.");
  });
});
