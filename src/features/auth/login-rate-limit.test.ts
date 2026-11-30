import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ consume: vi.fn(), reset: vi.fn() }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit: mocks.consume,
  resetRateLimit: mocks.reset,
}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next-auth", () => ({ CredentialsSignin: class CredentialsSignin extends Error { code = "credentials"; } }));

import { CredentialsSignin } from "next-auth";

import {
  LOGIN_EMAIL_RULE,
  LOGIN_IP_RULE,
  assertLoginAllowed,
  clearLoginAttempts,
  clientIp,
  loginEmailKey,
} from "./login-rate-limit";

describe("login rate limiting", () => {
  beforeEach(() => mocks.consume.mockResolvedValue(true));

  it("counts the attempt against both the email and the client IP", async () => {
    await assertLoginAllowed("ana@example.com", new Headers({ "x-real-ip": "203.0.113.7" }));
    expect(mocks.consume).toHaveBeenCalledWith(loginEmailKey("ana@example.com"), LOGIN_EMAIL_RULE);
    expect(mocks.consume).toHaveBeenCalledWith(expect.stringMatching(/^login:ip:[a-f0-9]{64}$/), LOGIN_IP_RULE);
  });

  it("never stores the raw email or IP in bucket keys", async () => {
    await assertLoginAllowed("ana@example.com", new Headers({ "x-real-ip": "203.0.113.7" }));
    for (const [key] of mocks.consume.mock.calls) {
      expect(key).not.toContain("ana@example.com");
      expect(key).not.toContain("203.0.113.7");
    }
  });

  it("still limits by email when the client IP is unknown", async () => {
    await assertLoginAllowed("ana@example.com", new Headers());
    expect(mocks.consume).toHaveBeenCalledOnce();
  });

  it.each([[false, true], [true, false]])("rejects when a limit is exceeded (email %s, ip %s)", async (emailOk, ipOk) => {
    mocks.consume.mockResolvedValueOnce(emailOk).mockResolvedValueOnce(ipOk);
    const attempt = assertLoginAllowed("ana@example.com", new Headers({ "x-real-ip": "203.0.113.7" }));
    await expect(attempt).rejects.toBeInstanceOf(CredentialsSignin);
    await expect(assertLoginAllowed("ana@example.com", new Headers())).resolves.toBeUndefined();
  });

  it("exposes a client-safe error code", async () => {
    mocks.consume.mockResolvedValueOnce(false);
    await expect(assertLoginAllowed("ana@example.com", new Headers())).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("clears only the email counter", async () => {
    await clearLoginAttempts("ana@example.com");
    expect(mocks.reset).toHaveBeenCalledWith(loginEmailKey("ana@example.com"));
  });

  it("prefers x-real-ip and falls back to the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-real-ip": " 203.0.113.7 ", "x-forwarded-for": "198.51.100.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe("198.51.100.1");
    expect(clientIp(new Headers())).toBeNull();
  });
});
