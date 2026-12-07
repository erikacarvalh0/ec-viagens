import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("the new trip form checks each field as the person leaves it", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "trip-blur");
  try {
    await page.goto("/dashboard");
    const open = page.getByRole("button", { name: "Criar primeira viagem" });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Nova viagem" });
    const name = page.getByLabel("Nome da viagem *");
    // The dialog takes the focus to its first field; Esc closes it and gives the focus back.
    await expect(name).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();

    await name.fill("ab");
    await expect(page.getByText("Informe um nome com pelo menos 3 caracteres.")).toHaveCount(0);
    await name.blur();
    await expect(page.getByText("Informe um nome com pelo menos 3 caracteres.")).toBeVisible();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    // The message goes away as the field is fixed.
    await name.fill("Retiro");
    await expect(page.getByText("Informe um nome com pelo menos 3 caracteres.")).toHaveCount(0);

    await page.getByLabel("Data de ida").fill("2027-01-10");
    await page.getByLabel("Data de retorno").fill("2027-01-05");
    await page.getByLabel("Data de retorno").blur();
    await expect(page.getByText("A data de retorno não pode ser anterior à data de ida.")).toBeVisible();

    // The map link shows up once there is a place.
    await expect(page.getByLabel("Link do mapa")).toHaveCount(0);
    await page.getByLabel("Destino").fill("Ibiúna, SP");
    await page.getByLabel("Link do mapa").fill("http://maps.example.com");
    await page.getByLabel("Link do mapa").blur();
    await expect(page.getByText("Informe um link HTTPS válido para o mapa.")).toBeVisible();

    await page.getByRole("button", { name: "Criar viagem", exact: true }).click();
    await expect(dialog).toBeVisible();
    expect(await db.tripMember.count({ where: { userId: user.id } })).toBe(0);
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("archived trips offer no invitation, and trips with charges no deletion", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "trip-rules");
  const trip = await db.trip.create({
    data: { name: "Trip rules E2E", slug: `trip-rules-e2e-${randomUUID()}`, archivedAt: new Date() },
  });
  try {
    const member = await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role: "ADMIN" } });
    await page.goto(`/trips/${trip.slug}/members`);
    await expect(page.getByText("Esta viagem está arquivada e não recebe novas participantes.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Convidar pessoa" })).toHaveCount(0);
    await page.goto(`/trips/${trip.slug}/members/invitations`);
    await expect(page.getByText("Esta viagem está arquivada e não recebe novas participantes.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Gerar convite individual" })).toHaveCount(0);

    await page.goto(`/trips/${trip.slug}/edit`);
    await page.getByRole("button", { name: "Excluir viagem" }).click();
    await expect(page.getByLabel("Digite EXCLUIR para confirmar")).toBeVisible();

    const plan = await db.paymentPlan.create({ data: { tripId: trip.id, name: "Hospedagem", amountCents: 10000 } });
    await db.charge.create({ data: { paymentPlanId: plan.id, memberId: member.id, amountCents: 10000, dueAt: new Date(), reminderDay: 10 } });
    await page.reload();
    await page.getByRole("button", { name: "Excluir viagem" }).click();
    const blocked = page.getByRole("dialog", { name: "Exclusão indisponível" });
    await expect(blocked.getByText("Há cobranças vinculadas à viagem. Para preservar os registros, prefira arquivar.")).toBeVisible();
    await expect(blocked.getByRole("button", { name: "Excluir indisponível" })).toBeDisabled();
    // Already archived: nothing else to offer.
    await expect(blocked.getByRole("button", { name: "Arquivar em vez disso" })).toHaveCount(0);
    await expect(page.getByLabel("Digite EXCLUIR para confirmar")).toHaveCount(0);
  } finally {
    // Charges keep their trip from being deleted.
    await db.charge.deleteMany({ where: { plan: { tripId: trip.id } } });
    await db.paymentPlan.deleteMany({ where: { tripId: trip.id } });
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("a photo address opened in the tab leads to a page, not a bare error", async ({ page, context, browser }) => {
  const db = e2eDatabase();
  const owner = await db.user.create({
    data: { name: "Owner", email: `owner-${randomUUID()}@example.test`, googleSubject: `e2e-${randomUUID()}` },
  });
  const trip = await db.trip.create({ data: { name: "Photo page E2E", slug: `photo-page-e2e-${randomUUID()}` } });
  const outsider = await signInAs(context, db, "photo-outsider");
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: owner.id, role: "ADMIN" } });
    const photo = await db.photo.create({
      data: { tripId: trip.id, uploadedById: owner.id, storageKey: `e2e/${randomUUID()}.jpg` },
    });
    const address = `/api/trips/${trip.id}/photos/${photo.id}`;

    // Someone outside the trip sees the "not found" page with their own trips.
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Não encontramos esta página" })).toBeVisible();
    await expect(page.getByText("O endereço pode ter mudado ou você não tem acesso no momento.")).toBeVisible();
    // Fetched (not opened in the tab), the address still answers 403.
    expect((await page.request.get(address)).status()).toBe(403);

    // Signed out, the address leads to the login.
    const anonymous = await browser.newContext();
    try {
      const anonymousPage = await anonymous.newPage();
      await anonymousPage.goto(`http://127.0.0.1:3100${address}`);
      await expect(anonymousPage).toHaveURL(/\/login$/);
    } finally {
      await anonymous.close();
    }
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, outsider.id] } } });
    await db.$disconnect();
  }
});

