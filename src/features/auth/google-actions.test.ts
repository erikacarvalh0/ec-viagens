import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }),
}));
vi.mock("@/lib/auth", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { signInWithGoogle } from "./google-actions";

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

});
