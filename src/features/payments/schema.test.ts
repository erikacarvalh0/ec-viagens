import { describe, expect, it } from "vitest";

import { installmentLimit, paymentPlanSchema, planInstallments } from "./schema";

describe("payment plan validation", () => {
  it("accepts a valid plan with a due day", () => {
    const result = paymentPlanSchema.parse({
      name: "Parcela mensal",
      amount: "125.50",
      dueDay: "10",
    });

    expect(result.amountCents).toBe(12550);
    expect(result.dueDay).toBe(10);
  });

  it("accepts plans without a recurring due day", () => {
    const result = paymentPlanSchema.parse({
      name: "Taxa única",
      amount: "50",
      dueDay: "",
    });

    expect(result.dueDay).toBeNull();
  });

  it.each(["0", "-10", "abc", "10.999", "10000000"])(
    "rejects invalid amount %s",
    (amount) => {
      expect(
        paymentPlanSchema.safeParse({
          name: "Parcela",
          amount,
          dueDay: "5",
        }).success,
      ).toBe(false);
    },
  );

  it.each(["0", "29", "31", "abc"])(
    "rejects invalid due day %s",
    (dueDay) => {
      expect(
        paymentPlanSchema.safeParse({
          name: "Parcela",
          amount: "100",
          dueDay,
        }).success,
      ).toBe(false);
    },
  );
});

describe("installments and the Asaas minimum", () => {
  const plan = (amount: string, maxInstallments: string) =>
    paymentPlanSchema.safeParse({ name: "Hospedagem", amount, dueDay: "", maxInstallments });

  it("accepts installments of at least R$ 5,00", () => {
    expect(plan("10", "2").success).toBe(true);
    expect(plan("60", "12").success).toBe(true);
  });

  it("explains how far an amount can be split", () => {
    const result = plan("10", "12");
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([expect.objectContaining({
      path: ["maxInstallments"],
      message: "Com R$ 10,00, o parcelamento vai até 2x: o Asaas exige parcelas de pelo menos R$ 5,00.",
    })]);
    expect(plan("8", "2").error?.issues[0]?.message).toBe(
      "Com R$ 8,00, o pagamento é só à vista: o Asaas exige parcelas de pelo menos R$ 5,00.",
    );
  });

  it.each([
    [999, 1],
    [1000, 2],
    [5999, 11],
    [6000, 12],
    [100000, 12],
  ])("allows up to N installments for %i cents", (amountCents, limit) => {
    expect(installmentLimit(amountCents)).toBe(limit);
  });

  it("caps a plan saved before the check", () => {
    expect(planInstallments({ amountCents: 1000, maxInstallments: 12 })).toBe(2);
    expect(planInstallments({ amountCents: 100000, maxInstallments: 3 })).toBe(3);
  });
});
