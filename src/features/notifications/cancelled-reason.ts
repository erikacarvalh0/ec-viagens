import type { ChargeStatus } from "@prisma/client";

import { isOpenStatus } from "@/features/payments/status";

/**
 * Why a reminder was cancelled, inferred from the charge as it is now (the
 * reason is not stored). Reminders are only scheduled with the participant's
 * consent, so missing consent means she withdrew it.
 */
export function cancelledReminderReason(charge: {
  status: ChargeStatus;
  remindersStoppedAt: Date | null;
  consented: boolean;
}) {
  if (!isOpenStatus(charge.status)) return "A cobrança não está mais em aberto.";
  if (charge.remindersStoppedAt) return "A participante parou os lembretes desta cobrança.";
  if (!charge.consented) return "A participante retirou a autorização de lembretes por e-mail.";
  return null;
}
