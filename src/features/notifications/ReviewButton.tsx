"use client";

import { ActionButton } from "@/components/ActionButton";

import { resolveNotificationReview } from "./operations";

export function ReviewButton({
  tripId,
  notificationId,
}: {
  tripId: string;
  notificationId: string;
}) {
  return (
    <ActionButton
      action={() => resolveNotificationReview(tripId, notificationId)}
      pendingLabel="Concluindo..."
      successMessage="Revisão concluída sem reenviar a mensagem."
    >
      Marcar como revisado
    </ActionButton>
  );
}
