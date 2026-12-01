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
    const row = (name: string) => page.locator("div", { has: page.getByText(new RegExp(`^${name} —`)) }).last();
    // LB-05: no consent, no button to press.
    await expect(row("Bia Lembretes").getByRole("button", { name: "Agendar lembrete" })).toBeDisabled();
    await expect(row("Bia Lembretes").getByText("A participante ainda não autorizou lembretes por e-mail.")).toBeVisible();

    await row("Carla Lembretes").getByRole("button", { name: "Agendar lembrete" }).click();
    await expect(page.getByText("Lembrete agendado para amanhã ao meio-dia.")).toBeVisible();

    // LB-07: she withdraws consent; the reminder is cancelled and the admin is told.
    const guest = await guestContext.newPage();
    await guest.goto("http://127.0.0.1:3100/settings/notifications");
    await guest.getByLabel("Autorizo receber lembretes de pagamento desta aplicação por e-mail.").uncheck();
    await guest.getByRole("button", { name: "Salvar preferência" }).click();
    await expect(guest.getByText("Preferência atualizada.")).toBeVisible();
    await expect.poll(() => db.notification.findFirst({ where: { referenceId: carlaCharge.id }, select: { status: true } }))
      .toEqual({ status: "CANCELLED" });

    await page.reload();
    await expect(row("Carla Lembretes").getByText(/O lembrete agendado foi cancelado: a participante retirou a autorização/)).toBeVisible();
    await expect(row("Carla Lembretes").getByRole("button", { name: "Agendar lembrete" })).toBeDisabled();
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
