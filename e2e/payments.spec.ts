import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("issues a charge and reconciles a paid Asaas webhook", async ({ page, context, request }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "payment");
  const trip = await db.trip.create({
    data: { name: "Payment E2E", slug: randomUUID(), memberships: { create: { userId: user.id, role: "ADMIN" } } },
  });
  try {
    await page.goto("/trips/" + trip.slug + "/payments");
    await page.getByLabel("Nome do plano").fill("Plano E2E");
    await page.getByLabel("Valor (R$)").fill("100");
    await page.getByRole("button", { name: "Criar plano" }).click();
    await expect(page.getByText("Plano criado com sucesso!")).toBeVisible();
    const plan = await db.paymentPlan.findFirstOrThrow({ where: { tripId: trip.id } });
    await page.getByLabel("Plano de pagamento").selectOption(plan.id);
    await page.getByRole("button", { name: "Selecionar todas" }).click();
    await page.getByLabel("Data de vencimento").fill("2030-01-15");
    await page.getByRole("button", { name: "Gerar cobrança no Asaas" }).click();
    await expect(page.getByText("1 cobrança emitida.")).toBeVisible();
    const charge = await db.charge.findFirstOrThrow({ where: { paymentPlanId: plan.id } });
    expect(charge.asaasPaymentLinkId).toBeTruthy();
    const payment = { id: randomUUID(), status: "RECEIVED", value: 100, dueDate: "2030-01-15", externalReference: charge.id, paymentLink: charge.asaasPaymentLinkId };
    const fixture = await request.post("http://127.0.0.1:3101/fixtures/payments", { headers: { access_token: "e2e-asaas-key" }, data: payment });
    expect(fixture.ok()).toBeTruthy();
    const data = { id: randomUUID(), event: "PAYMENT_RECEIVED", payment };
    const headers = { "asaas-access-token": "e2e-webhook-token" };
    const webhook = await request.post("/api/webhooks/asaas", { headers, data });
    expect(await webhook.json()).toEqual({ result: "processed" });
    expect((await db.charge.findUniqueOrThrow({ where: { id: charge.id } })).status).toBe("PAID");
    const replay = await request.post("/api/webhooks/asaas", { headers, data });
    expect(await replay.json()).toEqual({ result: "duplicate" });
    const unauthorized = await request.post("/api/webhooks/asaas", { data });
    expect(unauthorized.status()).toBe(401);
  } finally {
    try {
      // Charges reference trip members with a restrictive foreign key.
      // Remove the financial fixtures before cascading the trip membership.
      await db.$transaction([
        db.charge.deleteMany({ where: { plan: { tripId: trip.id } } }),
        db.trip.delete({ where: { id: trip.id } }),
        db.user.delete({ where: { id: user.id } }),
      ]);
    } finally {
      await db.$disconnect();
    }
  }
});
