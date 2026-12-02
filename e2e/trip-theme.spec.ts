import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { generateTripPalette, TRIP_THEME_VERSION } from "../src/features/trips/theme";
import { e2eDatabase, signInAs } from "./session";

test("stored trip themes remain isolated and follow navigation", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "trip-theme");
  const trips: Array<{ id: string; slug: string; name: string; primary: string; brand: string }> = [];
  try {
    for (const [name, color] of [["Viagem verde", "#187F72"], ["Viagem azul", "#3265AD"]]) {
      const palette = generateTripPalette(color);
      const trip = await db.trip.create({
        data: {
          name, slug: randomUUID(), themeColor: color,
          themePalette: palette, themeVersion: TRIP_THEME_VERSION,
          memberships: { create: { userId: user.id, role: "ADMIN" } },
        },
      });
      trips.push({ id: trip.id, slug: trip.slug, name, primary: palette.primary, brand: palette.brandPrimary });
    }
    await page.goto("/trips");
    const shell = page.locator(".shell");
    const selector = page.getByLabel("Viagem atual");
    const primary = () => shell.evaluate((element) => getComputedStyle(element).getPropertyValue("--ec-primary").trim().toUpperCase());
    expect(await primary()).toBe("#7254CF");
    for (const trip of trips) {
      const card = page.locator(".ec-trip-card").filter({ has: page.getByRole("heading", { name: trip.name, exact: true }) });
      await expect(card).toBeVisible();
      expect(await card.evaluate((element) => getComputedStyle(element).getPropertyValue("--ec-primary").trim())).toBe(trip.primary);
    }
    await page.getByRole("link", { name: "Ver viagem: Viagem verde" }).click();
    await expect(selector).toHaveValue(trips[0].slug);
    await expect.poll(primary).toBe(trips[0].primary);
    const brand = page.locator(".brand__logo");
    const brandColor = () => brand.evaluate((element) => getComputedStyle(element).getPropertyValue("--ec-brand-primary").trim());
    await expect.poll(brandColor).toBe(trips[0].brand);
    await selector.selectOption(trips[1].slug);
    await expect(page).toHaveURL("/trips/" + trips[1].slug + "/overview");
    await expect.poll(primary).toBe(trips[1].primary);
    await expect.poll(brandColor).toBe(trips[1].brand);
    await page.reload();
    await expect.poll(primary).toBe(trips[1].primary);
    await selector.selectOption("");
    await expect(page).toHaveURL("/dashboard");
    await expect.poll(primary).toBe("#7254CF");
    await expect.poll(brandColor).toBe("");
  } finally {
    try {
      await db.trip.deleteMany({ where: { id: { in: trips.map((trip) => trip.id) } } });
      await db.user.delete({ where: { id: user.id } });
    } finally {
      await db.$disconnect();
    }
  }
});
