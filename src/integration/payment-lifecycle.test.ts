import { randomUUID } from "node:crypto";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/session", () => ({
  requireUserId: async () => session.userId,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import TripPaymentsPage from "@/app/(app)/trips/[tripSlug]/payments/page";
import { ChargeReminderSettings } from "@/features/notifications/ChargeReminderSettings";
import { POST } from "@/app/api/webhooks/asaas/route";
import { issueCharges } from "@/features/payments/charges";
import { prisma } from "@/lib/prisma";

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== "1")("payment lifecycle with a simulated Asaas provider", () => {
  const suffix = randomUUID();
  const linkId = `link_${suffix}`;
  const linkUrl = `https://sandbox.asaas.com/c/${suffix}`;
  const invoiceUrl = (number: number) => `https://sandbox.asaas.com/i/${suffix}-${number}`;
  let tripId = "";
  let adminId = "";
  let participantId = "";
  let memberId = "";
  let planId = "";

  beforeAll(async () => {
    // The page and design-system JSX use Next's automatic JSX transform in production.
    vi.stubGlobal("React", React);
    vi.stubEnv("ASAAS_API_KEY", "integration-test-key");
    vi.stubEnv("ASAAS_ENVIRONMENT", "sandbox");
    vi.stubEnv("ASAAS_WEBHOOK_TOKEN", "integration-test-token");
    const admin = await prisma.user.create({ data: {
      name: "Finance Admin", email: `admin-${suffix}@example.test`, googleSubject: `google-admin-${suffix}`,
    } });
    adminId = admin.id;
    const participant = await prisma.user.create({ data: {
      name: "Finance Participant", email: `participant-${suffix}@example.test`, googleSubject: `google-participant-${suffix}`,
    } });
    participantId = participant.id;
    const trip = await prisma.trip.create({ data: { name: "Finance integration", slug: `finance-integration-${suffix}` } });
    tripId = trip.id;
    await prisma.tripMember.create({ data: { tripId, userId: adminId, role: "ADMIN" } });
    const member = await prisma.tripMember.create({ data: { tripId, userId: participantId } });
    memberId = member.id;
    const plan = await prisma.paymentPlan.create({
      data: { tripId, name: "Parcela integração", amountCents: 12550, maxInstallments: 3 },
    });
    planId = plan.id;
  });

  afterAll(async () => {
    try {
      // Remove plans (and their charges/events) before memberships.
      if (tripId) {
        await prisma.paymentPlan.deleteMany({ where: { tripId } });
        await prisma.trip.delete({ where: { id: tripId } });
      }
      await prisma.user.deleteMany({ where: { id: { in: [adminId, participantId].filter(Boolean) } } });
    } finally {
      await prisma.$disconnect();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("issues a link, follows a boleto purchase in 3x through webhooks and renders the participant's progress", async () => {
    let chargeId = "";
    // Asaas splits R$ 125,50 in 3x and puts the rounding cents in the last installment.
    const remote = [
      { number: 1, value: 41.83, dueDate: "2027-03-10", status: "PENDING", paymentDate: null as string | null },
      { number: 2, value: 41.83, dueDate: "2027-04-10", status: "PENDING", paymentDate: null as string | null },
      { number: 3, value: 41.84, dueDate: "2027-05-10", status: "PENDING", paymentDate: null as string | null },
    ];
    const provider = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({ access_token: "integration-test-key" });
      const target = String(url);
      if (target === "https://api-sandbox.asaas.com/v3/paymentLinks") {
        const body = JSON.parse(String(init?.body));
        chargeId = body.externalReference;
        expect(body).toMatchObject({ value: 125.5, billingType: "UNDEFINED", chargeType: "INSTALLMENT", maxInstallmentCount: 3 });
        return Response.json({ id: linkId, url: linkUrl });
      }
      if (target === `https://api-sandbox.asaas.com/v3/paymentLinks/${linkId}`) {
        expect(init).toMatchObject({ method: "PUT", body: JSON.stringify({ active: false }) });
        return Response.json({ id: linkId, active: false });
      }
      expect(target).toBe(`https://api-sandbox.asaas.com/v3/payments?externalReference=${chargeId}&limit=100`);
      return Response.json({
        data: remote.map((payment) => ({
          id: `pay_${suffix}_${payment.number}`, installmentNumber: payment.number, value: payment.value,
          dueDate: payment.dueDate, status: payment.status, paymentDate: payment.paymentDate,
          invoiceUrl: invoiceUrl(payment.number), externalReference: chargeId, paymentLink: linkId,
        })),
      });
    });
    vi.stubGlobal("fetch", provider);

    session.userId = adminId;
    const form = new FormData();
    form.set("planId", planId);
    form.set("memberId", memberId);
    form.set("dueAt", "2027-03-10");
    expect(await issueCharges(tripId, { error: "" }, form)).toEqual({ error: "", success: true, issued: 1 });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/payments", "page");
    expect(await prisma.charge.findUniqueOrThrow({ where: { id: chargeId } })).toMatchObject({
      memberId, paymentPlanId: planId, amountCents: 12550, status: "PENDING", asaasPaymentLinkId: linkId, paymentUrl: linkUrl,
    });

    session.userId = participantId;
    const renderPage = async () => renderToStaticMarkup(await TripPaymentsPage({ params: Promise.resolve({ tripSlug: `finance-integration-${suffix}` }) }));
    const unboughtHtml = await renderPage();
    expect(unboughtHtml).toContain("Pendente");
    expect(unboughtHtml).toContain(`href="${linkUrl}"`);
    expect(unboughtHtml).toContain("1 cobrança pendente");
    expect(unboughtHtml).toContain('aria-label="Detalhes da cobrança: Parcela integração"');
    // Her own monthly reminder, on the day she was added to the plan; she has not allowed e-mail reminders yet.
    // The settings live in the charge's dialog, so they are rendered here on their own.
    const addedOn = Number(new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(8, 10));
    const { reminderDay } = await prisma.charge.findUniqueOrThrow({ where: { id: chargeId }, select: { reminderDay: true } });
    expect(reminderDay).toBe(addedOn);
    const reminderHtml = renderToStaticMarkup(React.createElement(ChargeReminderSettings, { chargeId, day: reminderDay, stopped: false, needsConsent: true }));
    expect(reminderHtml).toContain(`Lembrete mensal por e-mail todo dia ${addedOn}`);
    expect(reminderHtml).toContain("Parar lembretes");
    expect(reminderHtml).toContain('href="/settings/notifications"');

    const callback = (event: object, token = "integration-test-token") => POST(new Request("http://localhost/api/webhooks/asaas", {
      method: "POST", headers: { "Content-Type": "application/json", "asaas-access-token": token },
      body: JSON.stringify(event),
    }));
    const eventFor = (id: string, number: number) => ({
      id, event: "PAYMENT_RECEIVED",
      payment: { id: `pay_${suffix}_${number}`, externalReference: chargeId, paymentLink: linkId, value: 41.83 },
    });

    // The participant chose boleto in 3x and paid the first one.
    remote[0] = { ...remote[0], status: "RECEIVED", paymentDate: "2027-03-09" };
    const first = eventFor(`evt_${suffix}_1`, 1);
    expect((await callback(first, "invalid-token")).status).toBe(401);
    expect(await prisma.paymentEvent.count({ where: { chargeId } })).toBe(0);
    const response = await callback(first);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ result: "processed" });
    const replay = await callback(first);
    expect(await replay.json()).toEqual({ result: "duplicate" });
    expect(await prisma.charge.findUniqueOrThrow({ where: { id: chargeId } })).toMatchObject({
      status: "PENDING", paidAt: null, paymentUrl: invoiceUrl(2),
    });
    expect(await prisma.chargeInstallment.findMany({ where: { chargeId }, orderBy: { number: "asc" } })).toEqual([
      expect.objectContaining({ number: 1, amountCents: 4183, status: "PAID" }),
      expect.objectContaining({ number: 2, amountCents: 4183, status: "PENDING", invoiceUrl: invoiceUrl(2) }),
      expect.objectContaining({ number: 3, amountCents: 4184, status: "PENDING" }),
    ]);
    const partialHtml = await renderPage();
    // One row per installment; "Pagar" opens the next one's invoice.
    expect(partialHtml).toContain("Parcela integração · 1ª parcela");
    expect(partialHtml).toContain("Parcela integração · 3ª parcela");
    expect(partialHtml).toContain(`href="${invoiceUrl(2)}"`);

    remote[1] = { ...remote[1], status: "RECEIVED", paymentDate: "2027-04-08" };
    remote[2] = { ...remote[2], status: "RECEIVED", paymentDate: "2027-05-07" };
    const last = eventFor(`evt_${suffix}_3`, 3);
    expect(await (await callback(last)).json()).toEqual({ result: "processed" });

    // The link was closed once, on the first purchase.
    const deactivations = provider.mock.calls.filter(([url]) => String(url).endsWith(`/paymentLinks/${linkId}`));
    expect(deactivations).toHaveLength(1);
    expect(await prisma.paymentEvent.findMany({ where: { chargeId }, orderBy: { externalEventId: "asc" } })).toEqual([
      expect.objectContaining({ externalEventId: first.id, eventType: "PAYMENT_RECEIVED", payload: {
        id: first.id, event: first.event, payment: { id: first.payment.id, externalReference: chargeId, paymentLink: linkId },
      } }),
      expect.objectContaining({ externalEventId: last.id, eventType: "PAYMENT_RECEIVED" }),
    ]);
    expect(await prisma.charge.findUniqueOrThrow({ where: { id: chargeId } })).toMatchObject({
      status: "PAID", paidAt: new Date("2027-05-07T12:00:00Z"),
    });
    const paidHtml = await renderPage();
    expect(paidHtml).toContain("Paga");
    expect(paidHtml).not.toContain("Pendente");
    expect(paidHtml).toContain("Nada em aberto");
    expect(paidHtml).not.toContain(`href="${invoiceUrl(2)}"`);
    // Paid in full: no more reminders.
    expect(paidHtml).not.toContain("Lembrete mensal");
  });
});
