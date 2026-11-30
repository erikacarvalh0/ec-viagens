import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

const mocks = vi.hoisted(() => ({ reconcile: vi.fn() }));
vi.mock("@/features/notifications/delivery", () => ({
  reconcileWhatsAppStatuses: mocks.reconcile,
}));

import { GET, POST } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("WhatsApp webhook", () => {
  it("verifies the Meta challenge", async () => {
    vi.stubEnv("WHATSAPP_VERIFY_TOKEN", "expected");
    const response = await GET(new Request(
      "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=expected&hub.challenge=12345",
    ));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("12345");
  });

  it("rejects invalid verification tokens", async () => {
    vi.stubEnv("WHATSAPP_VERIFY_TOKEN", "expected");
    const response = await GET(new Request(
      "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345",
    ));
    expect(response.status).toBe(403);
  });

  it("rejects unsigned callbacks", async () => {
    vi.stubEnv("WHATSAPP_APP_SECRET", "secret");
    const response = await POST(new Request("http://localhost/api/webhooks/whatsapp", {
      method: "POST",
      body: "{}",
    }));
    expect(response.status).toBe(401);
    expect(mocks.reconcile).not.toHaveBeenCalled();
  });

  it("accepts correctly signed delivery receipts", async () => {
    vi.stubEnv("WHATSAPP_APP_SECRET", "secret");
    mocks.reconcile.mockResolvedValue(1);
    const body = JSON.stringify({ entry: [] });
    const signature = createHmac("sha256", "secret").update(body).digest("hex");
    const response = await POST(new Request("http://localhost/api/webhooks/whatsapp", {
      method: "POST",
      body,
      headers: { "x-hub-signature-256": `sha256=${signature}` },
    }));
    expect(response.status).toBe(200);
    expect(mocks.reconcile).toHaveBeenCalledOnce();
  });

  function signedPost(body: string) {
    const signature = createHmac("sha256", "secret").update(body).digest("hex");
    return POST(new Request("http://localhost/api/webhooks/whatsapp", {
      method: "POST",
      body,
      headers: { "x-hub-signature-256": `sha256=${signature}` },
    }));
  }

  it("rejects malformed callbacks without retrying", async () => {
    vi.stubEnv("WHATSAPP_APP_SECRET", "secret");
    const invalid = Object.assign(new Error("invalid"), { name: "ZodError" });
    mocks.reconcile.mockRejectedValueOnce(invalid);

    expect((await signedPost("not json")).status).toBe(400);
    expect((await signedPost("{}")).status).toBe(400);
  });

  it("asks Meta to retry when reconciliation fails unexpectedly", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("WHATSAPP_APP_SECRET", "secret");
    mocks.reconcile.mockRejectedValueOnce(new Error("private details"));

    const response = await signedPost("{}");

    expect(response.status).toBe(500);
    const event = JSON.parse(String(warn.mock.calls[0][0]));
    expect(event).toMatchObject({ requestId: response.headers.get("x-request-id"), status: 500 });
    expect(JSON.stringify(event)).not.toContain("private details");
    warn.mockRestore();
  });
});
