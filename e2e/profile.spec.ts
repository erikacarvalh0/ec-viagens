import { expect, type Page, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { caretAtEnd } from "./fields";
import { e2eDatabase, signInAs } from "./session";

/** The city search's matches (the state list's own options are left out). */
function cityOptions(page: Page) {
  return page.getByRole("listbox", { name: "Cidades" }).getByRole("option");
}

test("the profile picks the state, then searches its cities", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "profile");
  try {
    await page.goto("/settings/notifications");
    await expect(page).toHaveURL(/\/settings\/profile$/);
    // The Google account's e-mail shows and cannot be edited; communication preferences are available inline.
    await expect(page.getByLabel("E-mail da conta Google")).toHaveValue(user.email);
    await expect(page.getByLabel("E-mail da conta Google")).toBeDisabled();
    await expect(page.getByRole("checkbox", { name: /Autorizo lembretes de pagamento por e-mail/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Salvar preferência" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Preferências de comunicação" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sair da conta" })).toBeVisible();
    const state = page.getByLabel("Estado");
    const city = page.getByRole("combobox", { name: "Cidade" });
    const whatsapp = page.getByLabel("WhatsApp");
    const options = cityOptions(page);

    await expect(whatsapp).toHaveValue("55");
    await expect(city).toBeDisabled();

    // With nothing typed, the list shows every city, capital first.
    await state.selectOption("SP");
    await expect(city).toBeEditable();
    await city.click();
    await expect(options.first()).toHaveText("São Paulo");
    expect(await options.count()).toBeGreaterThan(600);

    // The search ignores accents; Enter picks the highlighted first match.
    await city.fill("sao jose dos c");
    await expect(options).toHaveText(["São José dos Campos"]);
    await city.press("Enter");
    await expect(city).toHaveValue("São José dos Campos");
    await expect(options).toHaveCount(0);
    await expect(whatsapp).toHaveValue("5512");

    // Names that start with the text come before names that contain it; arrows move.
    await city.fill("campi");
    await expect(options).toHaveText(["Campina do Monte Alegre", "Campinas", "Nova Campina"]);
    await city.press("ArrowDown");
    await city.press("Enter");
    await expect(city).toHaveValue("Campinas");
    await expect(whatsapp).toHaveValue("5519");

    // A new state clears the city; a click picks a match.
    await state.selectOption("RJ");
    await expect(city).toHaveValue("");
    await city.fill("niteroi");
    await options.filter({ hasText: "Niterói" }).click();
    await expect(city).toHaveValue("Niterói");
    await expect(whatsapp).toHaveValue("5521");

    // Tab selects the whole WhatsApp field; typing must keep the 55 and the DDD.
    await city.focus();
    await page.keyboard.press("Tab");
    await expect(whatsapp).toBeFocused();
    await caretAtEnd(whatsapp);
    await page.keyboard.type("987654321");
    await expect(whatsapp).toHaveValue("5521987654321");

    // Text that matches no city is not saved.
    await city.fill("cidade inventada");
    await expect(page.getByText("Nenhuma cidade encontrada com esse nome.")).toBeVisible();
    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Escolha uma cidade do estado selecionado.")).toBeVisible();

    // A name typed in full is matched on leaving the field; a typed number stays.
    await city.fill("rio de janeiro");
    await city.blur();
    await expect(city).toHaveValue("Rio de Janeiro");
    await expect(whatsapp).toHaveValue("5521987654321");

    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Perfil atualizado com sucesso.")).toBeVisible();
    await expect.poll(() => db.user.findUnique({
      where: { id: user.id },
      select: { state: true, city: true, whatsapp: true },
    })).toEqual({ state: "RJ", city: "Rio de Janeiro", whatsapp: "5521987654321" });
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("the profile keeps a state and city typed before the lists existed", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "profile-legacy");
  try {
    await db.user.update({ where: { id: user.id }, data: { state: "mg", city: "belo horizonte" } });
    await page.goto("/settings/profile");

    await expect(page.getByLabel("Estado")).toHaveValue("MG");
    await expect(page.getByRole("combobox", { name: "Cidade" })).toHaveValue("Belo Horizonte");
    // No number was saved, so the field offers only the DDI and the form sends none.
    await expect(page.getByLabel("WhatsApp")).toHaveValue("55");

    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Perfil atualizado com sucesso.")).toBeVisible();
    await expect.poll(() => db.user.findUnique({
      where: { id: user.id },
      select: { state: true, city: true, whatsapp: true },
    })).toEqual({ state: "MG", city: "Belo Horizonte", whatsapp: null });
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("the travel form saves the same state, city and WhatsApp fields", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "travel-location");
  const trip = await db.trip.create({ data: { name: "Travel location E2E", slug: `travel-location-e2e-${randomUUID()}` } });
  try {
    // Admins may leave the travel details blank, so only the location fields are filled.
    await db.tripMember.create({ data: { tripId: trip.id, userId: user.id, role: "ADMIN" } });
    await page.goto(`/trips/${trip.slug}/travel`);
    const city = page.getByRole("combobox", { name: "Cidade" });
    await page.getByLabel("Estado").selectOption("BA");
    await expect(city).toBeEditable();
    await city.fill("salvador");
    await city.press("Enter");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("5571");
    await page.getByLabel("WhatsApp").focus();
    await caretAtEnd(page.getByLabel("WhatsApp"));
    await page.keyboard.type("912345678");

    await page.getByRole("button", { name: "Salvar meu transporte" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(() => db.user.findUnique({
      where: { id: user.id },
      select: { state: true, city: true, whatsapp: true },
    })).toEqual({ state: "BA", city: "Salvador", whatsapp: "5571912345678" });
    // The form keeps showing what was saved.
    await expect(page.getByLabel("Estado")).toHaveValue("BA");
    await expect(city).toHaveValue("Salvador");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("5571912345678");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("communication preferences persist directly from the profile", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "profile-consent");
  try {
    await db.user.update({ where: { id: user.id }, data: { paymentReminderConsentAt: null } });
    await page.goto("/settings/profile");
    const consent = page.getByRole("checkbox", { name: /Autorizo lembretes de pagamento por e-mail/ });
    const save = page.getByRole("button", { name: "Salvar preferência" });
    const storedConsent = async () => Boolean((await db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { paymentReminderConsentAt: true },
    })).paymentReminderConsentAt);
    await expect(consent).not.toBeChecked();
    await consent.check();
    expect(await storedConsent()).toBe(false);
    await save.click();
    await expect(page.getByText("Preferência atualizada.")).toBeVisible();
    await expect.poll(storedConsent).toBe(true);
    await page.reload();
    await expect(consent).toBeChecked();
    await consent.uncheck();
    expect(await storedConsent()).toBe(true);
    await save.click();
    await expect(page.getByText("Preferência atualizada.")).toBeVisible();
    await expect.poll(storedConsent).toBe(false);
    await page.reload();
    await expect(consent).not.toBeChecked();
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
