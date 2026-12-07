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
  const description = chargeCount
    ? `${chargeCount === 1 ? "A cobrança sem pagamento deste plano também é excluída" : `As ${chargeCount} cobranças sem pagamento deste plano também são excluídas`}, e os links já enviados deixam de funcionar.`
    : "O plano ainda não tem cobranças.";

  return (
    <ActionButton
      action={() => deletePaymentPlan(tripId, planId)}
      confirm={{ title: `Excluir o plano “${planName}”?`, description, label: "Excluir plano" }}
      pendingLabel="Excluindo..."
      successMessage="Plano excluído."
    >
      Excluir plano
    </ActionButton>
  );
}
