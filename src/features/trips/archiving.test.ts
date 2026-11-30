import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), updateMany: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.admin }));
vi.mock("@/lib/prisma", () => ({ prisma: { trip: { updateMany: mocks.updateMany } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { setTripArchived } from "./archiving";

describe("trip archiving", () => {
  beforeEach(() => {
    mocks.admin.mockResolvedValue({ role: "ADMIN", userId: "admin-1" });
    mocks.updateMany.mockResolvedValue({ count: 1 });
  });

  it("archives a trip without deleting data", async () => {
    await expect(setTripArchived("trip-1", true)).resolves.toEqual({ error: "", success: true });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "trip-1", memberships: { some: { userId: "admin-1", role: "ADMIN" } } },
      data: { archivedAt: expect.any(Date) },
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/dashboard");
  });

  it("restores an archived trip", async () => {
    await setTripArchived("trip-1", false);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "trip-1", memberships: { some: { userId: "admin-1", role: "ADMIN" } } },
      data: { archivedAt: null },
    });
  });

  it("rejects non-admin users", async () => {
    mocks.admin.mockRejectedValue(new ExpectedError("Administrator permissions required."));
    await expect(setTripArchived("trip-1", true)).resolves.toEqual({ error: expect.stringContaining("Apenas administradoras") });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a mutation if admin rights were revoked after the initial check", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(setTripArchived("trip-1", true)).resolves.toEqual({ error: expect.stringContaining("Apenas administradoras") });
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "trip-1", memberships: { some: { userId: "admin-1", role: "ADMIN" } } },
    }));
  });


  it("rejects invalid archive state", async () => {
    await expect(setTripArchived("trip-1", "yes" as unknown as boolean)).resolves.toEqual({ error: "Não foi possível alterar o arquivamento." });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});
