import type { ChargeStatus } from "@prisma/client";

import type { BadgeTone } from "@/design-system";
import { brazilDate } from "@/lib/dates";

export const CHARGE_STATUS_LABELS: Record<ChargeStatus, string> = {
  PENDING: "Pendente",
  PAID: "Paga",
  OVERDUE: "Vencida",
  CANCELLED: "Cancelada",
  REFUNDED: "Reembolsada",
};

/** Badge color of each status, as in the design system's EC/Badge. */
export const CHARGE_STATUS_TONES: Record<ChargeStatus, BadgeTone> = {
  PENDING: "warning",
  PAID: "success",
  OVERDUE: "error",
  CANCELLED: "neutral",
  REFUNDED: "brand",
};

type ChargeProgressInput = {
  status: ChargeStatus;
  amountCents: number;
  dueAt: Date;
  installments: Array<{ amountCents: number; status: ChargeStatus }>;
};

/**
 * Status to show and amount already paid. Asaas only tracks due dates of
 * payments it created, so a link nobody bought by the due date is shown as
 * overdue here; paid installments count before the whole charge is paid.
 */
export function chargeProgress(charge: ChargeProgressInput, now = new Date()) {
  const unpaidLink = charge.status === "PENDING" && charge.installments.length === 0;
  const status: ChargeStatus = unpaidLink && charge.dueAt.toISOString().slice(0, 10) < brazilDate(now)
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
