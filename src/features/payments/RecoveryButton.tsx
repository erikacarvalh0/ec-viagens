"use client";

import { ActionButton } from "@/components/ActionButton";

import { recoverCharge } from "./recovery";

/** Generates a missing payment link, or refreshes a linked charge from Asaas. */
export function RecoveryButton({
  tripId,
  chargeId,
  linked,
}: {
  tripId: string;
  chargeId: string;
  linked: boolean;
}) {
  return (
    <ActionButton
      action={() => recoverCharge(tripId, chargeId)}
      pendingLabel={linked ? "Consultando..." : "Gerando..."}
      successMessage={linked ? "Cobrança atualizada pelo Asaas." : "Link de pagamento gerado."}
    >
      {linked ? "Atualizar pelo Asaas" : "Gerar link de pagamento"}
    </ActionButton>
  );
}
