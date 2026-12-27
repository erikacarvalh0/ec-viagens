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

/** Statuses of a charge or installment that is still to be paid. */
export const OPEN_STATUSES = ["PENDING", "OVERDUE"] as const satisfies readonly ChargeStatus[];

export function isOpenStatus(status: ChargeStatus): status is (typeof OPEN_STATUSES)[number] {
  return (OPEN_STATUSES as readonly ChargeStatus[]).includes(status);
}

/** The open installment due first, or undefined when there is none. */
export function nextInstallment<T extends { status: ChargeStatus; dueAt: Date }>(installments: T[]): T | undefined {
  return installments
    .filter((installment) => isOpenStatus(installment.status))
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())[0];
}

/**
 * When the charge is next due. Once it is bought, Asaas sets the due date of
 * each payment, even of a single one, so that date counts over the charge's own.
 */
export function nextDueAt(charge: { dueAt: Date; installments: Array<{ status: ChargeStatus; dueAt: Date }> }): Date {
  return nextInstallment(charge.installments)?.dueAt ?? charge.dueAt;
}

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
