import { CredentialsSignin } from "next-auth";

import { consumeRateLimit, rateLimitKey, resetRateLimit, type RateLimitRule } from "@/lib/rate-limit";

const WINDOW_SECONDS = 15 * 60;
/** Attempts per normalized email; limits guessing against one account. */
export const LOGIN_EMAIL_RULE: RateLimitRule = { limit: 10, windowSeconds: WINDOW_SECONDS };
/** Attempts per client IP; limits spraying many accounts from one source. */
export const LOGIN_IP_RULE: RateLimitRule = { limit: 50, windowSeconds: WINDOW_SECONDS };

export class LoginRateLimited extends CredentialsSignin {
  code = "rate_limited";
}

/**
 * The hosting platform must overwrite these headers (Vercel does). Behind an
 * untrusted proxy the IP rule degrades, but the per-email rule still applies.
 */
export function clientIp(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
}

export function loginEmailKey(email: string): string {
  return rateLimitKey("login:email", email);
}

/** Counts a login attempt; throws LoginRateLimited when either limit is exceeded. */
export async function assertLoginAllowed(email: string, headers: Headers): Promise<void> {
  const ip = clientIp(headers);
  const [emailAllowed, ipAllowed] = await Promise.all([
    consumeRateLimit(loginEmailKey(email), LOGIN_EMAIL_RULE),
    ip ? consumeRateLimit(rateLimitKey("login:ip", ip), LOGIN_IP_RULE) : Promise.resolve(true),
  ]);
  if (!emailAllowed || !ipAllowed) {
    console.warn(JSON.stringify({ event: "login_rate_limited", scope: emailAllowed ? "ip" : "email" }));
    throw new LoginRateLimited();
  }
}

/** A successful login clears the account counter so the owner is not locked out later. */
export async function clearLoginAttempts(email: string): Promise<void> {
  await resetRateLimit(loginEmailKey(email));
}
