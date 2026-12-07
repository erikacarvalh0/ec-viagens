"use client";

import type { ComponentProps } from "react";

import { ActionButton } from "@/components/ActionButton";

import { cancelCharge } from "./actions";

export function CancelChargeButton({ tripId, chargeId, variant }: {
  tripId: string;
  chargeId: string;
  variant?: ComponentProps<typeof ActionButton>["variant"];
}) {
  return (
    <ActionButton
      action={() => cancelCharge(tripId, chargeId)}
      confirm={{
        title: "Cancelar esta cobrança?",
        description: "O link de pagamento deixará de funcionar. A cobrança continua no histórico como cancelada.",
        label: "Cancelar cobrança",
      }}
      pendingLabel="Cancelando..."
      successMessage="Cobrança cancelada."
      variant={variant}
    >
      Cancelar cobrança
    </ActionButton>
  );
}
