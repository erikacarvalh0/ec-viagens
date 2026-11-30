import NextAuth, { type NextAuthConfig } from "next-auth";
import { describe, expect, it, vi } from "vitest";

import { authorizeGoogleSignIn } from "@/features/auth/google-account";
import { prisma } from "@/lib/prisma";

vi.mock("next-auth", () => ({ default: vi.fn(() => ({})) }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock("@/features/auth/google-account", () => ({ authorizeGoogleSignIn: vi.fn() }));

import "./auth";

const authConfig = vi.mocked(NextAuth).mock.calls[0][0] as NextAuthConfig;
const jwtCallback = authConfig.callbacks!.jwt!;
const signInCallback = authConfig.callbacks!.signIn!;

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

  it("maps a Google sign-in to the local user and its session version", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: "user-1", sessionVersion: 7 } as never);
    const result = await jwtCallback({
      token: { sub: "google-sub-1" },
      account: { provider: "google", providerAccountId: "google-sub-1" },
      trigger: "signIn",
    } as never);
    expect(prisma.user.findUnique).toHaveBeenLastCalledWith({ where: { googleSubject: "google-sub-1" } });
    expect(result).toEqual({ sub: "google-sub-1", userId: "user-1", sessionVersion: 7, absoluteExpiresAt: expect.any(Number) });
  });

  it("refuses a Google sign-in without a local user", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    expect(await jwtCallback({
      token: {},
      account: { provider: "google", providerAccountId: "unknown" },
      trigger: "signIn",
    } as never)).toBeNull();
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

describe("sign-in callback", () => {
  it("sends Auth.js errors back to the login page", () => {
    expect(authConfig.pages).toMatchObject({ signIn: "/login", error: "/login" });
  });

  it("refuses every provider except Google", async () => {
    await expect(signInCallback({ account: { provider: "credentials" } } as never)).resolves.toBe(false);
    await expect(signInCallback({ account: { provider: "github" } } as never)).resolves.toBe(false);
    expect(authorizeGoogleSignIn).not.toHaveBeenCalled();
  });

  it("delegates Google sign-ins with the verified profile", async () => {
    vi.mocked(authorizeGoogleSignIn).mockResolvedValueOnce("/login?error=GoogleEmailInUse");

    await expect(signInCallback({
      account: { provider: "google", providerAccountId: "google-sub-1" },
      profile: { email: "ana@example.com", email_verified: true, name: "Ana" },
    } as never)).resolves.toBe("/login?error=GoogleEmailInUse");

    expect(authorizeGoogleSignIn).toHaveBeenCalledWith(
      { subject: "google-sub-1", email: "ana@example.com", emailVerified: true, name: "Ana" },
    );
  });
});
