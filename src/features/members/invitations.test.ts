import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireVerifiedEmail: vi.fn(),
  requireTripAdmin: vi.fn(),
  requireUserId: vi.fn(),
  create: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  upsert: vi.fn(),
  findMember: vi.fn(),
  findTrip: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/features/auth/verified-email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/auth/verified-email")>()),
  requireVerifiedEmail: mocks.requireVerifiedEmail,
}));
vi.mock("@/lib/session", () => ({
  requireUserId: mocks.requireUserId,
}));

vi.mock("@/features/members/permissions", () => ({
  requireTripAdmin: mocks.requireTripAdmin,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    invitation: {
      create: mocks.create,
      findUnique: mocks.findUnique,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  acceptInvitation,
  createInvitation,
  getInvitation,
} from "./invitations";

const validToken = "a".repeat(64);

describe("trip invitations", () => {
  beforeEach(() => {
    mocks.requireUserId.mockResolvedValue("user-b");
    mocks.transaction.mockImplementation(async (callback) =>
      callback({
        trip: { findUnique: mocks.findTrip },
        invitation: { updateMany: mocks.updateMany },
        tripMember: { upsert: mocks.upsert, findUnique: mocks.findMember },
      }),
    );
    mocks.findMember.mockResolvedValue(null);
    mocks.findTrip.mockResolvedValue({ archivedAt: null });
    mocks.findUnique.mockResolvedValue({
      id: "invitation",
      tripId: "trip-a",
      status: "PENDING",
      expiresAt: new Date(Date.now() + 60_000),
    });
    mocks.updateMany.mockResolvedValue({ count: 1 });
  });

  it("requires administrator permissions before creating an invitation", async () => {
    mocks.requireTripAdmin.mockRejectedValue(new Error("Forbidden"));

    await expect(createInvitation("trip-a")).rejects.toThrow("Forbidden");

    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("stores a token hash rather than the invitation secret", async () => {
    mocks.requireTripAdmin.mockResolvedValue({ id: "actor" });

    const token = await createInvitation("trip-a");
    const input = mocks.create.mock.lastCall?.[0];

    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(input.data.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(input.data.tokenHash).not.toBe(token);
  });

  it("does not query the database for malformed tokens", async () => {
    await expect(getInvitation("invalid")).resolves.toBeNull();

    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("rejects an expired invitation", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "invitation",
      tripId: "trip-a",
      status: "PENDING",
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(acceptInvitation(validToken)).rejects.toThrow(
      "This invitation is invalid or expired.",
    );

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("adds a member to the invited trip on redemption", async () => {
    await expect(acceptInvitation(validToken)).resolves.toBe("trip-a");

    expect(mocks.upsert).toHaveBeenCalledWith({
      where: {
        tripId_userId: { tripId: "trip-a", userId: "user-b" },
      },
      create: {
        tripId: "trip-a",
        userId: "user-b",
        role: "MEMBER",
      },
      update: {},
    });
  });

  it("allows only one concurrent redemption of a single-use invitation", async () => {
    let claimed = false;
    mocks.updateMany.mockImplementation(async () => {
      if (claimed) return { count: 0 };
      claimed = true;
      return { count: 1 };
    });
    const results = await Promise.allSettled([
      acceptInvitation(validToken),
      acceptInvitation(validToken),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });

  it("rejects a token already claimed by another request", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(acceptInvitation(validToken)).rejects.toThrow(
      "This invitation has already been used.",
    );

    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("revokes an individual invitation opened by someone already in the trip", async () => {
    mocks.findMember.mockResolvedValue({ id: "member-b" });

    await expect(acceptInvitation(validToken)).resolves.toBe("trip-a");

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "invitation", status: "PENDING" },
      data: { status: "REVOKED" },
    });
    expect(mocks.updateMany).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "ACCEPTED" }) }));
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("requires a verified email before claiming the invitation", async () => {
    const { EmailNotVerifiedError } = await import("@/features/auth/verified-email");
    mocks.requireVerifiedEmail.mockRejectedValueOnce(new EmailNotVerifiedError());

    await expect(acceptInvitation(validToken)).rejects.toBeInstanceOf(EmailNotVerifiedError);

    expect(mocks.requireVerifiedEmail).toHaveBeenCalledWith("user-b");
    expect(mocks.updateMany).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
