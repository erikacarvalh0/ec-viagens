import { describe, expect, it } from "vitest";

import { authCallbackPath, loginHref } from "./redirects";

describe("invitation registration redirects", () => {
  const invite = `/invite/${"a".repeat(64)}`;

  it("preserves a valid invitation path", () => {
    expect(authCallbackPath(invite)).toBe(invite);
    expect(loginHref(invite)).toBe(`/login?callbackUrl=${encodeURIComponent(invite)}`);
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/admin",
    `/invite/${"a".repeat(63)}`,
    `/invite/${"a".repeat(65)}`,
    `/invite/${"A".repeat(64)}`,
    `/invite/${"g".repeat(64)}`,
    `${invite}/`,
    `${invite}?next=https://evil.example`,
    `${invite}#fragment`,
    `https://evil.example${invite}`,
  ])("rejects unsafe or malformed callback %s", (callback) => {
    expect(authCallbackPath(callback)).toBe("/dashboard");
    expect(loginHref(callback)).toBe("/login");
  });

  it("preserves invitation tokens containing every hexadecimal digit", () => {
    const callback = `/invite/${"0123456789abcdef".repeat(4)}`;

    expect(authCallbackPath(callback)).toBe(callback);
    expect(loginHref(callback)).toBe(`/login?callbackUrl=${encodeURIComponent(callback)}`);
  });

  it("uses dashboard when no invitation is supplied", () => {
    expect(loginHref("")).toBe("/login");
  });
});
