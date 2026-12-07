import type { ChargeStatus } from "@prisma/client";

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
  if (charge.status !== "PENDING" && charge.status !== "OVERDUE") return "A cobrança não está mais em aberto.";
  if (charge.remindersStoppedAt) return "A participante parou os lembretes desta cobrança.";
  if (!charge.consented) return "A participante retirou a autorização de lembretes por e-mail.";
  return null;
}
