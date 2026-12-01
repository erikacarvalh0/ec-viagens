import type { ChargeInstallment, ChargeStatus, Prisma } from "@prisma/client";

import { calendarDateToUtcNoon } from "@/lib/dates";
import { ExternalServiceError, isPrismaError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { type AsaasPayment, deactivateAsaasPaymentLink, listAsaasPaymentsForCharge } from "./asaas";

const PAID_STATUSES = new Set(["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH", "DUNNING_RECEIVED"]);
const OVERDUE_STATUSES = new Set(["OVERDUE", "DUNNING_REQUESTED"]);
const REFUNDED_STATUSES = new Set([
  "REFUNDED",
  "REFUND_REQUESTED",
  "REFUND_IN_PROGRESS",
  "CHARGEBACK_REQUESTED",
  "CHARGEBACK_DISPUTE",
  "AWAITING_CHARGEBACK_REVERSAL",
]);

/** Maps an Asaas payment status to the app's status for one installment. */
export function installmentStatus(asaasStatus: string): ChargeStatus {
  if (PAID_STATUSES.has(asaasStatus)) return "PAID";
  if (OVERDUE_STATUSES.has(asaasStatus)) return "OVERDUE";
  if (REFUNDED_STATUSES.has(asaasStatus)) return "REFUNDED";
  return "PENDING";
}

/** A charge is paid only when every installment is; one late installment makes it overdue. */
export function chargeStatusFor(installments: Array<{ status: ChargeStatus }>): ChargeStatus {
  if (installments.some((installment) => installment.status === "REFUNDED")) return "REFUNDED";
  if (installments.every((installment) => installment.status === "PAID")) return "PAID";
  if (installments.some((installment) => installment.status === "OVERDUE")) return "OVERDUE";
  return "PENDING";
}

/** Exact cents for a BRL amount, or NaN so the totals check flags it. */
function toCents(value: number): number {
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && Math.abs(value * 100 - cents) < 0.000001 ? cents : Number.NaN;
}

function toInstallment(payment: AsaasPayment, stored?: ChargeInstallment) {
  const status = installmentStatus(payment.status);
  const paidOn = payment.paymentDate ?? payment.clientPaymentDate ?? payment.confirmedDate;
  return {
    asaasPaymentId: payment.id,
    number: payment.installmentNumber ?? 1,
    amountCents: toCents(payment.value),
    dueAt: calendarDateToUtcNoon(payment.dueDate),
    status,
    paidAt: status === "PAID"
      ? (paidOn ? calendarDateToUtcNoon(paidOn) : stored?.paidAt ?? new Date())
      : null,
    invoiceUrl: payment.invoiceUrl ?? null,
  };
}

export type ChargeSyncResult = "synced" | "divergent" | "duplicate";

type SyncEvent = { id: string; type: string; payload: Prisma.InputJsonValue };

/**
 * Brings a charge and its installments in line with the payments Asaas holds
 * for it. Asaas is the source of truth, so events arriving out of order or
 * twice cannot leave a stale status. With `event`, the webhook event is
 * recorded once; a replay returns "duplicate" without changes.
 */
export async function syncChargeWithAsaas(chargeId: string, event?: SyncEvent): Promise<ChargeSyncResult> {
  try {
    return await prisma.$transaction(async (transaction) => {
      // Serializes syncs of one charge so an older Asaas snapshot never overwrites a newer one.
      await transaction.$queryRaw`SELECT "id" FROM "Charge" WHERE "id" = ${chargeId} FOR UPDATE`;
      const charge = await transaction.charge.findUniqueOrThrow({
        where: { id: chargeId },
        include: { installments: true },
      });

      // Payments from another link with the same reference (e.g. a link replaced by recovery) are not this purchase.
      const payments = (await listAsaasPaymentsForCharge(charge.id)).filter((payment) =>
        !charge.asaasPaymentLinkId || payment.paymentLink === charge.asaasPaymentLinkId);
      const stored = new Map(charge.installments.map((installment) => [installment.asaasPaymentId, installment]));
      const installments = payments.map((payment) => toInstallment(payment, stored.get(payment.id)));
      const remoteCents = installments.reduce((sum, installment) => sum + installment.amountCents, 0);
      // E.g. the link paid twice before it was closed, or an amount edited in the Asaas panel.
      const divergent = installments.length > 0 && remoteCents !== charge.amountCents;

      if (event) {
        // The unique event ID makes a replay fail here and roll the whole sync back.
        await transaction.paymentEvent.create({
          data: {
            chargeId: charge.id,
            externalEventId: event.id,
            eventType: divergent ? "PAYMENT_AMOUNT_MISMATCH" : event.type,
            payload: divergent
              ? {
                event: event.payload,
                localAmountCents: charge.amountCents,
                remoteAmountCents: Number.isSafeInteger(remoteCents) ? remoteCents : null,
              }
              : event.payload,
          },
        });
      }

      if (divergent) return "divergent";

      if (!installments.length) {
        // Nothing bought yet, or Asaas deleted every payment of the purchase.
        if (charge.installments.length) {
          await transaction.chargeInstallment.updateMany({
            where: { chargeId: charge.id },
            data: { status: "CANCELLED", paidAt: null },
          });
          await transaction.charge.update({
            where: { id: charge.id },
            data: { status: "CANCELLED", paidAt: null },
          });
        }
        return "synced";
      }

      if (charge.asaasPaymentLinkId && !charge.installments.length) {
        // First purchase: close the link so nobody pays it again. Inside the
        // transaction, so a failure rolls back and the webhook retries it.
        await deactivateAsaasPaymentLink(charge.asaasPaymentLinkId).catch((error: unknown) => {
          // A link removed in the Asaas panel is already closed.
          if (!(error instanceof ExternalServiceError && error.details.status === 404)) throw error;
        });
      }

      for (const installment of installments) {
        await transaction.chargeInstallment.upsert({
          where: { asaasPaymentId: installment.asaasPaymentId },
          create: { chargeId: charge.id, ...installment },
          update: installment,
        });
      }
      await transaction.chargeInstallment.updateMany({
        where: {
          chargeId: charge.id,
          asaasPaymentId: { notIn: installments.map((installment) => installment.asaasPaymentId) },
        },
        data: { status: "CANCELLED", paidAt: null },
      });

      const status = chargeStatusFor(installments);
      const nextUnpaid = [...installments]
        .sort((a, b) => a.number - b.number)
        .find((installment) => installment.status === "PENDING" || installment.status === "OVERDUE");
      const paidDates = installments.map((installment) => installment.paidAt?.getTime() ?? 0);

      await transaction.charge.update({
        where: { id: charge.id },
        data: {
          status,
          paidAt: status === "PAID" ? new Date(Math.max(...paidDates)) : null,
          // The link is closed after the purchase; reminders and the page point to the next installment.
          paymentUrl: nextUnpaid?.invoiceUrl ?? charge.paymentUrl,
        },
      });
      return "synced";
    }, { timeout: 30_000 });
  } catch (error) {
    if (isPrismaError(error, "P2002")) return "duplicate";
    throw error;
  }
}
