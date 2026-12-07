import { expect, test, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

/** A trip with an admin or member signed in, another member, an open invitation and charges. */
async function seed(context: BrowserContext, role: "ADMIN" | "MEMBER") {
  const db = e2eDatabase();
  const user = await signInAs(context, db, `trip-page-${role}`, "Rafa Página");
  const other = await db.user.create({
    data: { name: "Outra Pessoa", email: `trip-page-other-${randomUUID()}@example.test`, googleSubject: `e2e-${randomUUID()}` },
  });
  const trip = await db.trip.create({
    data: {
      name: "Página E2E", slug: `pagina-e2e-${randomUUID()}`, locationName: "Ibiúna, SP",
      address: "Estrada dos Ipês, 120 · Ibiúna, SP", mapUrl: "https://maps.example.com/ipes",
      startsAt: new Date("2027-01-22T12:00:00Z"), endsAt: new Date("2027-01-25T12:00:00Z"),
    },
  });
  const mine = await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role } });
  const theirs = await db.tripMember.create({ data: { tripId: trip.id, userId: other.id, travel: { create: { transportMode: "Carro" } } } });
  await db.invitation.create({ data: { tripId: trip.id, tokenHash: `trip-page-${randomUUID()}`, expiresAt: inDays(5) } });
  const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Hospedagem", amountCents: 30000 } });
  await db.charge.createMany({ data: [
    { paymentPlanId: plan.id, memberId: mine.id, amountCents: 30000, status: "PAID", dueAt: inDays(10), reminderDay: 5 },
    { paymentPlanId: plan.id, memberId: theirs.id, amountCents: 30000, dueAt: inDays(-3), reminderDay: 5, status: "OVERDUE" },
  ] });
  const cleanup = async () => {
    await db.charge.deleteMany({ where: { plan: { tripId: trip.id } } });
    await db.paymentPlan.deleteMany({ where: { tripId: trip.id } });
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await db.$disconnect();
  };
  return { db, trip, cleanup };
}

test("an admin sees the trip's summary, reaches its pages and archives it instead of deleting", async ({ page, context }) => {
  const { db, trip, cleanup } = await seed(context, "ADMIN");
  try {
    await page.goto(`/trips/${trip.slug}/overview`);
    await expect(page.getByText("Ibiúna, SP · 22 a 25 de janeiro de 2027 · Você administra esta viagem.")).toBeVisible();
    const metric = (label: string) => page.locator(".ec-metric").filter({ hasText: label });
    await expect(metric("Participantes")).toContainText("2 pessoas");
    await expect(metric("Participantes")).toContainText("1 convite aguarda aceite");
    await expect(metric("Valor previsto")).toContainText("R$ 600,00");
    await expect(metric("Valor previsto")).toContainText("R$ 300,00 já recebidos");
    await expect(metric("Pendente total")).toContainText("Inclui R$ 300,00 em atraso");
    const attention = page.getByRole("region", { name: "Atenção do administrador" });
    await expect(attention.getByText("1 pessoa sem transporte informado")).toBeVisible();
    await page.getByRole("link", { name: "Relatório financeiro" }).click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/payments/report`);

    // Deleting is blocked by the charges; archiving is offered instead.
    await page.goto(`/trips/${trip.slug}/edit`);
    await page.getByRole("button", { name: "Excluir viagem" }).click();
    const blocked = page.getByRole("dialog", { name: "Exclusão indisponível" });
    await blocked.getByRole("button", { name: "Arquivar em vez disso" }).click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/overview`);
    await expect(page.getByText("Ibiúna, SP · 22 a 25 de janeiro de 2027 · Viagem arquivada")).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar viagem" })).toHaveCount(0);
    await expect.poll(async () => (await db.trip.findUnique({ where: { id: trip.id } }))?.archivedAt).not.toBeNull();
  } finally {
    await cleanup();
  }
});

test("a participant sees the trip's details and no group numbers", async ({ page, context }) => {
  const { trip, cleanup } = await seed(context, "MEMBER");
  try {
    await page.goto(`/trips/${trip.slug}/overview`);
    await expect(page.getByText("Tudo sobre a viagem e os acessos para organizar o grupo.")).toBeVisible();
    const place = page.getByRole("region", { name: "Onde vamos nos encontrar" });
    await expect(place.getByText("Estrada dos Ipês, 120 · Ibiúna, SP")).toBeVisible();
    await expect(place.getByText("22 a 25 de janeiro de 2027 · 4 dias com o grupo")).toBeVisible();
    await expect(place.getByRole("link", { name: "Abrir mapa" })).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("navigation", { name: "Áreas da viagem" }).getByRole("link", { name: "Visão da viagem" })).toHaveAttribute("aria-current", "page");
    for (const hidden of ["Valor previsto", "Atenção do administrador", "R$", "Editar viagem", "Arquivar viagem"]) {
      await expect(page.getByText(hidden)).toHaveCount(0);
    }
    await page.getByRole("link", { name: "Transporte", exact: true }).first().click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/travel/group`);
  } finally {
    await cleanup();
  }
});
