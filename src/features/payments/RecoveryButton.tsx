"use client";

import type { ComponentProps } from "react";

import { ActionButton } from "@/components/ActionButton";

import { recoverCharge } from "./recovery";

/** Generates a missing payment link, or refreshes a linked charge from Asaas. */
export function RecoveryButton({
  tripId,
  chargeId,
  linked,
  variant,
}: {
  tripId: string;
  chargeId: string;
  linked: boolean;
  variant?: ComponentProps<typeof ActionButton>["variant"];
}) {
  return (
    <ActionButton
      action={() => recoverCharge(tripId, chargeId)}
      pendingLabel={linked ? "Consultando..." : "Gerando..."}
      successMessage={linked ? "Cobrança atualizada pelo Asaas." : "Link de pagamento gerado."}
      variant={variant}
    >
      {linked ? "Atualizar pelo Asaas" : "Gerar link de pagamento"}
    </ActionButton>
  );
}
