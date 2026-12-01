import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { trip: { findMany: mocks.findMany } } }));

import { availableTripSlug, slugify, withTripSlug } from "./slug";

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed on slug", { code: "P2002", clientVersion: "test" });
}

describe("trip slugs", () => {
  beforeEach(() => mocks.findMany.mockReset().mockResolvedValue([]));

  it.each([
    ["Chapada dos Veadeiros 2027!", "chapada-dos-veadeiros-2027"],
    ["  São João — Açores & Ilhas  ", "sao-joao-acores-ilhas"],
    ["Ubatuba", "ubatuba"],
    ["!!!", "viagem"],
    ["🏖️", "viagem"],
  ])("turns %j into %j", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it("limits the slug to 60 characters without a trailing dash", () => {
    const slug = slugify(`${"a".repeat(59)} b`);
    expect(slug).toBe("a".repeat(59));
  });

  it("uses the next free numeric suffix when the name is taken", async () => {
    mocks.findMany.mockResolvedValue([{ slug: "ubatuba" }, { slug: "ubatuba-2" }, { slug: "ubatuba-sul" }]);

    await expect(availableTripSlug("Ubatuba")).resolves.toBe("ubatuba-3");
    expect(mocks.findMany).toHaveBeenCalledWith({ where: { slug: { startsWith: "ubatuba" } }, select: { slug: true } });
  });

  it("retries with a fresh slug when another trip took it first", async () => {
    mocks.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ slug: "ubatuba" }]);
    const write = vi.fn().mockRejectedValueOnce(uniqueViolation()).mockImplementation(async (slug: string) => slug);

    await expect(withTripSlug("Ubatuba", undefined, write)).resolves.toBe("ubatuba-2");
    expect(write).toHaveBeenNthCalledWith(1, "ubatuba");
  });

  it("gives up after three collisions and rethrows other errors", async () => {
    await expect(withTripSlug("Ubatuba", undefined, vi.fn().mockRejectedValue(uniqueViolation())))
      .rejects.toMatchObject({ code: "P2002" });
    await expect(withTripSlug("Ubatuba", undefined, vi.fn().mockRejectedValue(new Error("db down"))))
      .rejects.toThrow("db down");
  });
});
