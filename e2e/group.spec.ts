import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("an admin invites, gives a function and an admin role, and a participant sees the group", async ({ page, context, browser }) => {
  test.setTimeout(90000);
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "group-admin", "Mariana Grupo");
  const memberContext = await browser.newContext();
  const member = await signInAs(memberContext, db, "group-member", "Camila Grupo");
  const trip = await db.trip.create({ data: { name: "Grupo E2E", slug: `grupo-e2e-${randomUUID()}`, locationName: "Ibiúna, SP" } });
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    await db.tripMember.create({ data: { tripId: trip.id, userId: member.id } });

    await page.goto(`/trips/${trip.slug}/members`);
    await expect(page.getByText("Grupo E2E · 2 participantes · Ibiúna, SP")).toBeVisible();
    const metric = (label: string) => page.locator(".ec-metric").filter({ hasText: label });
    await expect(metric("Convites em aberto")).toContainText("0 convites");

    // Inviting: the link is shown once generated and the invitation is listed.
    await page.getByRole("link", { name: "Criar convite" }).click();
    await page.getByRole("button", { name: "Gerar convite individual" }).click();
    const share = page.getByRole("region", { name: "Pronto para compartilhar" });
    await expect(share.locator(".copy-field__value")).toContainText("/invite/");
    await expect(page.getByRole("table", { name: "Convites gerados" }).getByText("Pendente")).toBeVisible();
    await page.getByRole("button", { name: "Revogar convite" }).click();
    await expect(page.getByRole("table", { name: "Convites gerados" }).getByText("Revogado")).toBeVisible();

    // Access: a function, then the admin role.
    await page.goto(`/trips/${trip.slug}/members`);
    await page.getByRole("button", { name: "Gerenciar acesso: Camila Grupo" }).click();
    const access = page.getByRole("dialog", { name: "Acesso e responsabilidade" });
    await access.getByLabel("Responsabilidade").selectOption("VAN_COORDINATOR");
    await access.getByLabel("Descrição da função").fill("Organizar os horários de ida e retorno.");
    await access.getByRole("button", { name: "Salvar acesso" }).click();
    await expect(access).toBeHidden();
    const row = page.getByRole("row", { name: /Camila Grupo/ });
    await expect(row.getByText("Coordenação da van")).toBeVisible();
    await expect(metric("Responsabilidades")).toContainText("1 pessoa");

    await page.getByRole("button", { name: "Gerenciar acesso: Camila Grupo" }).click();
    await access.getByLabel("Papel na viagem").selectOption("ADMIN");
    await access.getByRole("button", { name: "Salvar acesso" }).click();
    await expect(row.getByText("Administradora")).toBeVisible();
    // Changing the role kept the function.
    await expect(row.getByText("Coordenação da van")).toBeVisible();
    await expect.poll(() => db.memberTitle.count({ where: { member: { tripId: trip.id } } })).toBe(1);

    // Back to participant, then her view: no metrics, no access management.
    await page.getByRole("button", { name: "Gerenciar acesso: Camila Grupo" }).click();
    await access.getByLabel("Papel na viagem").selectOption("MEMBER");
    await access.getByLabel("Responsabilidade").selectOption("");
    await access.getByRole("button", { name: "Salvar acesso" }).click();
    await expect(row.getByText("Sem função atribuída")).toBeVisible();

    const memberPage = await memberContext.newPage();
    await memberPage.goto(`http://127.0.0.1:3100/trips/${trip.slug}/members`);
    await expect(memberPage.getByRole("heading", { name: "Grupo do Grupo E2E" })).toBeVisible();
    await expect(memberPage.getByText("Participar e colaborar")).toBeVisible();
    for (const hidden of ["Criar convite", "Convites em aberto", "Ver convites"]) {
      await expect(memberPage.getByText(hidden)).toHaveCount(0);
    }
    await expect(memberPage.getByRole("button", { name: /Gerenciar acesso/ })).toHaveCount(0);
    await memberPage.goto(`http://127.0.0.1:3100/trips/${trip.slug}/members/invitations`);
    await expect(memberPage.getByRole("heading", { name: "Não encontramos esta página" })).toBeVisible();
    // Her own trips show as cards, as on the overview.
    await expect(memberPage.getByRole("link", { name: `Ver viagem: ${trip.name}` })).toHaveAttribute("href", `/trips/${trip.slug}/overview`);
  } finally {
    await memberContext.close();
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, member.id] } } });
    await db.$disconnect();
  }
});
