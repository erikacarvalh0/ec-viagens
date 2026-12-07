import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { hashToken, sealToken } from "../src/features/members/invitation-link";
import { E2E_AUTH_SECRET } from "./auth-secret";
import { e2eDatabase, signInAs } from "./session";

// Pending links are encrypted with the dev server's AUTH_SECRET.
process.env.AUTH_SECRET = E2E_AUTH_SECRET;

const WEEK = 7 * 24 * 60 * 60 * 1000;

test("admins copy a pending link again and see who accepted", async ({ page, context, browser }) => {
  test.setTimeout(90000);
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "invite-admin", "Admin Teste");
  const trip = await db.trip.create({ data: { name: "Participants E2E", slug: `participants-e2e-${randomUUID()}` } });
  const guestContext = await browser.newContext();
  let guestId = "";
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    const token = randomUUID().replaceAll("-", "").repeat(2);
    await db.invitation.create({
      data: { tripId: trip.id, tokenHash: hashToken(token), tokenCiphertext: sealToken(token), expiresAt: new Date(Date.now() + WEEK) },
    });

    await page.goto(`/trips/${trip.slug}/members`);
    // The only admin cannot stop being one.
    await page.getByRole("button", { name: "Gerenciar acesso: Admin Teste" }).click();
    const access = page.getByRole("dialog", { name: "Acesso e responsabilidade" });
    await expect(access.getByLabel("Papel na viagem")).toBeDisabled();
    await expect(access.getByText(/Única administradora/)).toBeVisible();
    await access.getByRole("button", { name: "Cancelar" }).click();

    await page.getByRole("link", { name: "Ver convites" }).click();
    await expect(page).toHaveURL(`/trips/${trip.slug}/members/invitations`);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:3100" });
    const table = page.getByRole("table", { name: "Convites gerados" });
    await expect(table.getByRole("columnheader", { name: "Link", exact: true })).toBeVisible();
    const pendingRow = table.getByRole("row").filter({ hasText: "Pendente" });
    await pendingRow.getByRole("button", { name: "Copiar link", exact: true }).click();
    await expect(pendingRow.getByRole("button", { name: "Link copiado!" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`http://127.0.0.1:3100/invite/${token}`);
    await expect(page.getByRole("dialog", { name: "Link do convite" })).toHaveCount(0);

    // Signed out, the link asks for Google; signed in, it asks to confirm.
    const guest = await guestContext.newPage();
    await guest.goto(`http://127.0.0.1:3100/invite/${token}`);
    await expect(guest.getByRole("heading", { name: "Você está na lista!" })).toBeVisible();
    await expect(guest.getByRole("button", { name: "Continuar com Google" })).toBeVisible();

    guestId = (await signInAs(guestContext, db, "invite-guest", "Convidada Teste")).id;
    await guest.goto(`http://127.0.0.1:3100/invite/${token}`);
    await expect(guest.getByRole("heading", { name: "Falta pouco para fazer parte." })).toBeVisible();
    await expect(guest.getByText(/Convite individual · uso único · válido até \d{2}\/\d{2}\/\d{4}\./)).toBeVisible();
    await guest.getByRole("button", { name: "Aceitar convite" }).click();
    await expect(guest).toHaveURL(/\/settings\/profile$/);
    await expect(guest.getByRole("checkbox", { name: /Autorizo lembretes de pagamento por e-mail/ })).not.toBeChecked();
    await expect(guest.getByRole("button", { name: "Salvar preferência" })).toBeVisible();
    await expect.poll(() => db.tripMember.count({ where: { tripId: trip.id, userId: guestId, role: "MEMBER" } })).toBe(1);

    await page.reload();
    const row = page.getByRole("row", { name: /Convidada Teste/ });
    await expect(row.getByText("Aceito")).toBeVisible();
    await expect(row.getByRole("button", { name: /Copiar link|Link copiado!/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mostrar link" })).toHaveCount(0);

    // The used link now shows the unavailable page, the same as an unknown one.
    await guest.goto(`http://127.0.0.1:3100/invite/${token}`);
    await expect(guest.getByRole("heading", { name: "Este convite não está mais disponível" })).toBeVisible();
    await expect(guest.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/dashboard");
  } finally {
    await guestContext.close();
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, guestId].filter(Boolean) } } });
    await db.$disconnect();
  }
});

test("an unknown invitation leads back home, and an archived trip says so", async ({ page, context, browser }) => {
  const db = e2eDatabase();
  const trip = await db.trip.create({
    data: { name: "Archived invite E2E", slug: `archived-invite-e2e-${randomUUID()}`, archivedAt: new Date() },
  });
  const user = await signInAs(context, db, "invite-archived");
  const anonymous = await browser.newContext();
  try {
    const visitor = await anonymous.newPage();
    await visitor.goto(`http://127.0.0.1:3100/invite/${"d".repeat(64)}`);
    await expect(visitor.getByRole("heading", { name: "Este convite não está mais disponível" })).toBeVisible();
    await expect(visitor.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/dashboard");

    const token = "e".repeat(64);
    await db.invitation.create({ data: { tripId: trip.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + WEEK) } });
    await page.goto(`/invite/${token}`);
    await expect(page.getByRole("heading", { name: "Esta viagem foi arquivada" })).toBeVisible();
    await expect(page.getByText(/fale com as administradoras da viagem/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Aceitar convite" })).toHaveCount(0);
  } finally {
    await anonymous.close();
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("titles show to the titled person, admins and whoever has a title", async ({ browser }) => {
  const db = e2eDatabase();
  const trip = await db.trip.create({ data: { name: "Titles E2E", slug: `titles-e2e-${randomUUID()}` } });
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  const users: string[] = [];
  try {
    const [plain, titled, admin] = await Promise.all([
      signInAs(contexts[0], db, "titles-plain", "Sem Titulo"),
      signInAs(contexts[1], db, "titles-titled", "Com Titulo"),
      signInAs(contexts[2], db, "titles-admin", "Admin Titulos"),
    ]);
    users.push(plain.id, titled.id, admin.id);
    await db.tripMember.create({ data: { tripId: trip.id, userId: plain.id, role: "MEMBER" } });
    const titledMember = await db.tripMember.create({ data: { tripId: trip.id, userId: titled.id, role: "MEMBER" } });
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    await db.memberTitle.create({ data: { memberId: titledMember.id, title: "VAN_COORDINATOR", description: "Organiza a van da ida" } });

    const visit = async (index: number) => {
      const page = await contexts[index].newPage();
      await page.goto(`http://127.0.0.1:3100/trips/${trip.slug}/members`);
      await expect(page.getByRole("heading", { name: "Grupo do Titles E2E" })).toBeVisible();
      return page;
    };
    const shownTitle = (page: Awaited<ReturnType<typeof visit>>) => page.getByText("Organiza a van da ida");
    await expect(shownTitle(await visit(0))).toHaveCount(0);
    await expect(shownTitle(await visit(1))).toBeVisible();
    await expect(shownTitle(await visit(2))).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
