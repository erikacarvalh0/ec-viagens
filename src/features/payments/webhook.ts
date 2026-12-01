import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

import { syncChargeWithAsaas } from "./sync";

// Only identifiers are kept: the stored payload must not hold the payer's data.
const webhookSchema = z.object({
  id: z.string().min(1),
  event: z.string().min(1),
  payment: z.object({
    id: z.string().min(1),
    externalReference: z.string().nullish(),
    paymentLink: z.string().nullish(),
  }),
});

/** Events that create payments or change their status; views, splits and the like are ignored. */
const SYNC_EVENTS = new Set([
  "PAYMENT_CREATED",
  "PAYMENT_UPDATED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE",
  "PAYMENT_DELETED",
  "PAYMENT_RESTORED",
  "PAYMENT_REFUNDED",
  "PAYMENT_PARTIALLY_REFUNDED",
  "PAYMENT_REFUND_IN_PROGRESS",
  "PAYMENT_RECEIVED_IN_CASH_UNDONE",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
  "PAYMENT_DUNNING_REQUESTED",
  "PAYMENT_DUNNING_RECEIVED",
]);

/**
 * Outcomes that are final for this event. The caller answers them with HTTP 200
 * so Asaas does not retry; only thrown errors (e.g. the database or the Asaas
 * API being down) should be retried.
 */
export const UNRECONCILED_RESULTS = ["invalid", "unmatched", "mismatched", "divergent"] as const;

export async function reconcileAsaasEvent(input: unknown) {
  const parsed = webhookSchema.safeParse(input);
  if (!parsed.success) {
    return "invalid" as const;
  }
  const event = parsed.data;

  if (!SYNC_EVENTS.has(event.event)) {
    return "ignored" as const;
  }

  const { id: paymentId, externalReference, paymentLink } = event.payment;
  const charge = await prisma.charge.findFirst({
    where: {
      OR: [
        ...(externalReference ? [{ id: externalReference }] : []),
        ...(paymentLink ? [{ asaasPaymentLinkId: paymentLink }] : []),
        { installments: { some: { asaasPaymentId: paymentId } } },
      ],
    },
    select: { id: true, asaasPaymentLinkId: true },
  });

  if (!charge) {
    return "unmatched" as const;
  }

  if (
    (externalReference && externalReference !== charge.id) ||
    (paymentLink && charge.asaasPaymentLinkId && paymentLink !== charge.asaasPaymentLinkId)
  ) {
    return "mismatched" as const;
  }

  const result = await syncChargeWithAsaas(charge.id, {
    id: event.id,
    type: event.event,
    payload: event as Prisma.InputJsonValue,
  });
  return result === "synced" ? "processed" as const : result;
}
