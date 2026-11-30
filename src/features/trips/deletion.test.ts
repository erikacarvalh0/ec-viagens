import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  transaction: vi.fn(),
  findFirst: vi.fn(),
  photoCount: vi.fn(),
  chargeCount: vi.fn(),
  deleteMany: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.admin }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { deleteEmptyTrip } from "./deletion";

describe("safe trip deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.admin.mockResolvedValue({ id: "member-1", role: "ADMIN" });
    mocks.findFirst.mockResolvedValue({ id: "member-1" });
    mocks.photoCount.mockResolvedValue(0);
    mocks.chargeCount.mockResolvedValue(0);
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    mocks.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        tripMember: { findFirst: mocks.findFirst },
        photo: { count: mocks.photoCount },
        charge: { count: mocks.chargeCount },
        trip: { deleteMany: mocks.deleteMany },
      }),
    );
  });

  it("deletes a trip without photos or charges", async () => {
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: "", success: true });
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "trip-1" } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/dashboard");
  });

  it("rejects deletion without explicit confirmation", async () => {
    await expect(deleteEmptyTrip("trip-1", "delete")).resolves.toEqual({ error: expect.stringContaining("Confirmação") });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects non-admin users", async () => {
    mocks.admin.mockRejectedValue(new ExpectedError("Administrator permissions required."));
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: "Apenas administradoras podem excluir esta viagem." });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects an administrator revoked before the transaction", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: "Apenas administradoras podem excluir esta viagem." });
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("protects trips with stored photos", async () => {
    mocks.photoCount.mockResolvedValue(1);
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: expect.stringContaining("fotos") });
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("protects trips with financial charges", async () => {
    mocks.chargeCount.mockResolvedValue(1);
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: expect.stringContaining("cobranças") });
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects a missing trip", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 0 });
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: "Viagem não encontrada." });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("logs unexpected failures and shows a generic message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.transaction.mockRejectedValueOnce(new Error("database down"));
    await expect(deleteEmptyTrip("trip-1", "EXCLUIR")).resolves.toEqual({ error: "Não foi possível excluir a viagem. Tente novamente." });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
