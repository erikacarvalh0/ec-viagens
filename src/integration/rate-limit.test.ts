import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { consumeRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== "1")("rate limit PostgreSQL integration", () => {
  const key = `test:${randomUUID()}`;
  // Run under a non-UTC session time zone: CI and Neon default to UTC, which
  // would hide a mismatch between SQL now() and Prisma's UTC timestamps.
  const setDatabaseTimeZone = (zone: string) =>
    prisma.$executeRawUnsafe(`ALTER DATABASE "${new URL(process.env.DATABASE_URL ?? "").pathname.slice(1)}" SET timezone TO '${zone}'`);

  beforeAll(async () => {
    await setDatabaseTimeZone("America/Sao_Paulo");
    await prisma.$disconnect();
    const [{ timezone }] = await prisma.$queryRaw<{ timezone: string }[]>`SELECT current_setting('TimeZone') AS timezone`;
    expect(timezone).toBe("America/Sao_Paulo");
  });
  afterAll(async () => {
    await resetRateLimit(key);
    await prisma.$executeRawUnsafe(`ALTER DATABASE "${new URL(process.env.DATABASE_URL ?? "").pathname.slice(1)}" RESET timezone`);
    await prisma.$disconnect();
  });

  it("allows up to the limit, including under concurrency, then blocks", async () => {
    const rule = { limit: 5, windowSeconds: 60 };
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeRateLimit(key, rule)));
    expect(results.filter(Boolean)).toHaveLength(5);
    await expect(consumeRateLimit(key, rule)).resolves.toBe(false);
  });

  it("starts a new window once the previous one has elapsed", async () => {
    await prisma.rateLimitBucket.update({ where: { key }, data: { windowStart: new Date(Date.now() - 120_000) } });
    await expect(consumeRateLimit(key, { limit: 5, windowSeconds: 60 })).resolves.toBe(true);
    await expect(prisma.rateLimitBucket.findUnique({ where: { key } })).resolves.toMatchObject({ count: 1 });
  });

  it("reset removes the bucket", async () => {
    await resetRateLimit(key);
    await expect(prisma.rateLimitBucket.findUnique({ where: { key } })).resolves.toBeNull();
  });
});
