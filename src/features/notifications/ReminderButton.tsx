"use client";

import { ActionButton } from "@/components/ActionButton";

import { schedulePaymentReminder } from "./reminders";

export function ReminderButton({
  tripId,
  chargeId,
}: {
  tripId: string;
  chargeId: string;
}) {
  return (
    <ActionButton
      action={() => schedulePaymentReminder(tripId, chargeId)}
      pendingLabel="Agendando..."
      successMessage="Lembrete agendado para amanhã ao meio-dia."
    >
      Agendar lembrete
    </ActionButton>
  );
}
