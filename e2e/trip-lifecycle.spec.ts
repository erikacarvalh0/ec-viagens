import { expect, test } from "@playwright/test";
import { e2eDatabase, signInAs } from "./session";

test("creates, edits, archives and restores a trip", async ({ page, context }) => {
  test.setTimeout(90000);
  const name = "Viagem E2E";
  const edited = "Viagem E2E atualizada";
  const db = e2eDatabase();
  await signInAs(context, db, "trip", "Trip Browser Test");
  await db.$disconnect();
  await page.goto("/dashboard");
  // A first trip starts from the empty state.
  await expect(page.getByRole("heading", { name: "Sua próxima história começa aqui." })).toBeVisible();
  await page.getByRole("button", { name: "Criar primeira viagem" }).click();
  await page.getByLabel("Nome da viagem *").fill(name);
  await page.getByLabel("Endereço").fill("Estrada dos Ipês, 120");
  await page.getByRole("button", { name: "Criar viagem", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  // The overview now shows the admin version, with the new trip featured.
  await expect(page.getByRole("heading", { name: "O próximo encontro está nas suas mãos." })).toBeVisible();
  await page.getByRole("link", { name: `Gerenciar viagem: ${name}` }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/trips\/viagem-e2e(-\d+)?\/overview$/);
  const oldOverview = page.url();
  await page.goto(oldOverview.replace(/\/overview$/, ""));
  await expect(page).toHaveURL(oldOverview);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Editar viagem" }).click();
  // The address given when creating the trip is kept.
  await expect(page.getByLabel("Endereço")).toHaveValue("Estrada dos Ipês, 120");
  // Nothing to save until a field changes, and again if it goes back.
  const save = page.getByRole("button", { name: "Salvar alterações" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Nome da viagem *").fill(edited);
  await expect(save).toBeEnabled();
  await page.getByLabel("Nome da viagem *").fill(name);
  await expect(save).toBeDisabled();
  await page.getByLabel("Nome da viagem *").fill(edited);
  await save.click();
  // Saving returns to the trip's page, at its new address.
  // The toast shows once: the "?salvo=1" that asked for it leaves the address.
  await expect(page).toHaveURL(/\/trips\/viagem-e2e-atualizada(-\d+)?\/overview$/);
  // A floating toast, not a notice in the page.
  await expect(page.locator(".ec-toast")).toHaveText("Viagem atualizada.");
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  // Saved without a rename, the form returns to the page its link was opened
  // from: the navigation loader must not take that for a pending navigation.
  await page.getByRole("link", { name: "Editar viagem" }).click();
  await page.getByLabel("Endereço").fill("Estrada dos Ipês, 121");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.locator(".ec-toast")).toHaveText("Viagem atualizada.");
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  await expect(page.locator(".shell-loader")).toHaveCount(0, { timeout: 5000 });
  // The old address stops working and points to the user's trips instead.
  await page.goto(oldOverview);
  await expect(page.getByRole("heading", { name: "Não encontramos esta página" })).toBeVisible();
  await page.getByRole("link", { name: `Ver viagem: ${edited}`, exact: true }).click();
  // The card also shows the name, so wait for the trip's own page.
  await expect(page).toHaveURL(/\/trips\/viagem-e2e-atualizada(-\d+)?\/overview$/);
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  const overview = page.url();
  await page.getByRole("button", { name: "Arquivar viagem", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: `Arquivar ${edited}?` });
  await confirm.getByRole("button", { name: "Arquivar viagem" }).click();
  await expect(confirm).toBeHidden();
  // The archived trip's page (layout 34).
  await expect(page.getByText(/Participantes, funções e deslocamentos são preservados/)).toBeVisible();
  await expect(page.getByRole("link", { name: `Ver registros: ${edited}` })).toBeVisible();
  // Without active trips, the overview offers a new one and lists the archived trip.
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Vamos planejar o próximo encontro?" })).toBeVisible();
  const past = page.locator("section", { has: page.getByRole("heading", { name: "Viagens arquivadas" }) });
  await expect(past.getByRole("link", { name: `Ver histórico: ${edited}` })).toBeVisible();
  await expect(past.locator(".ec-trip-card--secondary")).toHaveCount(1);
  await page.getByRole("link", { name: "Histórico de viagens" }).click();
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: `Ver histórico: ${edited}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nova viagem" })).toHaveCount(0);
  await page.goto(overview);
  await page.getByRole("button", { name: "Restaurar viagem" }).click();
  await expect(page.getByRole("button", { name: "Arquivar viagem", exact: true })).toBeVisible();
  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Buscar viagens" });
  await search.fill("nome inexistente");
  await expect(page.getByRole("heading", { name: edited, exact: true })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Nenhuma viagem encontrada para “nome inexistente”.");
  await search.fill(edited);
  await expect(page.getByRole("heading", { name: edited, exact: true })).toBeVisible();
  await page.goto(overview);
  await page.getByRole("link", { name: "Editar viagem" }).click();
  await page.getByRole("button", { name: "Excluir viagem" }).click();
  const remove = page.getByRole("button", { name: "Excluir viagem permanentemente" });
  await expect(remove).toBeDisabled();
  await page.getByLabel("Digite EXCLUIR para confirmar").fill("EXCLUIR");
  await remove.click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: edited, exact: true })).toHaveCount(0);
});
