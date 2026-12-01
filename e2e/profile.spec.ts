import { expect, type Locator, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

/**
 * The field moves the caret past the prefix just after it gets focus; waits
 * for that, since Playwright types faster than a person.
 */
async function caretAtEnd(field: Locator) {
  const length = (await field.inputValue()).length;
  await expect.poll(() => field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]))
    .toEqual([length, length]);
}

test("the profile picks the state, then a city with its DDD", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "profile");
  try {
    await page.goto("/settings/profile");
    const state = page.getByLabel("Estado");
    const city = page.getByLabel("Cidade");
    const whatsapp = page.getByLabel("WhatsApp");

    await expect(whatsapp).toHaveValue("55");
    await expect(city).toBeDisabled();

    await state.selectOption("SP");
    await expect(city).toBeEnabled();
    await expect(city.locator("option").nth(1)).toHaveText("São Paulo");

    await city.selectOption("Campinas");
    await expect(whatsapp).toHaveValue("5519");

    // The city list follows the state, and the DDD follows the city while no number is typed.
    await state.selectOption("RJ");
    await expect(city).toHaveValue("");
    await expect(city.locator("option").nth(1)).toHaveText("Rio de Janeiro");
    await city.selectOption("Niterói");
    await expect(whatsapp).toHaveValue("5521");

    // Tab selects the whole field; typing must keep the 55 and the DDD.
    await city.focus();
    await page.keyboard.press("Tab");
    await expect(whatsapp).toBeFocused();
    await caretAtEnd(whatsapp);
    await page.keyboard.type("987654321");
    await expect(whatsapp).toHaveValue("5521987654321");
    await city.selectOption("Rio de Janeiro");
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
    await expect(page.getByLabel("Cidade")).toHaveValue("Belo Horizonte");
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
    await page.getByLabel("Estado").selectOption("BA");
    await expect(page.getByLabel("Cidade")).toBeEnabled();
    await page.getByLabel("Cidade").selectOption("Salvador");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("5571");
    await page.getByLabel("WhatsApp").focus();
    await caretAtEnd(page.getByLabel("WhatsApp"));
    await page.keyboard.type("912345678");

    await page.getByRole("button", { name: "Salvar informações" }).click();
    await expect(page.getByText("Informações salvas!")).toBeVisible();
    await expect.poll(() => db.user.findUnique({
      where: { id: user.id },
      select: { state: true, city: true, whatsapp: true },
    })).toEqual({ state: "BA", city: "Salvador", whatsapp: "5571912345678" });
    // The form keeps showing what was saved.
    await expect(page.getByLabel("Estado")).toHaveValue("BA");
    await expect(page.getByLabel("Cidade")).toHaveValue("Salvador");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("5571912345678");
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
