"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";

import { redeemInvitation } from "./actions";

export function AcceptInvitation({ token }: { token: string }) {
  const action = redeemInvitation.bind(null, token);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <form action={formAction}>
      <SubmitButton pendingLabel="Entrando...">Aceitar convite</SubmitButton>
      <FormFeedback error={state.error} />
    </form>
  );
}
