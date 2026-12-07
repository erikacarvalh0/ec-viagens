import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("sidebar selects a trip and restores generic navigation", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "sidebar");
  const trips = [];
  try {
    for (const name of ["Viagem A", "Viagem B"]) {
      trips.push(await db.trip.create({
        data: {
          name,
          slug: randomUUID(),
          memberships: { create: { userId: user.id, role: "ADMIN" } },
        },
      }));
    }
    await page.goto("/dashboard");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    const selector = nav.getByLabel("Viagem atual");
    await expect(selector).toHaveValue("");
    await expect(nav.getByRole("link", { name: "Participantes" })).toHaveAttribute("href", "/participants");

    for (const trip of trips) {
      const base = `/trips/${trip.slug}`;
      await selector.selectOption(trip.slug);
      await expect(page).toHaveURL(base + "/overview");
      await expect(selector).toHaveValue(trip.slug);
      await expect(nav.getByRole("link", { name: "Participantes" })).toHaveAttribute("href", base + "/members");
      await expect(nav.getByRole("link", { name: "Pagamentos" })).toHaveAttribute("href", base + "/payments");
      await expect(nav.getByRole("link", { name: "Transporte" })).toHaveAttribute("href", base + "/travel/group");
      await expect(nav.getByRole("link", { name: "Galeria" })).toHaveAttribute("href", base + "/photos");
      await nav.getByRole("link", { name: "Participantes" }).click();
      await expect(page).toHaveURL(base + "/members");
      await expect(selector).toHaveValue(trip.slug);
    }

    await selector.selectOption("");
    await expect(page).toHaveURL("/dashboard");
    await expect(selector).toHaveValue("");
    await expect(nav.getByRole("link", { name: "Transporte" })).toHaveAttribute("href", "/transport");
    await page.goto(`/trips/${trips[0].slug}/overview`);
    await expect(selector).toHaveValue(trips[0].slug);

    await nav.getByRole("link", { name: "Viagens", exact: true }).click();
    await page.getByRole("link", { name: /: Viagem B$/ }).click();
    await expect(page).toHaveURL(`/trips/${trips[1].slug}/overview`);
    await expect(selector).toHaveValue(trips[1].slug);
    await expect(nav.getByRole("link", { name: "Transporte" })).toHaveAttribute("href", `/trips/${trips[1].slug}/travel/group`);
  } finally {
    try {
      await db.trip.deleteMany({ where: { id: { in: trips.map((trip) => trip.id) } } });
      await db.user.delete({ where: { id: user.id } });
    } finally {
      await db.$disconnect();
    }
  }
});
