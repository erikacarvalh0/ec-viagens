"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";

import { updateMemberRole } from "./actions";

export function RoleControl({
  tripId,
  memberId,
  role,
}: {
  tripId: string;
  memberId: string;
  role: "ADMIN" | "MEMBER";
}) {
  const nextRole = role === "ADMIN" ? "MEMBER" : "ADMIN";
  const action = updateMemberRole.bind(null, tripId, memberId, nextRole);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="member-role-form">
      <SubmitButton pendingLabel="Salvando..." size="sm" variant="secondary">
        {role === "ADMIN" ? "Remover admin" : "Tornar admin"}
      </SubmitButton>
      <FormFeedback compact error={state.error} />
    </form>
  );
}
