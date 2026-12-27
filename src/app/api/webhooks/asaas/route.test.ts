import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ reconcile: vi.fn(), alert: vi.fn() }));

vi.mock("@/lib/operator-alert", () => ({ alertOperator: mocks.alert }));

vi.mock("@/features/payments/webhook", () => ({
  reconcileAsaasEvent: mocks.reconcile,
  UNRECONCILED_RESULTS: ["invalid", "unmatched", "mismatched", "divergent"],
}));

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  mocks.alert.mockClear();
});

describe("Asaas webhook endpoint", () => {
  it("rejects requests without a configured token", async () => {
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "");

    const response = await POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST",
      body: "{}",
    }));

    expect(response.status).toBe(503);
  });

  it("rejects invalid access tokens", async () => {
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");

    const response = await POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST",
      headers: { "asaas-access-token": "incorrect" },
      body: "{}",
    }));

    expect(response.status).toBe(401);
    expect(mocks.reconcile).not.toHaveBeenCalled();
  });

  it("processes valid events", async () => {
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");
    mocks.reconcile.mockResolvedValue("processed");

    const response = await POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST",
      headers: { "asaas-access-token": "expected" },
      body: JSON.stringify({
        id: "evt-1",
        event: "PAYMENT_RECEIVED",
        payment: { id: "pay-1" },
      }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.reconcile).toHaveBeenCalledOnce();
  });
  it("correlates operational failures without logging private details", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");
    mocks.reconcile.mockRejectedValueOnce(new Error("private details"));
    const response = await POST(new Request("http://localhost/api/webhooks/asaas", { method: "POST", headers: { "asaas-access-token": "expected" }, body: "{}" }));
    expect(response.status).toBe(500);
    expect(mocks.alert).toHaveBeenCalledWith({ event: "payment_reconciliation_failed" });
    const event = JSON.parse(String(warn.mock.calls[0][0]));
    expect(event).toMatchObject({ requestId: response.headers.get("x-request-id"), status: 500 });
    expect(JSON.stringify(event)).not.toContain("private details");
    warn.mockRestore();
  });

  it.each(["unmatched", "mismatched", "divergent", "invalid"])(
    "answers a final %s outcome with 200 so Asaas does not retry, logging only identifiers",
    async (result) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");
      mocks.reconcile.mockResolvedValueOnce(result);
      const response = await POST(new Request("http://localhost/api/webhooks/asaas", {
        method: "POST",
        headers: { "asaas-access-token": "expected" },
        body: JSON.stringify({ id: "evt-9", event: "PAYMENT_RECEIVED", payment: { id: "pay-9", customer: "Ana Secreta" } }),
      }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ result });
      const logged = String(warn.mock.calls[0][0]);
      expect(JSON.parse(logged)).toMatchObject({ event: "payment_webhook_unreconciled", result, eventId: "evt-9", paymentId: "pay-9" });
      expect(logged).not.toContain("Ana Secreta");
      expect(mocks.alert).toHaveBeenCalledWith({ event: "payment_webhook_unreconciled", detail: result });
      warn.mockRestore();
    },
  );

  it("answers malformed JSON with 200 and does not reconcile it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");
    const response = await POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST", headers: { "asaas-access-token": "expected" }, body: "{not json",
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ result: "invalid" });
    expect(mocks.reconcile).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("does not log processed events", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "expected");
    mocks.reconcile.mockResolvedValueOnce("processed");
    await POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST", headers: { "asaas-access-token": "expected" }, body: "{}",
    }));
    expect(warn).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
