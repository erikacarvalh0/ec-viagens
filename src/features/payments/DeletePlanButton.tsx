"use client";

import { ActionButton } from "@/components/ActionButton";

import { deletePaymentPlan } from "./actions";

/** Deletes a plan whose charges were never paid; their payment links stop working. */
export function DeletePlanButton({
  tripId,
  planId,
  planName,
  chargeCount,
}: {
  tripId: string;
  planId: string;
  planName: string;
  chargeCount: number;
}) {
  const confirmMessage = chargeCount
    ? `Excluir o plano "${planName}" e ${chargeCount === 1 ? "a cobrança" : `as ${chargeCount} cobranças`} sem pagamento? Os links já enviados deixam de funcionar.`
    : `Excluir o plano "${planName}"?`;

  return (
    <ActionButton
      action={() => deletePaymentPlan(tripId, planId)}
      confirmMessage={confirmMessage}
      pendingLabel="Excluindo..."
      successMessage="Plano excluído."
    >
      Excluir plano
    </ActionButton>
  );
}
