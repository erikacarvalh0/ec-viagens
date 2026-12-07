"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";

import { redeemInvitation } from "./actions";

export function AcceptInvitation({ token }: { token: string }) {
  const action = redeemInvitation.bind(null, token);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="auth-card__form">
      <SubmitButton className="auth-card__action" pendingLabel="Entrando...">Aceitar convite</SubmitButton>
      <FormFeedback trigger={state} error={state.error} />
      {state.error && <p><Link className="ec-link" href="/dashboard">Ir para minhas viagens</Link></p>}
    </form>
  );
}
