import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  updateMany: vi.fn(),
  findSlugs: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.admin }));
vi.mock("@/lib/prisma", () => ({ prisma: { trip: { updateMany: mocks.updateMany, findMany: mocks.findSlugs } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { saveTripChanges } from "./editing";

const draft = {
  name: "Viagem 2027",
  startsAt: "2027-05-10",
  endsAt: "2027-05-15",
  locationName: "Ibiúna",
  address: "",
  mapUrl: "", state: "", city: "", whatsappGroupUrl: "",
};

describe("editing trip details", () => {
  beforeEach(() => {
    mocks.admin.mockResolvedValue({ role: "ADMIN", userId: "admin-1", trip: { name: "Viagem 2027", slug: "viagem-2027" } });
    mocks.updateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.findSlugs.mockReset().mockResolvedValue([]);
  });

  it("allows a trip admin to update validated details", async () => {
    await expect(saveTripChanges("trip-1", draft)).resolves.toEqual({ error: "", success: true, slug: "viagem-2027" });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "trip-1", memberships: { some: { userId: "admin-1", role: "ADMIN" } } },
      data: {
        name: "Viagem 2027",
        startsAt: new Date("2027-05-10T12:00:00Z"),
        endsAt: new Date("2027-05-15T12:00:00Z"),
        locationName: "Ibiúna",
        address: null,
        mapUrl: null,
        state: null,
        city: null,
        whatsappGroupUrl: null,
      },
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/dashboard");
  });

  it("moves a renamed trip to the new name's slug, skipping slugs other trips use", async () => {
    mocks.findSlugs.mockResolvedValue([{ slug: "chapada-dos-veadeiros" }]);

    const result = await saveTripChanges("trip-1", { ...draft, name: "Chapada dos Veadeiros" });

    expect(result).toEqual({ error: "", success: true, slug: "chapada-dos-veadeiros-2" });
    expect(mocks.findSlugs).toHaveBeenCalledWith({
      where: { slug: { startsWith: "chapada-dos-veadeiros" }, NOT: { id: "trip-1" } },
      select: { slug: true },
    });
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ name: "Chapada dos Veadeiros", slug: "chapada-dos-veadeiros-2" }),
    }));
  });

  it("keeps the slug when the name is unchanged", async () => {
    await saveTripChanges("trip-1", { ...draft, locationName: "Outro lugar" });

    expect(mocks.findSlugs).not.toHaveBeenCalled();
    expect(mocks.updateMany.mock.calls[0][0].data).not.toHaveProperty("slug");
  });

  it("blocks non-admin users", async () => {
    mocks.admin.mockRejectedValue(new ExpectedError("Administrator permissions required."));
    await expect(saveTripChanges("trip-1", draft)).resolves.toEqual({ error: "Apenas administradoras podem editar esta viagem." });
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a mutation if admin rights were revoked after the initial check", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(saveTripChanges("trip-1", draft)).resolves.toEqual({ error: "Apenas administradoras podem editar esta viagem." });
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "trip-1", memberships: { some: { userId: "admin-1", role: "ADMIN" } } },
    }));
  });

  it("rejects invalid dates before updating", async () => {
    const result = await saveTripChanges("trip-1", { ...draft, endsAt: "2027-01-01" });
    expect(result.error).not.toBe("");
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

});
