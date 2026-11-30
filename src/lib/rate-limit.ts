import { createHash } from "node:crypto";

import { prisma } from "@/lib/prisma";

export type RateLimitRule = { limit: number; windowSeconds: number };

/** Hashes the identifying part of a key so buckets never store raw emails or IPs. */
export function rateLimitKey(scope: string, identifier: string): string {
  return `${scope}:${createHash("sha256").update(identifier).digest("hex")}`;
}

/**
 * Atomically counts one hit in a fixed window and reports whether it is allowed.
 * Backed by PostgreSQL so limits hold across serverless instances.
 */
export async function consumeRateLimit(key: string, rule: RateLimitRule): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" ("key", "windowStart", "count")
    VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."windowStart" <= now() - make_interval(secs => ${rule.windowSeconds}) THEN 1
        ELSE "RateLimitBucket"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimitBucket"."windowStart" <= now() - make_interval(secs => ${rule.windowSeconds}) THEN now()
        ELSE "RateLimitBucket"."windowStart"
      END
    RETURNING "count"`;
  const count = Number(rows[0]?.count);
  return Number.isFinite(count) && count <= rule.limit;
}

export async function resetRateLimit(key: string): Promise<void> {
  await prisma.rateLimitBucket.deleteMany({ where: { key } });
}
