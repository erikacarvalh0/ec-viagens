import { expect, test } from "@playwright/test";

import { e2eDatabase, signInAs } from "./session";

test("an unknown address offers a new trip to someone without trips", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "not-found-empty");
  try {
    await page.goto("/trips/nenhuma-viagem-com-este-endereco/overview");
    await expect(page.getByRole("heading", { name: "Não encontramos esta página" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Você ainda não tem viagens ativas." })).toBeVisible();
    await page.getByRole("button", { name: "Nova viagem" }).click();
    await expect(page.getByRole("dialog", { name: "Nova viagem" })).toBeVisible();
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
