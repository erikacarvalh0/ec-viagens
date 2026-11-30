import { beforeEach, describe, expect, it, vi } from "vitest";

const user = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { user } }));

import { GOOGLE_REDIRECTS, authorizeGoogleSignIn } from "./google-account";

const identity = { subject: "google-sub-1", email: " Ana@Example.com ", emailVerified: true, name: " Ana " };

describe("Google sign-in authorization", () => {
  beforeEach(() => {
    user.findUnique.mockResolvedValue(null);
    user.create.mockResolvedValue({});
    user.updateMany.mockResolvedValue({ count: 1 });
  });

  it.each([
    [{ ...identity, emailVerified: false }],
    [{ ...identity, emailVerified: "true" }],
    [{ ...identity, email: undefined }],
    [{ ...identity, subject: undefined }],
  ])("refuses unverified or incomplete identities", async (input) => {
    await expect(authorizeGoogleSignIn(input, null)).resolves.toBe(GOOGLE_REDIRECTS.unverified);
    expect(user.create).not.toHaveBeenCalled();
  });

  it("signs in the account already linked to the Google subject", async () => {
    user.findUnique.mockResolvedValueOnce({ id: "user-1" });
    await expect(authorizeGoogleSignIn(identity, null)).resolves.toBe(true);
    expect(user.findUnique).toHaveBeenCalledWith({ where: { googleSubject: "google-sub-1" }, select: { id: true } });
    expect(user.create).not.toHaveBeenCalled();
  });

  it("never links an existing account by email without an explicit intent", async () => {
    user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "password-user" });
    await expect(authorizeGoogleSignIn(identity, null)).resolves.toBe(GOOGLE_REDIRECTS.emailInUse);
    expect(user.findUnique).toHaveBeenLastCalledWith({ where: { email: "ana@example.com" }, select: { id: true } });
    expect(user.updateMany).not.toHaveBeenCalled();
    expect(user.create).not.toHaveBeenCalled();
  });

  it("creates a verified Google account with a normalized email", async () => {
    await expect(authorizeGoogleSignIn(identity, null)).resolves.toBe(true);
    expect(user.create).toHaveBeenCalledWith({ data: {
      googleSubject: "google-sub-1",
      email: "ana@example.com",
      name: "Ana",
      emailVerifiedAt: expect.any(Date),
    } });
    expect(user.create.mock.calls[0][0].data).not.toHaveProperty("passwordHash");
  });

  it("falls back to the email when Google has no usable name", async () => {
    await authorizeGoogleSignIn({ ...identity, name: "  " }, null);
    expect(user.create.mock.calls[0][0].data.name).toBe("ana@example.com");
  });

  it("reports a failure when account creation races or fails", async () => {
    user.create.mockRejectedValueOnce(new Error("P2002"));
    await expect(authorizeGoogleSignIn(identity, null)).resolves.toBe(GOOGLE_REDIRECTS.failed);
  });

  describe("with an explicit link intent", () => {
    it("attaches the subject only to the signed-in user without a Google identity", async () => {
      await expect(authorizeGoogleSignIn(identity, "user-1")).resolves.toBe(true);
      expect(user.updateMany).toHaveBeenCalledWith({
        where: { id: "user-1", googleSubject: null },
        data: { googleSubject: "google-sub-1" },
      });
      expect(user.create).not.toHaveBeenCalled();
    });

    it("links even when the Google email differs from the account email", async () => {
      user.findUnique.mockResolvedValueOnce(null);
      await expect(authorizeGoogleSignIn({ ...identity, email: "other@gmail.com" }, "user-1")).resolves.toBe(true);
      expect(user.findUnique).toHaveBeenCalledOnce();
    });

    it("refuses a Google account already linked to someone else", async () => {
      user.findUnique.mockResolvedValueOnce({ id: "user-2" });
      await expect(authorizeGoogleSignIn(identity, "user-1")).resolves.toBe(GOOGLE_REDIRECTS.linkInUse);
      expect(user.updateMany).not.toHaveBeenCalled();
    });

    it("is a no-op when the Google account is already linked to the same user", async () => {
      user.findUnique.mockResolvedValueOnce({ id: "user-1" });
      await expect(authorizeGoogleSignIn(identity, "user-1")).resolves.toBe(true);
      expect(user.updateMany).not.toHaveBeenCalled();
    });

    it.each([[{ count: 0 }], [new Error("unique violation")]])("reports a failed link", async (outcome) => {
      if (outcome instanceof Error) user.updateMany.mockRejectedValueOnce(outcome);
      else user.updateMany.mockResolvedValueOnce(outcome);
      await expect(authorizeGoogleSignIn(identity, "user-1")).resolves.toBe(GOOGLE_REDIRECTS.linkFailed);
    });

    it("returns to the profile when Google did not verify the email", async () => {
      await expect(authorizeGoogleSignIn({ ...identity, emailVerified: false }, "user-1")).resolves.toBe(GOOGLE_REDIRECTS.linkFailed);
    });
  });
});
