"use client";

import { ActionButton } from "@/components/ActionButton";

import { cancelCharge } from "./actions";

export function CancelChargeButton({ tripId, chargeId }: { tripId: string; chargeId: string }) {
  return (
    <ActionButton
      action={() => cancelCharge(tripId, chargeId)}
      confirmMessage="Cancelar esta cobrança? O link de pagamento deixará de funcionar."
      pendingLabel="Cancelando..."
      successMessage="Cobrança cancelada."
    >
      Cancelar cobrança
    </ActionButton>
  );
}
