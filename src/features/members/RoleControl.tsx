"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";

import { updateMemberRole } from "./actions";

export function RoleControl({
  tripId,
  memberId,
  role,
  lastAdmin = false,
}: {
  tripId: string;
  memberId: string;
  role: "ADMIN" | "MEMBER";
  /** The trip's only admin cannot stop being one. */
  lastAdmin?: boolean;
}) {
  const nextRole = role === "ADMIN" ? "MEMBER" : "ADMIN";
  const action = updateMemberRole.bind(null, tripId, memberId, nextRole);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="member-role-form">
      <SubmitButton
        pendingLabel="Salvando..."
        size="sm"
        variant="secondary"
        disabled={lastAdmin}
        aria-describedby={lastAdmin ? `${memberId}-last-admin` : undefined}
      >
        {role === "ADMIN" ? "Remover admin" : "Tornar admin"}
      </SubmitButton>
      {lastAdmin && (
        <small id={`${memberId}-last-admin`} className="muted">
          Única administradora: a viagem precisa de pelo menos uma. Torne outra pessoa admin antes.
        </small>
      )}
      <FormFeedback compact error={state.error} />
    </form>
  );
}
