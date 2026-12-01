import type { ChargeStatus } from "@prisma/client";

export const CHARGE_STATUS_LABELS: Record<ChargeStatus, string> = {
  PENDING: "Pendente",
  PAID: "Paga",
  OVERDUE: "Vencida",
  CANCELLED: "Cancelada",
  REFUNDED: "Reembolsada",
};

type ChargeProgressInput = {
  status: ChargeStatus;
  amountCents: number;
  dueAt: Date;
  installments: Array<{ amountCents: number; status: ChargeStatus }>;
};

/** Today's calendar date in Brazil ("YYYY-MM-DD"). */
function todayInBrazil(now: Date) {
  return now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/**
 * Status to show and amount already paid. Asaas only tracks due dates of
 * payments it created, so a link nobody bought by the due date is shown as
 * overdue here; paid installments count before the whole charge is paid.
 */
export function chargeProgress(charge: ChargeProgressInput, now = new Date()) {
  const unpaidLink = charge.status === "PENDING" && charge.installments.length === 0;
  const status: ChargeStatus = unpaidLink && charge.dueAt.toISOString().slice(0, 10) < todayInBrazil(now)
    ? "OVERDUE"
    : charge.status;
  const paidCents = charge.status === "PAID"
    ? charge.amountCents
    : Math.min(
      charge.amountCents,
      charge.installments
        .filter((installment) => installment.status === "PAID")
        .reduce((sum, installment) => sum + installment.amountCents, 0),
    );
  return { status, paidCents };
}
