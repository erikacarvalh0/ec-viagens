import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("reminders wait for consent, and admins learn when a participant withdraws it", async ({ page, context, browser }) => {
  test.setTimeout(60000);
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "reminders-admin", "Admin Lembretes");
  const guestContext = await browser.newContext();
  const trip = await db.trip.create({ data: { name: "Reminders E2E", slug: randomUUID() } });
  const users = [admin.id];
  try {
    const withdrawing = await signInAs(guestContext, db, "reminders-carla", "Carla Lembretes");
    const pending = await db.user.create({ data: { name: "Bia Lembretes", email: `bia-${randomUUID()}@example.test` } });
    users.push(withdrawing.id, pending.id);
    await db.user.update({ where: { id: withdrawing.id }, data: { paymentReminderConsentAt: new Date() } });
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Pacote", amountCents: 10000 } });
    const chargeFor = async (userId: string) => {
      const member = await db.tripMember.create({ data: { tripId: trip.id, userId, role: "MEMBER" } });
      return db.charge.create({
        data: { paymentPlanId: plan.id, memberId: member.id, amountCents: 10000, dueAt: new Date("2030-01-15T12:00:00Z"), reminderDay: 1, paymentUrl: "https://example.test/pay" },
      });
    };
    await chargeFor(pending.id);
    const carlaCharge = await chargeFor(withdrawing.id);

    await page.goto("/trips/" + trip.slug + "/payments");
    const dialog = page.getByRole("dialog");
    const details = async (name: string) => {
      await page.getByRole("button", { name: `Detalhes da cobrança: ${name} · Pacote` }).click();
      return dialog;
    };
    // Bia has not allowed reminders, so scheduling one stays off.
    await expect((await details("Bia Lembretes")).getByRole("button", { name: "Agendar lembrete" })).toBeDisabled();
    await expect(dialog.getByText("A participante ainda não autorizou lembretes por e-mail.")).toBeVisible();
    await dialog.getByRole("button", { name: "Fechar" }).click();

    await (await details("Carla Lembretes")).getByRole("button", { name: "Agendar lembrete" }).click();
    await expect(dialog.getByText("Lembrete agendado para amanhã ao meio-dia.")).toBeVisible();
    await dialog.getByRole("button", { name: "Fechar" }).click();

    // LB-07: she withdraws consent; the reminder is cancelled and the admin is told.
    const guest = await guestContext.newPage();
    await guest.goto("http://127.0.0.1:3100/settings/notifications");
    await guest.getByLabel("Autorizo lembretes de pagamento por e-mail").uncheck();
    await guest.getByRole("button", { name: "Salvar preferência" }).click();
    await expect(guest.getByText("Preferência atualizada.")).toBeVisible();
    await expect.poll(() => db.notification.findFirst({ where: { referenceId: carlaCharge.id }, select: { status: true } }))
      .toEqual({ status: "CANCELLED" });

    await page.reload();
    await expect(page.locator("tbody tr", { hasText: "Carla Lembretes" })).toContainText("Lembrete cancelado");
    await details("Carla Lembretes");
    await expect(dialog.getByRole("status").filter({ hasText: "O lembrete agendado foi cancelado" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Agendar lembrete" })).toBeDisabled();
    await page.goto("/trips/" + trip.slug + "/payments/notifications");
    await expect(page.getByText("Motivo: A participante retirou a autorização de lembretes por e-mail.")).toBeVisible();
  } finally {
    await guestContext.close();
    const charges = await db.charge.findMany({ where: { plan: { tripId: trip.id } }, select: { id: true } });
    await db.$transaction([
      db.notification.deleteMany({ where: { referenceId: { in: charges.map((charge) => charge.id) } } }),
      db.charge.deleteMany({ where: { plan: { tripId: trip.id } } }),
      db.trip.delete({ where: { id: trip.id } }),
      db.user.deleteMany({ where: { id: { in: users } } }),
    ]);
    await db.$disconnect();
  }
});

test("admins see that a charge without a payment link gets no reminders", async ({ page, context }) => {
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "reminders-nolink-admin", "Admin Sem Link");
  const trip = await db.trip.create({ data: { name: "Reminders no link E2E", slug: randomUUID() } });
  const users = [admin.id];
  try {
    const dani = await db.user.create({ data: { name: "Dani Sem Link", email: `dani-${randomUUID()}@example.test`, paymentReminderConsentAt: new Date() } });
    users.push(dani.id);
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    const member = await db.tripMember.create({ data: { tripId: trip.id, userId: dani.id, role: "MEMBER" } });
    const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Pacote", amountCents: 10000 } });
    // Saved while Asaas failed: open, but without a link.
    await db.charge.create({ data: { paymentPlanId: plan.id, memberId: member.id, amountCents: 10000, dueAt: new Date("2030-01-15T12:00:00Z"), reminderDay: 1 } });

    await page.goto("/trips/" + trip.slug + "/payments");
    await expect(page.locator("tbody tr", { hasText: "Dani Sem Link" })).toContainText("Sem link: não recebe lembretes");
    await page.getByRole("button", { name: "Detalhes da cobrança: Dani Sem Link · Pacote" }).click();
    await expect(page.getByRole("dialog").getByText("Sem link de pagamento, a participante não recebe lembretes por e-mail.")).toBeVisible();
  } finally {
    await db.$transaction([
      db.charge.deleteMany({ where: { plan: { tripId: trip.id } } }),
      db.trip.delete({ where: { id: trip.id } }),
      db.user.deleteMany({ where: { id: { in: users } } }),
    ]);
    await db.$disconnect();
  }
});
