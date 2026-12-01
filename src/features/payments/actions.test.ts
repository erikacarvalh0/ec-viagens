import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireTripAdmin: vi.fn(),
  requireTripMember: vi.fn(),
  create: vi.fn(),
  findFirst: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({
  requireTripAdmin: mocks.requireTripAdmin,
  requireTripMember: mocks.requireTripMember,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentPlan: {
      create: mocks.create,
      findFirst: mocks.findFirst,
    },
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { createPaymentPlan } from "./actions";

function form(amount = "125.50") {
  const data = new FormData();
  data.set("name", "Parcela mensal");
  data.set("amount", amount);
  data.set("dueDay", "10");
  return data;
}

describe("payment plan actions", () => {
  beforeEach(() => {
    mocks.requireTripAdmin.mockResolvedValue({ id: "admin" });
    mocks.create.mockResolvedValue({ id: "plan-a" });
  });

  it("allows an admin to create a trip-scoped payment plan", async () => {
    const result = await createPaymentPlan("trip-a", { error: "" }, form());

    expect(result.error).toBe("");
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        tripId: "trip-a",
        name: "Parcela mensal",
        amountCents: 12550,
        dueDay: 10,
        maxInstallments: 1,
      },
    });
  });

  it("stores the installment limit chosen for the plan", async () => {
    const data = form();
    data.set("maxInstallments", "6");

    await createPaymentPlan("trip-a", { error: "" }, data);

    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ maxInstallments: 6 }),
    });
  });

  it.each(["0", "13", "abc"])("rejects %s installments", async (count) => {
    const data = form();
    data.set("maxInstallments", count);

    const result = await createPaymentPlan("trip-a", { error: "" }, data);

    expect(result.error).not.toBe("");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects non-admins", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.requireTripAdmin.mockRejectedValue(new ExpectedError("Forbidden"));

    const result = await createPaymentPlan("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.create).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("logs unexpected database failures and shows a generic message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.create.mockRejectedValueOnce(new Error("connection lost"));

    const result = await createPaymentPlan("trip-a", { error: "" }, form());

    expect(result.error).toBe("Não foi possível criar o plano. Verifique suas permissões.");
    expect(JSON.parse(String(log.mock.calls[0][0]))).toMatchObject({
      event: "unexpected_error",
      context: "payments.createPaymentPlan",
    });
    log.mockRestore();
  });

  it("rejects invalid values without database writes", async () => {
    const result = await createPaymentPlan("trip-a", { error: "" }, form("0"));

    expect(result.error).not.toBe("");
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
