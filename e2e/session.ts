import type { BrowserContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { E2E_AUTH_SECRET } from "./auth-secret";

const COOKIE = "authjs.session-token";
const BASE_URL = "http://127.0.0.1:3100";

export function e2eDatabase(): PrismaClient {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/ec_viagens_e2e") {
    throw new Error("Requires isolated local ec_viagens_e2e database.");
  }
  return new PrismaClient();
}

/**
 * Login is Google-only, so browser tests cannot sign in through a form. This
 * creates a Google-style user and installs the same encrypted JWT session
 * cookie Auth.js would issue after the OAuth callback.
 */
export async function signInAs(context: BrowserContext, db: PrismaClient, prefix: string, name = "Browser Test") {
  const email = `${prefix}-${randomUUID()}@example.test`;
  const user = await db.user.create({
    data: { name, email, googleSubject: `e2e-${randomUUID()}`, emailVerifiedAt: new Date() },
  });
  // next-auth/jwt is ESM-only and Playwright loads specs as CommonJS.
  const { encode } = await import("next-auth/jwt");
  const value = await encode({
    salt: COOKIE,
    secret: E2E_AUTH_SECRET,
    token: {
      sub: user.id,
      name,
      email,
      userId: user.id,
      sessionVersion: user.sessionVersion,
      absoluteExpiresAt: Date.now() + 60 * 60 * 1000,
    },
  });
  await context.addCookies([{ name: COOKIE, value, url: BASE_URL, httpOnly: true, sameSite: "Lax" }]);
  return user;
}
