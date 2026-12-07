import { expect, test } from "@playwright/test";

import { e2eDatabase, signInAs } from "./session";

test("anonymous visitors are redirected from dashboard to Google login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(page.getByRole("heading", { name: "Bem-vinda à sua próxima viagem." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar com Google" })).toBeVisible();
  await expect(page.getByLabel("Senha")).toHaveCount(0);
  await expect(page.locator(".auth-card").getByRole("img", { name: "vamos juntas" })).toBeVisible();
  await expect(page.locator(".auth-card .auth-brand")).toHaveAttribute("viewBox", "0 0 228 118");
});

test("the old registration page keeps a safe invitation callback", async ({ page }) => {
  const invite = `/invite/${"a".repeat(64)}`;
  await page.goto(`/register?callbackUrl=${encodeURIComponent(invite)}`);
  await expect(page).toHaveURL(`/login?callbackUrl=${encodeURIComponent(invite)}`);
  await page.goto("/register?callbackUrl=https%3A%2F%2Fevil.example");
  await expect(page).toHaveURL(/\/login$/);
});

test("Continuar com Google starts OAuth at Google", async ({ page }) => {
  await page.route("https://accounts.google.com/**", route => route.abort());
  const authorize = page.waitForRequest(request => request.url().startsWith("https://accounts.google.com/"));
  await page.goto("/login");
  await page.getByRole("button", { name: "Continuar com Google" }).click();
  const url = new URL((await authorize).url());
  expect(url.searchParams.get("client_id")).toBe("e2e-google-client-id");
  expect(url.searchParams.get("redirect_uri")).toBe("http://127.0.0.1:3100/api/auth/callback/google");
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
});

test("a signed-in user reaches the dashboard and signs out", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "auth");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Sua próxima história começa aqui." })).toBeVisible();
    await expect(page.getByRole("link", { name: "vamos juntas" })).toBeVisible();
    await page.getByText(/^Olá, /).click();
    await expect(page.getByRole("link", { name: "Meu perfil" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Preferências de comunicação" })).toHaveCount(0);
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("a revoked session is signed out", async ({ page, context }) => {
  const db = e2eDatabase();
  const user = await signInAs(context, db, "auth-revoked");
  try {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Sua próxima história começa aqui." })).toBeVisible();
    await db.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});

test("privacy policy is accessible without authentication", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Política de privacidade" }).click();
  await expect(page).toHaveURL(/\/privacidade$/);
  await expect(page.getByRole("heading", { name: "Política de privacidade", exact: true })).toBeVisible();
});
