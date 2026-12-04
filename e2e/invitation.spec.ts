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
