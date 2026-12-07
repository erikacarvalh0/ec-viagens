import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("the menu leads to trip pickers, and inside a trip to that trip's pages, with the role held there", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "shell", "Sara Menu");
  const admin = await db.trip.create({ data: { name: "Shell Admin", slug: `shell-admin-${randomUUID()}`, memberships: { create: { userId: user.id, role: "ADMIN" } } } });
  const member = await db.trip.create({
    data: { name: "Shell Membro", slug: `shell-membro-${randomUUID()}`, memberships: { create: { userId: user.id, role: "MEMBER", titles: { create: { title: "VAN_COORDINATOR" } } } } },
  });
  try {
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await page.goto("/dashboard");
    await expect(nav.getByRole("link", { name: "Visão geral" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Meu espaço / Visão geral")).toBeVisible();

    // The trip list shows the role held in each trip, and that they are independent.
    await nav.getByRole("link", { name: "Viagens", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Suas próximas histórias." })).toBeVisible();
    await expect(page.getByRole("article").filter({ hasText: "Shell Membro" }).getByText("Responsável")).toBeVisible();
    await expect(page.getByText("Você administra Shell Admin e participa de Shell Membro. As permissões são independentes.")).toBeVisible();

    // Outside a trip, an area asks which trip.
    await nav.getByRole("link", { name: "Pagamentos" }).click();
    await expect(page.getByRole("heading", { name: "As contas, no contexto certo." })).toBeVisible();
    await page.getByRole("link", { name: "Gerenciar cobranças: Shell Admin" }).click();
    await expect(page).toHaveURL(`/trips/${admin.slug}/payments`);
    await expect(page.locator(".topbar").getByText("ADMIN", { exact: true })).toBeVisible();
    await expect(page.getByText("Shell Admin / Pagamentos")).toBeVisible();

    // Inside a trip, the menu stays in it.
    await nav.getByRole("link", { name: "Participantes" }).click();
    await expect(page).toHaveURL(`/trips/${admin.slug}/members`);
    await expect(nav.getByRole("link", { name: "Participantes" })).toHaveAttribute("aria-current", "page");

    // A member with a title is "Responsável", and sees her own group and payments.
    await page.goto(`/trips/${member.slug}/travel`);
    await expect(page.locator(".topbar").getByText("RESPONSÁVEL", { exact: true })).toBeVisible();
    await expect(page.getByText("A função não concede permissões de admin.")).toBeVisible();
    await nav.getByRole("link", { name: "Meus pagamentos" }).click();
    await expect(page).toHaveURL(`/trips/${member.slug}/payments`);
    await expect(page.getByRole("heading", { name: "Tudo certo com a sua parte." })).toBeVisible();

    // The account menu holds the profile, preferences and sign-out.
    await page.getByText("Olá, Sara").click();
    await page.getByRole("link", { name: "Meu perfil" }).click();
    await expect(page.getByText("Minha conta / Meu perfil")).toBeVisible();
  } finally {
    await db.trip.deleteMany({ where: { id: { in: [admin.id, member.id] } } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("on a phone the menu opens from the Menu button", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "shell-phone", "Paula Celular");
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    const toggle = page.getByRole("button", { name: "Menu" });
    const trips = page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Viagens", exact: true });
    await expect(trips).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await trips.click();
    await expect(page).toHaveURL("/trips");
    await expect(page.getByRole("heading", { name: "Sua próxima história começa aqui." })).toBeVisible();
    await expect(trips).toBeHidden();
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("while a page opens another, the loader covers only the content area", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "shell-loader", "Loader Test");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Sua próxima história começa aqui." })).toBeVisible();
    // Slow down the next page so the loader has time to show.
    await page.route("**/*", async (route) => {
      if (route.request().headers()["rsc"]) await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.getByRole("link", { name: "Histórico de viagens" }).click();
    const loader = page.locator(".shell__content").getByRole("status").filter({ hasText: "Carregando..." });
    await expect(loader).toBeVisible();
    // The menu stays usable meanwhile.
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Boas histórias ficam." })).toBeVisible();
    await expect(loader).toHaveCount(0);
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
