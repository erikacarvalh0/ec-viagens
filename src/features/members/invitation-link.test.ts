import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hashToken, invitationUrl, newInvitationToken, openToken, sealToken } from "./invitation-link";

describe("invitation link", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", "link-test-secret");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps the hash and an encrypted copy of a new token", () => {
    const { token, tokenHash, tokenCiphertext } = newInvitationToken();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenHash).toBe(hashToken(token));
    expect(tokenCiphertext).toMatch(/^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(tokenCiphertext).not.toContain(token);
    expect(openToken(tokenCiphertext)).toBe(token);
  });

  it("encrypts the same token differently each time", () => {
    const token = "a".repeat(64);
    expect(sealToken(token)).not.toBe(sealToken(token));
  });

  it("cannot read a token with another AUTH_SECRET, a tampered value or nothing", () => {
    const sealed = sealToken("b".repeat(64))!;
    const [version, iv, tag, ciphertext] = sealed.split(".");
    const flipped = ciphertext.startsWith("A") ? `B${ciphertext.slice(1)}` : `A${ciphertext.slice(1)}`;
    expect(openToken([version, iv, tag, flipped].join("."))).toBeNull();
    expect(openToken(null)).toBeNull();
    expect(openToken("garbage")).toBeNull();
    vi.stubEnv("AUTH_SECRET", "another-secret");
    expect(openToken(sealed)).toBeNull();
  });

  it("keeps no copy without AUTH_SECRET", () => {
    vi.stubEnv("AUTH_SECRET", "");
    expect(newInvitationToken().tokenCiphertext).toBeNull();
  });

  it("builds the address from NEXT_PUBLIC_APP_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://viagens.example");
    expect(invitationUrl("c".repeat(64))).toBe(`https://viagens.example/invite/${"c".repeat(64)}`);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(invitationUrl("c".repeat(64))).toBeNull();
  });
});
