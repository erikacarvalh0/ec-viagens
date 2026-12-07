import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExternalServiceError } from "@/lib/errors";

import { createChargePaymentLink, deactivateAsaasPaymentLink, listAsaasPaymentsForCharge } from "./asaas";

const linkInput = {
  chargeId: "charge-a",
  amountCents: 60000,
  maxInstallments: 6,
  tripName: "Chapada",
  planName: "Pacote",
  memberName: "Ana",
};

function ok(body: unknown) {
  return vi.fn().mockResolvedValue({ ok: true, json: async () => body });
}

beforeEach(() => {
  vi.stubEnv("ASAAS_API_KEY", "test-key");
  vi.stubEnv("ASAAS_ENVIRONMENT", "sandbox");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Asaas API client", () => {
  it("requires an API key", async () => {
    vi.stubEnv("ASAAS_API_KEY", "");

    await expect(createChargePaymentLink(linkInput)).rejects.toThrow("ASAAS_API_KEY");
  });

  it("creates an installment link where the payer chooses the method and the number of installments", async () => {
    const fetchMock = ok({ id: "link-1", url: "https://sandbox.asaas.com/c/link-1" });
    vi.stubGlobal("fetch", fetchMock);

    await expect(createChargePaymentLink(linkInput))
      .resolves.toEqual({ id: "link-1", url: "https://sandbox.asaas.com/c/link-1" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api-sandbox.asaas.com/v3/paymentLinks");
    expect(init).toMatchObject({ method: "POST", headers: { access_token: "test-key" } });
    expect(JSON.parse(init.body)).toEqual({
      name: "Chapada · Pacote",
      description: "Participante: Ana",
      value: 600,
      billingType: "UNDEFINED",
      chargeType: "INSTALLMENT",
      maxInstallmentCount: 6,
      dueDateLimitDays: 5,
      externalReference: "charge-a",
    });
  });

  it("creates a single-payment link when the plan allows no installments", async () => {
    const fetchMock = ok({ id: "link-1", url: "https://sandbox.asaas.com/c/link-1" });
    vi.stubGlobal("fetch", fetchMock);

    await createChargePaymentLink({ ...linkInput, maxInstallments: 1 });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.chargeType).toBe("DETACHED");
    expect(body).not.toHaveProperty("maxInstallmentCount");
  });

  it("offers only the installments Asaas accepts for a plan saved before the minimum was checked", async () => {
    const fetchMock = ok({ id: "link-1", url: "https://sandbox.asaas.com/c/link-1" });
    vi.stubGlobal("fetch", fetchMock);

    await createChargePaymentLink({ ...linkInput, amountCents: 1000, maxInstallments: 12 });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ chargeType: "INSTALLMENT", maxInstallmentCount: 2 });

    await createChargePaymentLink({ ...linkInput, amountCents: 800, maxInstallments: 12 });
    const single = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(single.chargeType).toBe("DETACHED");
    expect(single).not.toHaveProperty("maxInstallmentCount");
  });

  it("rejects a link response without its URL", async () => {
    vi.stubGlobal("fetch", ok({ id: "link-1" }));

    await expect(createChargePaymentLink(linkInput)).rejects.toThrow("valid payment link");
  });

  it("deactivates a link", async () => {
    const fetchMock = ok({ id: "link-1", active: false });
    vi.stubGlobal("fetch", fetchMock);

    await deactivateAsaasPaymentLink("link-1");

    expect(fetchMock.mock.calls[0][0]).toBe("https://api-sandbox.asaas.com/v3/paymentLinks/link-1");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "PUT", body: JSON.stringify({ active: false }) });
  });

  it("treats a link already removed in the Asaas panel as closed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }));

    await expect(deactivateAsaasPaymentLink("link-1")).resolves.toBeUndefined();
  });

  it("reports other failures to close a link", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));

    await expect(deactivateAsaasPaymentLink("link-1")).rejects.toMatchObject({ details: { status: 503 } });
  });

  it("lists only the payments that carry the charge reference", async () => {
    const fetchMock = ok({
      data: [
        { id: "pay-1", externalReference: "charge-a", status: "CONFIRMED", value: 200, dueDate: "2026-11-30" },
        { id: "pay-x", externalReference: "charge-b", status: "PENDING", value: 200, dueDate: "2026-11-30" },
      ],
    });
    vi.stubGlobal("fetch", fetchMock);

    const payments = await listAsaasPaymentsForCharge("charge-a");

    expect(payments.map((payment) => payment.id)).toEqual(["pay-1"]);
    expect(fetchMock.mock.calls[0][0])
      .toBe("https://api-sandbox.asaas.com/v3/payments?externalReference=charge-a&limit=100");
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("reports the HTTP status and Asaas error codes without their descriptions", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ errors: [{ code: "invalid_value", description: "Valor de Ana inválido." }] }),
    }));

    const error = await createChargePaymentLink(linkInput).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect((error as ExternalServiceError).details).toEqual({ status: 400, codes: ["invalid_value"] });
  });

  it("still reports the status when the error body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => { throw new SyntaxError("Unexpected token"); },
    }));

    await expect(listAsaasPaymentsForCharge("charge-a"))
      .rejects.toMatchObject({ details: { status: 401, codes: [] } });
  });
});
