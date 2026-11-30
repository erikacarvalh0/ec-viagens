import { afterEach, describe, expect, it, vi } from "vitest";

import { ExternalServiceError } from "@/lib/errors";

import { createAsaasCustomer, createAsaasPayment } from "./asaas";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Asaas API client", () => {
  it("requires an API key", async () => {
    vi.stubEnv("ASAAS_API_KEY", "");

    await expect(
      createAsaasCustomer({ name: "Ana", email: "ana@example.com", cpfCnpj: "52998224725" }),
    ).rejects.toThrow("ASAAS_API_KEY");
  });

  it("uses a customer request with JSON and access token", async () => {
    vi.stubEnv("ASAAS_API_KEY", "test-key");
    vi.stubEnv("ASAAS_ENVIRONMENT", "sandbox");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "cus_123" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const id = await createAsaasCustomer({
      name: "Ana",
      email: "ana@example.com",
      cpfCnpj: "52998224725",
    });

    expect(id).toBe("cus_123");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: "Ana",
      email: "ana@example.com",
      cpfCnpj: "52998224725",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api-sandbox.asaas.com/v3/customers",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ access_token: "test-key" }),
      }),
    );
  });

  it("uses externalReference to reconcile payments", async () => {
    vi.stubEnv("ASAAS_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "pay_123", invoiceUrl: "https://example.com/pay" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createAsaasPayment({
      customer: "cus_123",
      value: 125.5,
      dueDate: "2027-03-10",
      externalReference: "charge-a",
    });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(
      expect.objectContaining({
        billingType: "UNDEFINED",
        externalReference: "charge-a",
      }),
    );
  });

  it("reports the HTTP status and Asaas error codes without their descriptions", async () => {
    vi.stubEnv("ASAAS_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        errors: [{ code: "invalid_cpfCnpj", description: "O CPF 529.982.247-25 é inválido." }],
      }),
    }));

    const error = await createAsaasCustomer({ name: "Ana", email: "ana@example.com", cpfCnpj: "52998224725" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect((error as ExternalServiceError).details).toEqual({ status: 400, codes: ["invalid_cpfCnpj"] });
    expect(JSON.stringify((error as ExternalServiceError).details)).not.toContain("529");
  });

  it("still reports the status when the error body is not JSON", async () => {
    vi.stubEnv("ASAAS_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => { throw new SyntaxError("Unexpected token"); },
    }));

    await expect(createAsaasCustomer({ name: "Ana", email: "ana@example.com", cpfCnpj: "52998224725" }))
      .rejects.toMatchObject({ details: { status: 401, codes: [] } });
  });
});
