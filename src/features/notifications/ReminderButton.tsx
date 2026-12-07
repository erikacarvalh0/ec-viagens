"use client";

import { ActionButton } from "@/components/ActionButton";

import { schedulePaymentReminder } from "./reminders";

export function ReminderButton({
  tripId,
  chargeId,
  consented,
}: {
  tripId: string;
  chargeId: string;
  /** Whether the participant allows reminder e-mails; without it the button stays off. */
  consented: boolean;
}) {
  const hintId = `reminder-consent-${chargeId}`;
  return (
    <>
      <ActionButton
        action={() => schedulePaymentReminder(tripId, chargeId)}
        pendingLabel="Agendando..."
        successMessage="Lembrete agendado para amanhã ao meio-dia."
        disabled={!consented}
        variant="secondary"
        describedBy={consented ? undefined : hintId}
      >
        Agendar lembrete
      </ActionButton>
      {!consented && (
        <p id={hintId} className="charge-dialog__note">A participante ainda não autorizou lembretes por e-mail.</p>
      )}
    </>
  );
}
