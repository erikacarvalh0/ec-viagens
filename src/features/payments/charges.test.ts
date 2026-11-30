import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireTripAdmin: vi.fn(),
  findPlan: vi.fn(),
  findMember: vi.fn(),
  createCharge: vi.fn(),
  updateCharge: vi.fn(),
  createCustomer: vi.fn(),
  createPayment: vi.fn(),
  storeCustomer: vi.fn(),
  findUser: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/features/members/permissions", () => ({
  requireTripAdmin: mocks.requireTripAdmin,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentPlan: { findFirst: mocks.findPlan },
    tripMember: { findFirst: mocks.findMember },
    charge: { create: mocks.createCharge, update: mocks.updateCharge },
    user: { updateMany: mocks.storeCustomer, findUnique: mocks.findUser },
  },
}));
vi.mock("./asaas", () => ({
  createAsaasCustomer: mocks.createCustomer,
  createAsaasPayment: mocks.createPayment,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { issueCharge } from "./charges";

function form() {
  const data = new FormData();
  data.set("planId", "plan-a");
  data.set("memberId", "member-a");
  data.set("dueAt", "2027-03-10");
  return data;
}

describe("charge issuing", () => {
  beforeEach(() => {
    mocks.requireTripAdmin.mockResolvedValue({ id: "admin" });
    mocks.findPlan.mockResolvedValue({
      id: "plan-a",
      tripId: "trip-a",
      name: "Parcela",
      amountCents: 12550,
    });
    mocks.findMember.mockResolvedValue({
      id: "member-a",
      user: { id: "user-a", name: "Ana", email: "ana@example.com", cpf: "52998224725", asaasCustomerId: null },
    });
    mocks.storeCustomer.mockResolvedValue({ count: 1 });
    mocks.createCharge.mockResolvedValue({ id: "charge-a" });
    mocks.createCustomer.mockResolvedValue("cus_123");
    mocks.createPayment.mockResolvedValue({
      id: "pay_123",
      invoiceUrl: "https://sandbox.asaas.com/i/abc",
    });
  });

  it("creates a charge with an Asaas payment link", async () => {
    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).toBe("");
    expect(mocks.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: "cus_123",
        value: 125.5,
        dueDate: "2027-03-10",
        externalReference: "charge-a",
      }),
    );
    expect(mocks.updateCharge).toHaveBeenCalledWith({
      where: { id: "charge-a" },
      data: {
        asaasPaymentId: "pay_123",
        paymentUrl: "https://sandbox.asaas.com/i/abc",
      },
    });
  });

  it("creates the Asaas customer with the CPF and stores it for later charges", async () => {
    await issueCharge("trip-a", { error: "" }, form());

    expect(mocks.createCustomer).toHaveBeenCalledWith({
      name: "Ana",
      email: "ana@example.com",
      cpfCnpj: "52998224725",
    });
    expect(mocks.storeCustomer).toHaveBeenCalledWith({
      where: { id: "user-a", asaasCustomerId: null, cpf: "52998224725" },
      data: { asaasCustomerId: "cus_123" },
    });
  });

  it("reuses the stored Asaas customer", async () => {
    mocks.findMember.mockResolvedValue({
      id: "member-a",
      user: { id: "user-a", name: "Ana", email: "ana@example.com", cpf: "52998224725", asaasCustomerId: "cus_old" },
    });

    await issueCharge("trip-a", { error: "" }, form());

    expect(mocks.createCustomer).not.toHaveBeenCalled();
    expect(mocks.createPayment).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_old" }));
  });

  it("uses the customer a concurrent charge stored first", async () => {
    mocks.storeCustomer.mockResolvedValue({ count: 0 });
    mocks.findUser.mockResolvedValue({ asaasCustomerId: "cus_first" });

    await issueCharge("trip-a", { error: "" }, form());

    expect(mocks.createPayment).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_first" }));
  });

  it("asks for the participant's CPF before calling Asaas", async () => {
    mocks.findMember.mockResolvedValue({
      id: "member-a",
      user: { id: "user-a", name: "Ana", email: "ana@example.com", cpf: null, asaasCustomerId: null },
    });

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).toContain("Ana ainda não informou o CPF");
    expect(mocks.createCustomer).not.toHaveBeenCalled();
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });

  it("leaves no local charge when Asaas refuses the customer", async () => {
    mocks.createCustomer.mockRejectedValue(new Error("Asaas API request failed (HTTP 400)."));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });

  it("rejects non-administrators before calling Asaas", async () => {
    mocks.requireTripAdmin.mockRejectedValue(new ExpectedError("Forbidden"));

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createCustomer).not.toHaveBeenCalled();
  });

  it("rejects members from another trip", async () => {
    mocks.findMember.mockResolvedValue(null);

    const result = await issueCharge("trip-a", { error: "" }, form());

    expect(result.error).not.toBe("");
    expect(mocks.createCustomer).not.toHaveBeenCalled();
  });

  it("rejects invalid dates before database writes", async () => {
    const data = form();
    data.set("dueAt", "not-a-date");

    const result = await issueCharge("trip-a", { error: "" }, data);

    expect(result.error).not.toBe("");
    expect(mocks.createCharge).not.toHaveBeenCalled();
  });
});
