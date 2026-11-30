"use client";

import { ActionButton } from "@/components/ActionButton";

import { recoverCharge } from "./recovery";

export function RecoveryButton({
  tripId,
  chargeId,
}: {
  tripId: string;
  chargeId: string;
}) {
  return (
    <ActionButton
      action={() => recoverCharge(tripId, chargeId)}
      pendingLabel="Consultando..."
      successMessage="Cobrança recuperada com sucesso."
    >
      Verificar no Asaas
    </ActionButton>
  );
}
