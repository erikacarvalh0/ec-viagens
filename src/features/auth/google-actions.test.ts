import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }),
  requireUserId: vi.fn(),
  updateMany: vi.fn(),
  setIntent: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/session", () => ({ requireUserId: mocks.requireUserId }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { updateMany: mocks.updateMany } } }));
vi.mock("./google-link", () => ({ setGoogleLinkIntent: mocks.setIntent }));

import { linkGoogleAccount, signInWithGoogle, unlinkGoogleAccount } from "./google-actions";

const form = (callbackUrl: string) => {
  const data = new FormData();
  data.set("callbackUrl", callbackUrl);
  return data;
};

afterEach(() => vi.unstubAllEnvs());

describe("Google actions", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_GOOGLE_ID", "id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "secret");
    mocks.requireUserId.mockResolvedValue("user-1");
  });

  it("starts Google sign-in returning to a safe invitation path", async () => {
    const invite = `/invite/${"a".repeat(64)}`;
    await signInWithGoogle(form(invite));
    expect(mocks.signIn).toHaveBeenCalledWith("google", { redirectTo: invite });
  });

  it("never redirects to an arbitrary callback URL", async () => {
    await signInWithGoogle(form("https://evil.example/phish"));
    expect(mocks.signIn).toHaveBeenCalledWith("google", { redirectTo: "/dashboard" });
  });

  it("does not start OAuth when Google is not configured", async () => {
    vi.stubEnv("AUTH_GOOGLE_SECRET", "");
    await expect(signInWithGoogle(form(""))).rejects.toThrow("redirect:/login?error=GoogleFailed");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("records the link intent for the signed-in user before starting OAuth", async () => {
    await linkGoogleAccount();
    expect(mocks.setIntent).toHaveBeenCalledWith("user-1");
    expect(mocks.setIntent.mock.invocationCallOrder[0]).toBeLessThan(mocks.signIn.mock.invocationCallOrder[0]);
    expect(mocks.signIn).toHaveBeenCalledWith("google", { redirectTo: "/settings/profile?google=linked" });
  });

  it("unlinks only accounts that still have a password", async () => {
    mocks.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(unlinkGoogleAccount()).rejects.toThrow("redirect:/settings/profile?google=unlinked");
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "user-1", googleSubject: { not: null }, passwordHash: { not: null } },
      data: { googleSubject: null },
    });

    mocks.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(unlinkGoogleAccount()).rejects.toThrow("redirect:/settings/profile?google=failed");
  });
});