test("a trip keeps an optional city, state and WhatsApp group, shown on its page and card", async ({ page, context }) => {
  const db = e2eDatabase();
  const admin = await signInAs(context, db, "trip-city", "Admin Cidade");
  const trip = await db.trip.create({ data: { name: "Cidade E2E", slug: `cidade-e2e-${randomUUID()}`, locationName: "Sítio das Pedras" } });
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    await page.goto(`/trips/${trip.slug}/edit`);
    // The place stays free text; the state and city come from lists, as in the profile.
    await expect(page.getByLabel("Destino")).toHaveValue("Sítio das Pedras");
    await page.getByLabel("Estado").selectOption("SP");
    const city = page.getByRole("combobox", { name: "Cidade" });
    await expect(city).toHaveAttribute("placeholder", "Digite para buscar a cidade");
    await city.fill("Ibiuna");
    await page.getByRole("option", { name: "Ibiúna" }).click();
    await expect(city).toHaveValue("Ibiúna");
    const group = page.getByLabel("Grupo no WhatsApp");
    await group.fill("https://example.com/grupo");
    await group.blur();
    await expect(page.getByText("Cole o link de convite do grupo (https://chat.whatsapp.com/...).")).toBeVisible();
    await group.fill("https://chat.whatsapp.com/AbC123");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("status")).toContainText("Viagem atualizada.");

    const saved = await db.trip.findUniqueOrThrow({ where: { id: trip.id } });
    expect(saved).toMatchObject({ locationName: "Sítio das Pedras", state: "SP", city: "Ibiúna", whatsappGroupUrl: "https://chat.whatsapp.com/AbC123" });
    // The admin's page says where, and links to the group.
    await expect(page.getByText("Sítio das Pedras · Ibiúna, SP")).toBeVisible();
    await expect(page.getByRole("link", { name: "Grupo no WhatsApp" })).toHaveAttribute("href", "https://chat.whatsapp.com/AbC123");
    // A participant sees them under "Onde vamos nos encontrar".
    await db.tripMember.updateMany({ where: { tripId: trip.id, userId: admin.id }, data: { role: "MEMBER" } });
    await page.reload();
    await expect(page.locator(".meeting-place")).toContainText("Ibiúna, SP");
    await expect(page.getByRole("link", { name: "Entrar no grupo do WhatsApp" })).toHaveAttribute("href", "https://chat.whatsapp.com/AbC123");

    // The trip's card links to the group too, without opening the trip.
    await page.goto("/trips");
    await expect(page.locator(".ec-trip-card", { hasText: "Cidade E2E" })).toContainText("Sítio das Pedras · Ibiúna, SP");
    await expect(page.getByRole("link", { name: "Grupo no WhatsApp: Cidade E2E" })).toHaveAttribute("href", "https://chat.whatsapp.com/AbC123");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: admin.id } });
    await db.$disconnect();
  }
});

test("each gallery photo has a download icon", async ({ context, page }) => {
  const db = e2eDatabase();
  const trip = await db.trip.create({ data: { name: "Photo download E2E", slug: `photo-download-e2e-${randomUUID()}` } });
  const member = await signInAs(context, db, "photo-download", "Lia Fotos");
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: member.id, role: "MEMBER" } });
    const photo = await db.photo.create({
      data: { tripId: trip.id, uploadedById: member.id, storageKey: `e2e/${randomUUID()}.jpg`, caption: "Pôr do sol" },
    });

    await page.goto(`/trips/${trip.slug}/photos`);
    const download = page.getByRole("link", { name: "Baixar foto: Pôr do sol" });
    await expect(download).toHaveAttribute("href", `/api/trips/${trip.id}/photos/${photo.id}?download=1`);
    await expect(download).toHaveAttribute("download", "");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: member.id } });
    await db.$disconnect();
  }
});
