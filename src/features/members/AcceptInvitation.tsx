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
    <form action={formAction}>
      <SubmitButton pendingLabel="Entrando...">Aceitar convite</SubmitButton>
      <FormFeedback error={state.error} />
      {state.error && <p><Link href="/dashboard">Ir para minhas viagens</Link></p>}
    </form>
  );
}
