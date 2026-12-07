import { expect, test } from "@playwright/test";
import { createHash, randomBytes, randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("only one of two authenticated users can redeem an invitation", async ({ browser }) => {
  test.setTimeout(90000);
  const db = e2eDatabase();
  const userIds: string[] = [];
  const trip = await db.trip.create({ data: { name: "Concurrent invite E2E", slug: `concurrent-invite-e2e-${randomUUID()}` } });
  const token = randomBytes(32).toString("hex");
  const contexts = await Promise.all([0, 1].map(() => browser.newContext()));
  const pages = await Promise.all(contexts.map(context => context.newPage()));
  try {
    await db.invitation.create({ data: { tripId: trip.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 600000) } });
    for (const [i, page] of pages.entries()) {
      const base = "http://127.0.0.1:3100";
      userIds.push((await signInAs(contexts[i], db, "invite", "Invite Browser Test")).id);
      await page.goto(base + "/invite/" + token);
      await expect(page.getByRole("button", { name: "Aceitar convite" })).toBeVisible();
    }
    await Promise.all(pages.map(page => page.getByRole("button", { name: "Aceitar convite" }).click()));
    await expect.poll(async () => db.tripMember.count({ where: { tripId: trip.id } })).toBe(1);
    await expect.poll(() => pages.filter(page => page.url().endsWith("/settings/profile")).length).toBe(1);
    const winner = pages.find(page => page.url().endsWith("/settings/profile"))!;
    await expect(winner.getByRole("checkbox", { name: /Autorizo lembretes de pagamento por e-mail/ })).toBeVisible();
    const loser = pages.find(page => !page.url().endsWith("/settings/profile"))!;
    await expect(loser.locator("form").getByRole("alert")).toContainText("Este convite expirou, já foi usado ou é inválido.");
    expect(await db.tripMember.count({ where: { tripId: trip.id } })).toBe(1);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  }
});

test("a shared link lists who joined, and an individual link opened by a member is revoked", async ({ browser }) => {
  test.setTimeout(90000);
  const db = e2eDatabase();
  const base = "http://127.0.0.1:3100";
  const trip = await db.trip.create({ data: { name: "Aceites E2E", slug: `aceites-e2e-${randomUUID()}` } });
  const hash = (token: string) => createHash("sha256").update(token).digest("hex");
  const sharedToken = randomBytes(32).toString("hex");
  const individualToken = randomBytes(32).toString("hex");
  const adminContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const userIds: string[] = [];
  try {
    const admin = await signInAs(adminContext, db, "accept-admin", "Admin Aceites");
    const guest = await signInAs(guestContext, db, "accept-guest", "Lia Aceites");
    userIds.push(admin.id, guest.id);
    await db.tripMember.create({ data: { tripId: trip.id, userId: admin.id, role: "ADMIN" } });
    const expiresAt = new Date(Date.now() + 600000);
    await db.invitation.create({ data: { tripId: trip.id, tokenHash: hash(sharedToken), expiresAt, shared: true, maxUses: 5 } });
    const individual = await db.invitation.create({ data: { tripId: trip.id, tokenHash: hash(individualToken), expiresAt } });

    // Lia joins through the shared link.
    const guestPage = await guestContext.newPage();
    await guestPage.goto(base + "/invite/" + sharedToken);
    await guestPage.getByRole("button", { name: "Aceitar convite" }).click();
    await expect(guestPage).toHaveURL(/\/settings\/profile$/);

    // Already in the trip, she opens an individual link: it is revoked, not used up.
    await guestPage.goto(base + "/invite/" + individualToken);
    await guestPage.getByRole("button", { name: "Aceitar convite" }).click();
    await expect.poll(async () => (await db.invitation.findUniqueOrThrow({ where: { id: individual.id } })).status).toBe("REVOKED");
    expect((await db.invitation.findUniqueOrThrow({ where: { id: individual.id } })).acceptedById).toBeNull();

    // The admin sees who joined through the shared link.
    const adminPage = await adminContext.newPage();
    await adminPage.goto(`${base}/trips/${trip.slug}/members/invitations`);
    const sharedRow = adminPage.locator("tbody tr", { hasText: "Compartilhável" });
    await expect(sharedRow).toContainText("1/5");
    await sharedRow.getByRole("button", { name: "Ver quem aceitou: 1 pessoa" }).click();
    const dialog = adminPage.getByRole("dialog", { name: "Aceito por" });
    await expect(dialog).toContainText("Lia Aceites");
    await expect(dialog).toContainText(guest.email);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await expect(adminPage.locator("tbody tr", { hasText: "Individual" })).toContainText("Revogado");
  } finally {
    await adminContext.close();
    await guestContext.close();
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  }
});
