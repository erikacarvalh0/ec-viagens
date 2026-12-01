import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { e2eDatabase, signInAs } from "./session";

test("anonymous and unrelated authenticated users cannot access private photo APIs", async ({ page, context, request }) => {
  test.setTimeout(180000);
  const db = e2eDatabase();
  let userId = "";
  const trip = await db.trip.create({ data: { name: "Private API E2E", slug: `private-api-e2e-${randomUUID()}` } });
  const endpoint = `/api/trips/${trip.id}/photos`;
  const photo = `${endpoint}/${randomUUID()}`;
  try {
    expect((await request.get(photo)).status()).toBe(401);
    expect((await request.post(endpoint)).status()).toBe(401);
    userId = (await signInAs(context, db, "outsider", "Outside User")).id;
    expect((await page.request.get(photo)).status()).toBe(403);
    expect((await page.request.post(endpoint)).status()).toBe(403);
    for (const section of ["overview", "edit", "members", "travel", "photos", "payments", "payments/report", "payments/notifications"]) {
      const response = await page.request.get(`/trips/${trip.slug}/${section}`, { maxRedirects: 0 });
      expect([302, 303, 307, 308, 403, 404]).toContain(response.status());
      expect(await response.text()).not.toContain("Private API E2E");
    }
  } finally {
    await db.trip.delete({ where: { id: trip.id } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  }
});
