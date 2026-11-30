import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));

import { GOOGLE_LINK_COOKIE, consumeGoogleLinkIntent, setGoogleLinkIntent } from "./google-link";

describe("Google link intent", () => {
  beforeEach(() => jar.get.mockReturnValue(undefined));

  it("stores a short-lived, http-only intent for the user", async () => {
    await setGoogleLinkIntent("user-1");
    expect(jar.set).toHaveBeenCalledWith(GOOGLE_LINK_COOKIE, "user-1", expect.objectContaining({
      httpOnly: true, sameSite: "lax", maxAge: 600,
    }));
  });

  it("ignores sign-ins without an intent and skips the session lookup", async () => {
    const session = vi.fn();
    await expect(consumeGoogleLinkIntent(session)).resolves.toBeNull();
    expect(session).not.toHaveBeenCalled();
  });

  it("returns the user when the intent matches the current session, and clears it", async () => {
    jar.get.mockReturnValue({ value: "user-1" });
    await expect(consumeGoogleLinkIntent(async () => "user-1")).resolves.toBe("user-1");
    expect(jar.delete).toHaveBeenCalledWith(GOOGLE_LINK_COOKIE);
  });

  it.each([["user-2"], [undefined]])("rejects an intent that does not match the session (%s)", async (current) => {
    jar.get.mockReturnValue({ value: "user-1" });
    await expect(consumeGoogleLinkIntent(async () => current)).resolves.toBeNull();
    expect(jar.delete).toHaveBeenCalledWith(GOOGLE_LINK_COOKIE);
  });
});
