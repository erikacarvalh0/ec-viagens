import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { caretAtEnd } from "./fields";
import { e2eDatabase, signInAs } from "./session";

test("the travel form validates each field on blur and fills in the origins", async ({ page, context }) => {
  test.setTimeout(60000);
  const db = e2eDatabase();
  const user = await signInAs(context, db, "travel-form", "Ana Viagem");
  const trip = await db.trip.create({
    data: { name: "Travel form E2E", slug: `travel-form-e2e-${randomUUID()}`, locationName: "Ibiúna" },
  });
  try {
    await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role: "MEMBER" } });
    await page.goto(`/trips/${trip.slug}/travel`);

    // The return starts from the trip's location; the outbound waits for the city.
    await expect(page.getByLabel("Origem da volta *")).toHaveValue("Ibiúna");
    await expect(page.getByLabel("Origem da ida *")).toHaveValue("");

    // Leaving a required field empty shows its message right away. Retried
    // until the page is hydrated: before that, nothing listens for the blur.
    await expect(async () => {
      await page.getByLabel("Estado *").focus();
      await page.getByLabel("WhatsApp *").focus();
      await expect(page.getByText("Escolha o estado.")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByLabel("Data de ida *").focus();
    await expect(page.getByText("Informe o WhatsApp com DDD.")).toBeVisible();

    await page.getByLabel("Estado *").selectOption("SP");
    await expect(page.getByText("Escolha o estado.")).toHaveCount(0);
    const city = page.getByRole("combobox", { name: "Cidade *" });
    await expect(city).toBeEditable();
    await city.fill("campinas");
    await city.press("Enter");
    await expect(page.getByLabel("Origem da ida *")).toHaveValue("Campinas");

    // The tip explains what the origin is.
    await page.getByRole("button", { name: "Sobre a origem da ida" }).click();
    await expect(page.getByRole("tooltip")).toHaveText("Deixe aqui o aeroporto ou a rodoviária da sua passagem de ida.");

    // "Outros" asks what the transport is.
    await page.getByLabel("Modalidade *").selectOption("Outros");
    await page.getByLabel("Qual modalidade? *").focus();
    await page.getByLabel("Origem da ida *").focus();
    await expect(page.getByText("Escreva qual é o meio de transporte.")).toBeVisible();
    await page.getByLabel("Qual modalidade? *").fill("Bicicleta");
    await expect(page.getByText("Escreva qual é o meio de transporte.")).toHaveCount(0);

    // Saving with fields missing shows every message and saves nothing.
    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informe a data de ida.")).toBeVisible();
    await expect(page.getByText("Escolha o período de volta.")).toBeVisible();
    expect(await db.travelInfo.count({ where: { member: { userId: user.id } } })).toBe(0);

    await page.getByLabel("WhatsApp *").focus();
    await caretAtEnd(page.getByLabel("WhatsApp *"));
    await page.keyboard.type("987654321");
    await expect(page.getByLabel("WhatsApp *")).toHaveValue("5519987654321");
    await page.getByLabel("Data de ida *").fill("2027-01-10");
    await page.getByLabel("Período de ida *").selectOption("MORNING");
    await page.getByLabel("Data de volta *").fill("2027-01-15");
    await page.getByLabel("Período de volta *").selectOption("EVENING");
    await page.getByLabel("Origem da ida *").fill("Aeroporto de Viracopos");
    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(() => db.travelInfo.findFirst({
      where: { member: { userId: user.id } },
      select: { outboundOrigin: true, returnOrigin: true, transportMode: true },
    })).toEqual({ outboundOrigin: "Aeroporto de Viracopos", returnOrigin: "Ibiúna", transportMode: "Bicicleta" });

    // A saved transport typed under "Outros" comes back there.
    await page.reload();
    await expect(page.getByLabel("Modalidade *")).toHaveValue("Outros");
    await expect(page.getByLabel("Qual modalidade? *")).toHaveValue("Bicicleta");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("a ride is offered per leg, and offering on no leg is no offer", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "travel-offer", "Olga Oferece");
  const trip = await db.trip.create({ data: { name: "Ride offer E2E", slug: `ride-offer-e2e-${randomUUID()}` } });
  const saved = () => db.travelInfo.findFirst({
    where: { member: { userId: user.id } },
    select: { offersRide: true, rideOutbound: true, rideReturn: true },
  });
  try {
    // An admin, so the other fields may stay blank.
    await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role: "ADMIN" } });
    await page.goto(`/trips/${trip.slug}/travel`);
    await expect(page.getByRole("heading", { name: "Sua ida" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Seu retorno" })).toBeVisible();

    await page.getByLabel("Ofereço carona no retorno").check();
    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(saved).toEqual({ offersRide: true, rideOutbound: false, rideReturn: true });

    await page.reload();
    await expect(page.getByLabel("Ofereço carona no retorno")).toBeChecked();
    await page.getByLabel("Ofereço carona no retorno").uncheck();
    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(saved).toEqual({ offersRide: false, rideOutbound: false, rideReturn: false });
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("ride lists show the person's own choices and, to admins, everyone's", async ({ browser }) => {
  test.setTimeout(60000);
  const db = e2eDatabase();
  const trip = await db.trip.create({ data: { name: "Ride lists E2E", slug: `ride-lists-e2e-${randomUUID()}` } });
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  const users: string[] = [];
  try {
    const [rider, driver, admin] = await Promise.all([
      signInAs(contexts[0], db, "ride-rider", "Rita Carona"),
      signInAs(contexts[1], db, "ride-driver", "Dora Motorista"),
      signInAs(contexts[2], db, "ride-admin", "Alice Admin"),
    ]);
    users.push(rider.id, driver.id, admin.id);
    await db.user.update({ where: { id: rider.id }, data: { state: "SP", city: "Campinas", whatsapp: "5519987654321" } });
    const complete = {
      outboundAt: new Date("2027-01-10T12:00:00Z"), outboundPeriod: "MORNING" as const, outboundOrigin: "Campinas",
      returnAt: new Date("2027-01-15T12:00:00Z"), returnPeriod: "EVENING" as const, returnOrigin: "Ibiúna", transportMode: "Carro",
    };
    const riderMember = await db.tripMember.create({ data: { tripId: trip.id, userId: rider.id, role: "MEMBER" } });
    await db.travelInfo.create({ data: { memberId: riderMember.id, ...complete, needsRide: true } });
    const driverMember = await db.tripMember.create({ data: { tripId: trip.id, userId: driver.id, role: "MEMBER" } });
    await db.travelInfo.create({ data: { memberId: driverMember.id, ...complete, offersRide: true, rideOutbound: true, interestedVan: true } });
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    // Someone who has not informed her transport yet.
    const missing = await db.user.create({ data: { name: "Paula Pendente", email: `ride-missing-${randomUUID()}@example.test` } });
    users.push(missing.id);
    await db.tripMember.create({ data: { tripId: trip.id, userId: missing.id, role: "MEMBER" } });

    const page = await contexts[0].newPage();
    const group = `http://127.0.0.1:3100/trips/${trip.slug}/travel/group`;
    await page.goto(group);
    await expect(page.getByRole("heading", { name: "Vamos organizar o caminho do grupo." })).toBeVisible();
    const card = (p: typeof page, title: string) => p.locator(".travel-list", { has: p.getByRole("heading", { name: title }) });
    await expect(card(page, "Oferecem carona")).toContainText("Dora Motorista");
    await expect(card(page, "Oferecem carona")).toContainText("Somente ida");
    await expect(card(page, "Precisam de carona")).toContainText("Rita Carona (você)");
    // Only the lists about what she marked: no van or Uber list yet.
    await expect(card(page, "Interessados em van")).toHaveCount(0);
    await expect(card(page, "Compartilhar Uber")).toHaveCount(0);
    // No WhatsApp link to herself; Dora saved no number.
    await expect(page.locator(".travel-list__whatsapp")).toHaveCount(0);
    // The counts of offers show to everyone; lists she is not concerned by stay hidden.
    await expect(page.locator(".ec-metric", { hasText: "Oferecem carona" })).toContainText("1 na ida · 0 no retorno");
    await expect(page.locator(".ec-metric", { hasText: "Interesse em van" })).toContainText("Aparece para quem tem interesse em van");

    // Choosing Uber puts her in that list as soon as it is saved.
    await page.getByRole("link", { name: "Meu transporte" }).click();
    await page.getByLabel("Quero compartilhar Uber").check();
    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await page.goto(group);
    await expect(card(page, "Compartilhar Uber")).toContainText("Rita Carona (você)");

    const driverPage = await contexts[1].newPage();
    await driverPage.goto(group);
    await expect(card(driverPage, "Precisam de carona")).toContainText("Rita Carona");
    // Offering a ride, Dora reaches those who need one on WhatsApp...
    await expect(card(driverPage, "Precisam de carona").getByRole("link", { name: "WhatsApp de Rita Carona" }))
      .toHaveAttribute("href", "https://wa.me/5519987654321");
    // ...and does not see the offers list, which is for those needing a ride.
    await expect(card(driverPage, "Oferecem carona")).toHaveCount(0);

    const adminPage = await contexts[2].newPage();
    await adminPage.goto(group);
    await expect(card(adminPage, "Interessados em van")).toContainText("Dora Motorista");
    await expect(card(adminPage, "Informações pendentes")).toContainText("Alice Admin");
    await expect(card(adminPage, "Informações pendentes")).toContainText("Paula Pendente");
    // The admin sees every WhatsApp link.
    await expect(card(adminPage, "Precisam de carona").getByRole("link", { name: "WhatsApp de Rita Carona" })).toBeVisible();
    // The reminder: a WhatsApp message listing who is missing (not the admin herself)...
    const pendingCard = card(adminPage, "Informações pendentes");
    const whatsapp = await pendingCard.getByRole("link", { name: "Mensagem no WhatsApp" }).getAttribute("href");
    expect(decodeURIComponent(whatsapp!.replace("https://wa.me/?text=", ""))).toBe(
      "Oi! Vocês ainda não preencheram as informações de transporte para nossa viagem. Conseguem dar uma olhadinha?\n\n• Paula Pendente",
    );
    // ...and an e-mail to her.
    await pendingCard.getByRole("button", { name: "Enviar lembrete por e-mail" }).click();
    await expect(adminPage.getByText("Lembrete enviado para 1 pessoa.")).toBeVisible();
    const sent = await (await contexts[2].request.get("http://127.0.0.1:3101/fixtures/emails", { headers: { access_token: "e2e-asaas-key" } })).json();
    const email = sent.find((each: { to: string[] }) => each.to[0] === missing.email);
    expect(email.subject).toBe("Falta o seu transporte: Ride lists E2E");
    expect(email.text).toContain("Você ainda não preencheu suas informações de transporte para a viagem Ride lists E2E.");
    const row = (name: string) => adminPage.locator(".ec-table tbody tr", { hasText: name });
    await expect(row("Rita Carona")).toContainText("Carro");
    await expect(row("Rita Carona")).toContainText("precisa de carona, quer compartilhar Uber");
    await expect(row("Dora Motorista")).toContainText("oferece carona (ida), tem interesse em van");
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
