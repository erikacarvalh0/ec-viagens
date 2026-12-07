import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

// A trip a few weeks from now, so it is the next one whatever day the suite runs.
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

async function seed(context: BrowserContext, role: "admin" | "participant" | "responsible") {
  const db = e2eDatabase();
  const user = await signInAs(context, db, `overview-${role}`, "Rafa Visão");
  const other = await db.user.create({
    data: { name: "Outra Pessoa", email: `overview-other-${randomUUID()}@example.test`, googleSubject: `e2e-${randomUUID()}` },
  });
  const trip = await db.trip.create({
    data: { name: "Visão E2E", slug: `visao-e2e-${randomUUID()}`, locationName: "Ibiúna, SP", startsAt: inDays(30), endsAt: inDays(33) },
  });
  const mine = await db.tripMember.create({
    data: {
      tripId: trip.id, userId: user.id, role: role === "admin" ? "ADMIN" : "MEMBER",
      ...(role === "responsible" ? { titles: { create: { title: "VAN_COORDINATOR" } }, travel: { create: { interestedVan: true } } } : {}),
    },
  });
  const theirs = await db.tripMember.create({ data: { tripId: trip.id, userId: other.id, travel: { create: { interestedVan: true, transportMode: "Van" } } } });
  await db.invitation.create({ data: { tripId: trip.id, tokenHash: `overview-${randomUUID()}`, expiresAt: inDays(5) } });
  const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Hospedagem", amountCents: 24000 } });
  await db.charge.createMany({ data: [
    { paymentPlanId: plan.id, memberId: mine.id, amountCents: 24000, dueAt: inDays(10), reminderDay: 5 },
    { paymentPlanId: plan.id, memberId: theirs.id, amountCents: 24000, status: "PAID", dueAt: inDays(10), reminderDay: 5 },
  ] });
  const cleanup = async () => {
    await db.charge.deleteMany({ where: { plan: { tripId: trip.id } } });
    await db.paymentPlan.deleteMany({ where: { tripId: trip.id } });
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await db.$disconnect();
  };
  return { trip, cleanup };
}

const metric = (page: Page, label: string) => page.locator(".ec-metric").filter({ hasText: label });

test("an admin sees the next trip's group, finances and what needs attention", async ({ page, context }) => {
  const { trip, cleanup } = await seed(context, "admin");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "O próximo encontro está nas suas mãos." })).toBeVisible();
    await expect(metric(page, "Participantes da viagem")).toContainText("2 pessoas");
    await expect(metric(page, "Participantes da viagem")).toContainText("1 convite em aberto");
    await expect(metric(page, "Recebido na viagem")).toContainText("R$ 240,00");
    await expect(metric(page, "Recebido na viagem")).toContainText("50% do previsto");
    await expect(page.getByText("VOCÊ ADMINISTRA ESTA VIAGEM")).toBeVisible();
    const attention = page.getByRole("region", { name: "Atenção do administrador" });
    await expect(attention.getByText("2 pendências")).toBeVisible();
    await expect(attention.getByText("1 convite aguarda aceite")).toBeVisible();
    // Only the admin has no transport mode.
    await expect(attention.getByText("1 pessoa sem transporte informado")).toBeVisible();
    await attention.getByRole("link", { name: "Gerenciar convites →" }).click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/members`);
  } finally {
    await cleanup();
  }
});

test("a participant sees only their own charges and their pending transport", async ({ page, context }) => {
  const { trip, cleanup } = await seed(context, "participant");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Sua viagem, sem complicação." })).toBeVisible();
    await expect(metric(page, "Suas cobranças em aberto")).toContainText("R$ 240,00");
    await expect(metric(page, "Seu transporte")).toContainText("1 viagem");
    // Nothing about the group's finances.
    await expect(page.getByText("Recebido na viagem")).toHaveCount(0);
    const needs = page.getByRole("region", { name: "O que precisa de você" });
    await expect(needs.getByText("Como você vai para Ibiúna, SP?")).toBeVisible();
    await expect(page.getByRole("region", { name: "Seus pagamentos" }).getByText("Pendente")).toBeVisible();
    await needs.getByRole("link", { name: "Informar transporte →" }).click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/travel`);
  } finally {
    await cleanup();
  }
});

test("a van coordinator sees their role and the van interest they can see on the travel page", async ({ page, context }) => {
  const { cleanup } = await seed(context, "responsible");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Seu grupo conta com você." })).toBeVisible();
    await expect(page.getByText("Você coordena a van do Visão E2E.")).toBeVisible();
    await expect(metric(page, "Sua função no Visão E2E")).toContainText("Coordenar van");
    await expect(metric(page, "Interesse em van · Visão E2E")).toContainText("2 pessoas");
    await expect(page.getByText("Responsável · Van")).toBeVisible();
    await expect(page.getByRole("region", { name: "Sua responsabilidade" }).getByText("Seu deslocamento ainda está pendente")).toBeVisible();
  } finally {
    await cleanup();
  }
});
