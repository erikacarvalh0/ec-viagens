"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card } from "@/design-system";

import { generateInvitation } from "./actions";
import { InvitationShareLink } from "./InvitationShareLink";

export function InvitationControl({ tripId }: { tripId: string }) {
  const action = generateInvitation.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <Card className="member-invitation" padding="md">
      <h2>Convidar participante</h2>
      <p>
        Gere um link individual e envie para a participante pelo WhatsApp ou
        pelo canal que preferir. Cada link é válido por sete dias e pode ser
        utilizado uma única vez.
      </p>

      <form action={formAction}>
        <SubmitButton pendingLabel="Gerando...">Gerar link de convite</SubmitButton>
      </form>

      {state.invitationUrl && <InvitationShareLink url={state.invitationUrl} />}

      <FormFeedback error={state.error} />
    </Card>
  );
}
