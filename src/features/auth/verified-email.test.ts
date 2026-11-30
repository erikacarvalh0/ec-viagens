import { describe, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique } } }));

import { EmailNotVerifiedError, isEmailVerified, requireVerifiedEmail } from "./verified-email";

describe("verified email guard", () => {
  it("accepts users with a confirmed email", async () => {
    findUnique.mockResolvedValue({ emailVerifiedAt: new Date() });
    await expect(requireVerifiedEmail("user-1")).resolves.toBeUndefined();
    expect(findUnique).toHaveBeenCalledWith({ where: { id: "user-1" }, select: { emailVerifiedAt: true } });
  });

  it("rejects unverified and missing users", async () => {
    findUnique.mockResolvedValueOnce({ emailVerifiedAt: null }).mockResolvedValueOnce(null);
    await expect(requireVerifiedEmail("user-1")).rejects.toBeInstanceOf(EmailNotVerifiedError);
    await expect(isEmailVerified("missing")).resolves.toBe(false);
  });
});
