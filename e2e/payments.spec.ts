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
    // Without a plan there is nothing to charge yet.
    await expect(page.getByRole("button", { name: "Emitir cobranças" })).toHaveCount(0);
    await page.getByRole("button", { name: "Novo plano" }).click();
    await page.getByLabel("Nome do plano").fill("Plano E2E");
    await page.getByLabel("Valor por participante (R$)").fill("100");
    await page.getByRole("button", { name: "Criar plano" }).click();
    await expect(page.getByText("Plano criado com sucesso!")).toBeVisible();
    const plan = await db.paymentPlan.findFirstOrThrow({ where: { tripId: trip.id } });
    await page.getByRole("dialog", { name: "Novo plano de pagamento" }).getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("button", { name: "Emitir cobranças" }).click();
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

const MOCK = "http://127.0.0.1:3101";
const MOCK_HEADERS = { access_token: "e2e-asaas-key" };

test("a failed link is issued again without a second charge, and participants see only their plans", async ({ page, context, browser, request }) => {
  test.setTimeout(60000);
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "payment-retry-admin", "Admin Pagamentos");
  const guestContext = await browser.newContext();
  const suffix = randomUUID().slice(0, 8);
  const [ana, bia] = [`Ana ${suffix}`, `Bia ${suffix}`];
  const trip = await db.trip.create({ data: { name: "Payment retry E2E", slug: randomUUID() } });
  const users = [admin.id];
  try {
    const anaUser = await signInAs(guestContext, db, "payment-retry-ana", ana);
    const biaUser = await db.user.create({ data: { name: bia, email: `bia-${suffix}@example.test` } });
    users.push(anaUser.id, biaUser.id);
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    await db.tripMember.create({ data: { tripId: trip.id, userId: anaUser.id, role: "MEMBER" } });
    const biaMember = await db.tripMember.create({ data: { tripId: trip.id, userId: biaUser.id, role: "MEMBER" } });

    await page.goto("/trips/" + trip.slug + "/payments");
    // A small amount allows fewer installments; the choice follows it.
    await page.getByRole("button", { name: "Novo plano" }).click();
    await page.getByLabel("Nome do plano").fill("Hospedagem");
    await page.getByLabel("Parcelamento").selectOption("12");
    await page.getByLabel("Valor por participante (R$)").fill("10");
    await expect(page.getByLabel("Parcelamento")).toHaveValue("2");
    await expect(page.getByRole("option", { name: "Em até 3x" })).toBeDisabled();
    await page.getByRole("button", { name: "Criar plano" }).click();
    await expect(page.getByText("Plano criado com sucesso!")).toBeVisible();
    await expect(page.getByLabel("Nome do plano")).toHaveValue("");
    await page.getByRole("dialog", { name: "Novo plano de pagamento" }).getByRole("button", { name: "Fechar" }).click();
    const createdPlan = page.locator("section", { has: page.getByRole("heading", { name: "Planos de pagamento" }) })
      .locator("tbody tr", { hasText: "Hospedagem" });
    await expect(createdPlan).toContainText("R$ 10,00");
    await expect(createdPlan).toContainText("Em até 2x");

    const plan = await db.paymentPlan.findFirstOrThrow({ where: { tripId: trip.id } });
    const other = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Transfer", amountCents: 5000 } });
    await db.charge.create({ data: { paymentPlanId: other.id, memberId: biaMember.id, amountCents: 5000, dueAt: new Date("2030-01-15T12:00:00Z"), reminderDay: 1 } });

    // Asaas fails for both: the charges stay, without a link.
    for (const memberName of [ana, bia]) {
      await request.post(MOCK + "/fixtures/failing-links", { headers: MOCK_HEADERS, data: { memberName, count: 1 } });
    }
    await page.reload();
    const issueForBoth = async () => {
      await page.getByRole("button", { name: "Emitir cobranças" }).click();
      await page.getByLabel("Plano de pagamento").selectOption(plan.id);
      await page.getByRole("checkbox", { name: ana }).check();
      await page.getByRole("checkbox", { name: bia }).check();
      await page.getByLabel("Data de vencimento").fill("2030-01-15");
      await page.getByRole("button", { name: "Gerar 2 cobranças no Asaas" }).click();
    };
    const chargeDialog = page.getByRole("dialog", { name: "Emitir cobranças" });
    await issueForBoth();
    await expect(page.getByText(`Não foi possível gerar o link para ${ana} e ${bia}.`)).toBeVisible();
    await chargeDialog.getByRole("button", { name: "Fechar" }).click();
    // Each charge's dialog offers to generate the missing link.
    for (const name of [ana, bia]) {
      await page.getByRole("button", { name: `Detalhes da cobrança: ${name} · Hospedagem` }).click();
      await expect(page.getByRole("dialog").getByRole("button", { name: "Gerar link de pagamento" })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).click();
    }

    // Issuing again links those same charges.
    await issueForBoth();
    await expect(page.getByText("2 cobranças emitidas.")).toBeVisible();
    const charges = await db.charge.findMany({ where: { paymentPlanId: plan.id } });
    expect(charges).toHaveLength(2);
    expect(charges.every((charge) => charge.asaasPaymentLinkId)).toBe(true);

    // Ana has no charge in "Transfer", so she does not see it.
    const guest = await guestContext.newPage();
    await guest.goto("http://127.0.0.1:3100/trips/" + trip.slug + "/payments");
    await expect(guest.getByRole("heading", { name: "Tudo certo com a sua parte." })).toBeVisible();
    await expect(guest.locator(".ec-table tbody")).toContainText("Hospedagem");
    await expect(guest.locator(".ec-table tbody")).not.toContainText("Transfer");
    await expect(guest.locator(".ec-metric", { hasText: "Em aberto" })).toContainText("R$ 10,00");

    // The admin filters the charges by plan, state and search.
    await page.getByRole("dialog", { name: "Emitir cobranças" }).getByRole("button", { name: "Fechar" }).click();
    const charged = page.locator("section", { has: page.getByRole("heading", { name: "Cobranças da viagem" }) }).locator("tbody tr");
    await expect(charged).toHaveCount(3);
    await page.getByLabel("Plano", { exact: true }).selectOption("Transfer");
    await expect(charged).toHaveCount(1);
    await expect(charged).toContainText(bia);
    await page.getByLabel("Plano", { exact: true }).selectOption("");
    await page.getByLabel("Buscar").fill(ana.toLowerCase());
    await page.getByLabel("Buscar").blur();
    await expect(charged).toHaveCount(1);
    await expect(charged).toContainText("Hospedagem");

    // Deleting a plan asks in a dialog, not the browser's confirm.
    await page.getByLabel("Buscar").fill("");
    await page.getByLabel("Buscar").blur();
    const transferRow = page.locator("section", { has: page.getByRole("heading", { name: "Planos de pagamento" }) })
      .locator("tbody tr", { hasText: "Transfer" });
    await transferRow.getByRole("button", { name: "Excluir plano" }).click();
    const confirm = page.getByRole("dialog", { name: "Excluir o plano “Transfer”?" });
    await expect(confirm).toContainText("A cobrança sem pagamento deste plano também é excluída");
    await confirm.getByRole("button", { name: "Voltar" }).click();
    expect(await db.paymentPlan.count({ where: { id: other.id } })).toBe(1);
    await transferRow.getByRole("button", { name: "Excluir plano" }).click();
    await confirm.getByRole("button", { name: "Excluir plano" }).click();
    await expect(transferRow).toHaveCount(0);
    await expect.poll(() => db.paymentPlan.count({ where: { id: other.id } })).toBe(0);
  } finally {
    await guestContext.close();
    await db.$transaction([
      db.charge.deleteMany({ where: { plan: { tripId: trip.id } } }),
      db.trip.delete({ where: { id: trip.id } }),
      db.user.deleteMany({ where: { id: { in: users } } }),
    ]);
    await db.$disconnect();
  }
});

