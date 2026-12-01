import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { paymentReminderEmail, sendPaymentReminderEmail } from "./email";

const input = {
  to: "ana@example.test",
  name: "Ana",
  tripName: "Chapada",
  planName: "Pacote",
  paymentUrl: "https://sandbox.asaas.com/c/abc",
  manageUrl: "https://viagens.example/trips/chapada/payments",
};

describe("payment reminder e-mail", () => {
  it("names the trip, the plan and both links", () => {
    const { subject, text, html } = paymentReminderEmail(input);

    expect(subject).toBe("Lembrete de pagamento: Chapada");
    expect(text).toContain("Olá, Ana!");
    expect(text).toContain("pagamento de Pacote, da viagem Chapada");
    expect(text).toContain("Pague pelo link: https://sandbox.asaas.com/c/abc");
    expect(text).toContain("https://viagens.example/trips/chapada/payments");
    expect(html).toContain('<a href="https://sandbox.asaas.com/c/abc">');
    expect(html).toContain('<a href="https://viagens.example/trips/chapada/payments">');
  });

  it("escapes names in the HTML body", () => {
    const { html } = paymentReminderEmail({ ...input, name: "<b>Ana</b>", tripName: 'Rio & "Búzios"' });

    expect(html).toContain("&#60;b&#62;Ana&#60;/b&#62;");
    expect(html).toContain("Rio &#38; &#34;Búzios&#34;");
    expect(html).not.toContain("<b>");
  });

  it("leaves out the settings link when the app URL is unknown", () => {
    const { text, html } = paymentReminderEmail({ ...input, manageUrl: undefined });

    expect(text).not.toContain("mudar o dia");
    expect(html).not.toContain("mudar o dia");
  });
});

describe("sending a payment reminder e-mail", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "EC Viagens <lembretes@example.test>");
    fetchMock.mockReset().mockResolvedValue(Response.json({ id: "email-1" }));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends through Resend once per idempotency key and returns the message ID", async () => {
    await expect(sendPaymentReminderEmail(input, "payment-reminder/n-1")).resolves.toBe("email-1");

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(request.headers).toEqual({
      Authorization: "Bearer re_test",
      "Content-Type": "application/json",
      "Idempotency-Key": "payment-reminder/n-1",
    });
    expect(JSON.parse(request.body)).toMatchObject({
      from: "EC Viagens <lembretes@example.test>",
      to: ["ana@example.test"],
      subject: "Lembrete de pagamento: Chapada",
    });
  });

  it("refuses to send without configuration", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    await expect(sendPaymentReminderEmail(input, "key")).rejects.toThrow("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails without echoing the provider response", async () => {
    fetchMock.mockResolvedValue(Response.json({ message: "ana@example.test is invalid" }, { status: 422 }));

    await expect(sendPaymentReminderEmail(input, "key")).rejects.toThrow("E-mail API request failed (HTTP 422).");
  });

  it("hides transport details of a failed request", async () => {
    fetchMock.mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.1:443"));

    await expect(sendPaymentReminderEmail(input, "key")).rejects.toThrow(/^E-mail API request failed\.$/);
  });

  it("fails when Resend returns no message ID", async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await expect(sendPaymentReminderEmail(input, "key")).rejects.toThrow("did not return a message ID");
  });
});
