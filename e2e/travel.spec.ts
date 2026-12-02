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
    await page.getByLabel("Meio de transporte até o local *").selectOption("Outros");
    await page.getByLabel("Qual meio de transporte? *").focus();
    await page.getByLabel("Origem da ida *").focus();
    await expect(page.getByText("Escreva qual é o meio de transporte.")).toBeVisible();
    await page.getByLabel("Qual meio de transporte? *").fill("Bicicleta");
    await expect(page.getByText("Escreva qual é o meio de transporte.")).toHaveCount(0);

    // Saving with fields missing shows every message and saves nothing.
    await page.getByRole("button", { name: "Salvar informações" }).click();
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
    await page.getByRole("button", { name: "Salvar informações" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(() => db.travelInfo.findFirst({
      where: { member: { userId: user.id } },
      select: { outboundOrigin: true, returnOrigin: true, transportMode: true },
    })).toEqual({ outboundOrigin: "Aeroporto de Viracopos", returnOrigin: "Ibiúna", transportMode: "Bicicleta" });

    // A saved transport typed under "Outros" comes back there.
    await page.reload();
    await expect(page.getByLabel("Meio de transporte até o local *")).toHaveValue("Outros");
    await expect(page.getByLabel("Qual meio de transporte? *")).toHaveValue("Bicicleta");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("offering a ride asks which legs, without an error before there is a chance to answer", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "travel-offer", "Olga Oferece");
  const trip = await db.trip.create({ data: { name: "Ride offer E2E", slug: `ride-offer-e2e-${randomUUID()}` } });
  try {
    // An admin, so the other fields may stay blank.
    await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role: "ADMIN" } });
    await page.goto(`/trips/${trip.slug}/travel`);
    const legs = page.getByRole("group", { name: "Em quais trechos?" });
    const error = page.getByText("Escolha pelo menos um trecho para oferecer carona.");
    await expect(legs).toHaveCount(0);

    await page.getByLabel("Ofereço carona", { exact: true }).check();
    await expect(legs.getByLabel("Na ida")).toBeVisible();
    // Moving on from the checkbox is not an error yet.
    await page.getByLabel("Quero compartilhar Uber").check();
    await expect(error).toHaveCount(0);

    // Saving without a leg is.
    await page.getByRole("button", { name: "Salvar informações" }).click();
    await expect(error).toBeVisible();
    expect(await db.travelInfo.count({ where: { member: { userId: user.id } } })).toBe(0);

    await legs.getByLabel("Na volta").check();
    await expect(error).toHaveCount(0);
    await page.getByRole("button", { name: "Salvar informações" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(() => db.travelInfo.findFirst({
      where: { member: { userId: user.id } },
      select: { offersRide: true, rideOutbound: true, rideReturn: true },
    })).toEqual({ offersRide: true, rideOutbound: false, rideReturn: true });

    await page.getByLabel("Ofereço carona", { exact: true }).uncheck();
    await expect(legs).toHaveCount(0);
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

    const page = await contexts[0].newPage();
    await page.goto(`http://127.0.0.1:3100/trips/${trip.slug}/travel`);
    const card = (title: string) => page.locator(".travel-groups .ec-card", { has: page.getByRole("heading", { name: title }) });
    await expect(card("Oferecem carona")).toContainText("Dora Motorista");
    await expect(card("Precisam de carona")).toContainText("Rita Carona (você)");
    await expect(card("Interessadas em van")).not.toContainText("Dora Motorista");

    // Choosing Uber puts her in that list as soon as it is saved.
    await page.getByLabel("Quero compartilhar Uber").check();
    await page.getByRole("button", { name: "Salvar informações" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect(card("Compartilhar Uber")).toContainText("Rita Carona (você)");

    const driverPage = await contexts[1].newPage();
    await driverPage.goto(`http://127.0.0.1:3100/trips/${trip.slug}/travel`);
    await expect(driverPage.locator(".travel-groups")).toContainText("Rita Carona");

    const adminPage = await contexts[2].newPage();
    await adminPage.goto(`http://127.0.0.1:3100/trips/${trip.slug}/travel`);
    await expect(adminPage.locator(".travel-groups .ec-card", { hasText: "Interessadas em van" })).toContainText("Dora Motorista");
    await expect(adminPage.getByText("Rita Carona: Carro — precisa de carona, quer compartilhar Uber")).toBeVisible();
    await expect(adminPage.getByText("Dora Motorista: Carro — oferece carona (ida), tem interesse em van")).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