test("card installments show as paid, with why", async ({ page, context, request }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "payment-card", "Cartao Teste");
  const trip = await db.trip.create({
    data: { name: "Card E2E", slug: randomUUID(), memberships: { create: { userId: user.id, role: "ADMIN" } } },
  });
  try {
    const member = await db.tripMember.findFirstOrThrow({ where: { tripId: trip.id } });
    const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Pacote", amountCents: 30000, maxInstallments: 3 } });
    const charge = await db.charge.create({
      data: { paymentPlanId: plan.id, memberId: member.id, amountCents: 30000, dueAt: new Date("2030-01-15T12:00:00Z"), reminderDay: 1, asaasPaymentLinkId: "card-link-" + trip.id },
    });
    // Asaas confirms every card installment at the purchase.
    const payments = [1, 2, 3].map((number) => ({
      id: randomUUID(), status: "CONFIRMED", value: 100, dueDate: `2030-0${number}-15`, installmentNumber: number,
      billingType: "CREDIT_CARD", externalReference: charge.id, paymentLink: charge.asaasPaymentLinkId,
    }));
    for (const payment of payments) {
      await request.post(MOCK + "/fixtures/payments", { headers: MOCK_HEADERS, data: payment });
    }
    const webhook = await request.post("/api/webhooks/asaas", {
      headers: { "asaas-access-token": "e2e-webhook-token" },
      data: { id: randomUUID(), event: "PAYMENT_CONFIRMED", payment: payments[0] },
    });
    expect(await webhook.json()).toEqual({ result: "processed" });

    await page.goto("/trips/" + trip.slug + "/payments");
    await expect(page.locator("tbody tr", { hasText: "Pacote · 3ª parcela" })).toContainText("Paga");
    await expect(page.getByText(/Parcelado no cartão de crédito/)).toBeVisible();
  } finally {
    await db.$transaction([
      db.charge.deleteMany({ where: { plan: { tripId: trip.id } } }),
      db.trip.delete({ where: { id: trip.id } }),
      db.user.delete({ where: { id: user.id } }),
    ]);
    await db.$disconnect();
  }
});
