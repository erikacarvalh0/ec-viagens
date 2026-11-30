import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { describe, expect, it, vi } from "vitest";

import { authorizeGoogleSignIn } from "@/features/auth/google-account";
import { consumeGoogleLinkIntent } from "@/features/auth/google-link";
import { assertLoginAllowed, clearLoginAttempts } from "@/features/auth/login-rate-limit";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

vi.mock("next-auth", () => ({ default: vi.fn(() => ({})) }));
vi.mock("next-auth/providers/credentials", () => ({ default: vi.fn((config) => config) }));
vi.mock("@/lib/password", () => ({ verifyPassword: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock("@/features/auth/google-account", () => ({ authorizeGoogleSignIn: vi.fn() }));
vi.mock("@/features/auth/google-link", () => ({ consumeGoogleLinkIntent: vi.fn() }));
vi.mock("@/features/auth/login-rate-limit", () => ({
  assertLoginAllowed: vi.fn(),
  clearLoginAttempts: vi.fn(),
}));

import "./auth";

const authorize = vi.mocked(Credentials).mock.calls[0][0].authorize!;
const jwtCallback = (vi.mocked(NextAuth).mock.calls[0][0] as NextAuthConfig).callbacks!.jwt!;
const signInCallback = (vi.mocked(NextAuth).mock.calls[0][0] as NextAuthConfig).callbacks!.signIn!;
const authConfig = vi.mocked(NextAuth).mock.calls[0][0] as NextAuthConfig;
const request = new Request("https://example.com/api/auth/callback/credentials");

describe("credentials input bounds", () => {
  it("rejects oversized emails before querying users or hashing", async () => {
    const domain = `${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(57)}.com`;

    await expect(authorize({
      email: `${"a".repeat(64)}@${domain}x`,
      password: "secure-password-123",
    }, request)).resolves.toBeNull();

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("rejects oversized passwords before querying users or hashing", async () => {
    await expect(authorize({
      email: "ana@example.com",
      password: "a".repeat(129),
    }, request)).resolves.toBeNull();

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(verifyPassword).not.toHaveBeenCalled();
  });
});

describe("session revocation", () => {
  it("rejects a session whose version was revoked", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ sessionVersion: 3 } as never);
    const token = { userId: "user-1", sessionVersion: 2, absoluteExpiresAt: Date.now() + 60000 };
    expect(await jwtCallback({ token, trigger: "update", session: {} } as never)).toBeNull();
  });

  it("preserves a session whose version matches the database", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ sessionVersion: 3 } as never);
    const token = { userId: "user-1", sessionVersion: 3, absoluteExpiresAt: Date.now() + 60000 };
    expect(await jwtCallback({ token, trigger: "update", session: {} } as never)).toEqual(token);
  });

  it("rejects tokens issued before session versioning", async () => {
    expect(await jwtCallback({ token: { userId: "user-1" }, trigger: "update", session: {} } as never)).toBeNull();
  });
  it("rejects sessions belonging to deleted users", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    const token = { userId: "deleted-user", sessionVersion: 1, absoluteExpiresAt: Date.now() + 60000 };
    expect(await jwtCallback({ token, trigger: "update", session: {} } as never)).toBeNull();
    expect(prisma.user.findUnique).toHaveBeenLastCalledWith({
      where: { id: "deleted-user" },
      select: { sessionVersion: true },
    });
  });

  it("copies the session version from a newly authenticated user", async () => {
    const token = { sub: "user-1" };
    const result = await jwtCallback({
      token,
      user: { id: "user-1", sessionVersion: 7 },
      trigger: "signIn",
    } as never);
    expect(result).toEqual({ sub: "user-1", userId: "user-1", sessionVersion: 7, absoluteExpiresAt: expect.any(Number) });
  });

  it("rejects an expired session even when its version matches", async () => {
    const token = { userId: "user-1", sessionVersion: 3, absoluteExpiresAt: Date.now() - 1 };
    expect(await jwtCallback({ token, trigger: "update" } as never)).toBeNull();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("rejects tokens without an authenticated user id", async () => {
    expect(await jwtCallback({ token: { sessionVersion: 1 }, trigger: "update" } as never)).toBeNull();
  });
});

describe("credentials rate limiting", () => {
  const user = { id: "user-1", name: "Ana", email: "ana@example.com", passwordHash: "hash", sessionVersion: 0 };

  it("checks limits with the normalized email and request headers before the lookup", async () => {
    vi.mocked(assertLoginAllowed).mockRejectedValueOnce(new Error("rate limited"));
    const limited = new Request("https://example.com/api/auth/callback/credentials", { headers: { "x-real-ip": "203.0.113.7" } });

    await expect(authorize({ email: " ANA@example.com ", password: "secure-password-123" }, limited)).rejects.toThrow("rate limited");

    expect(assertLoginAllowed).toHaveBeenCalledWith("ana@example.com", limited.headers);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("clears the account counter only after a successful login", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(user as never);
    vi.mocked(verifyPassword).mockResolvedValueOnce(false);
    await expect(authorize({ email: "ana@example.com", password: "wrong-password" }, request)).resolves.toBeNull();
    expect(clearLoginAttempts).not.toHaveBeenCalled();

    vi.mocked(verifyPassword).mockResolvedValueOnce(true);
    await expect(authorize({ email: "ana@example.com", password: "secure-password-123" }, request)).resolves.toMatchObject({ id: "user-1" });
    expect(clearLoginAttempts).toHaveBeenCalledWith("ana@example.com");
  });
});

describe("sign-in callback", () => {
  it("sends Auth.js errors back to the login page", () => {
    expect(authConfig.pages).toMatchObject({ signIn: "/login", error: "/login" });
  });

  it("allows credentials and refuses unknown providers", async () => {
    await expect(signInCallback({ account: { provider: "credentials" } } as never)).resolves.toBe(true);
    await expect(signInCallback({ account: { provider: "github" } } as never)).resolves.toBe(false);
    expect(authorizeGoogleSignIn).not.toHaveBeenCalled();
  });

  it("delegates Google sign-ins with the verified profile and any link intent", async () => {
    vi.mocked(consumeGoogleLinkIntent).mockResolvedValueOnce("user-1");
    vi.mocked(authorizeGoogleSignIn).mockResolvedValueOnce("/settings/profile?google=in-use");

    await expect(signInCallback({
      account: { provider: "google", providerAccountId: "google-sub-1" },
      profile: { email: "ana@example.com", email_verified: true, name: "Ana" },
    } as never)).resolves.toBe("/settings/profile?google=in-use");

    expect(authorizeGoogleSignIn).toHaveBeenCalledWith(
      { subject: "google-sub-1", email: "ana@example.com", emailVerified: true, name: "Ana" },
      "user-1",
    );
  });
});
