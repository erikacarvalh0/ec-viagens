import { z } from "zod";

/** Card installments above 12x are limited to Visa and Mastercard on Asaas. */
export const MAX_INSTALLMENTS = 12;

/** Asaas refuses a payment link whose installments would be under R$ 5,00. */
export const MIN_INSTALLMENT_CENTS = 500;

/** The most installments Asaas accepts for an amount (1 means "à vista"). */
export function installmentLimit(amountCents: number) {
  return Math.max(1, Math.min(MAX_INSTALLMENTS, Math.floor(amountCents / MIN_INSTALLMENT_CENTS)));
}

/**
 * The installments a plan really offers: plans created before the minimum
 * was checked may ask for more than Asaas accepts.
 */
export function planInstallments(plan: { amountCents: number; maxInstallments: number }) {
  return Math.min(plan.maxInstallments, installmentLimit(plan.amountCents));
}

const rawPaymentPlanSchema = z.object({
  name: z.string().trim().min(3).max(100),
  amount: z.string().regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/),
  dueDay: z.union([z.literal(""), z.string().regex(/^\d{1,2}$/)]),
  maxInstallments: z.string().regex(/^\d{1,2}$/).optional(),
});

export const paymentPlanSchema = rawPaymentPlanSchema
  .refine((value) => Number(value.amount) > 0, {
    path: ["amount"],
    message: "O valor deve ser maior que zero.",
  })
  .refine(
    (value) =>
      value.dueDay === "" ||
      (Number(value.dueDay) >= 1 && Number(value.dueDay) <= 28),
    {
      path: ["dueDay"],
      message: "Escolha um dia de vencimento entre 1 e 28.",
    },
  )
  .refine(
    (value) =>
      value.maxInstallments === undefined ||
      (Number(value.maxInstallments) >= 1 && Number(value.maxInstallments) <= MAX_INSTALLMENTS),
    {
      path: ["maxInstallments"],
      message: `Escolha de 1 a ${MAX_INSTALLMENTS} parcelas.`,
    },
  )
  .transform((value) => {
    const [whole, fraction = ""] = value.amount.split(".");

    return {
      name: value.name,
      amountCents: Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
      dueDay: value.dueDay ? Number(value.dueDay) : null,
      maxInstallments: value.maxInstallments ? Number(value.maxInstallments) : 1,
    };
  })
  .superRefine((plan, context) => {
    const limit = installmentLimit(plan.amountCents);
    if (plan.maxInstallments <= limit) return;
    context.addIssue({
      code: "custom",
      path: ["maxInstallments"],
      message: limit === 1
        ? `Com ${formatBRL(plan.amountCents)}, o pagamento é só à vista: o Asaas exige parcelas de pelo menos ${formatBRL(MIN_INSTALLMENT_CENTS)}.`
        : `Com ${formatBRL(plan.amountCents)}, o parcelamento vai até ${limit}x: o Asaas exige parcelas de pelo menos ${formatBRL(MIN_INSTALLMENT_CENTS)}.`,
    });
  });

export function formatBRL(amountCents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(amountCents / 100);
}
