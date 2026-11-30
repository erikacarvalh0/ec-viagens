"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Input, Select } from "@/design-system";

import {
  assignResponsibility,
  removeResponsibility,
} from "./actions";
import {
  responsibilityLabels,
  type ResponsibilityInput,
} from "./schema";

type Title = ResponsibilityInput;

function RemoveTitle({
  tripId,
  memberId,
  title,
}: {
  tripId: string;
  memberId: string;
  title: Title["title"];
}) {
  const action = removeResponsibility.bind(null, tripId, memberId);
  const [state, formAction] = useActionState(
    async (previous: { error: string }) => action(previous, title),
    { error: "" },
  );

  return (
    <form action={formAction}>
      <SubmitButton size="sm" variant="secondary">
        Remover {responsibilityLabels[title].toLowerCase()}
      </SubmitButton>
      <FormFeedback compact error={state.error} />
    </form>
  );
}

export function ResponsibilityControls({
  tripId,
  memberId,
  titles,
}: {
  tripId: string;
  memberId: string;
  titles: Title[];
}) {
  const action = assignResponsibility.bind(null, tripId, memberId);
  const [state, formAction] = useActionState(
    async (previous: { error: string }, formData: FormData) =>
      action(previous, {
        title: String(formData.get("title")) as Title["title"],
        description: String(formData.get("description") ?? ""),
      }),
    { error: "" },
  );

  return (
    <div className="responsibilities">
      <form action={formAction} className="responsibilities__form">
        <label>
          Atribuir função
          <Select defaultValue="VAN_COORDINATOR" name="title">
            <option value="VAN_COORDINATOR">Coordenadora da van</option>
            <option value="ORGANIZER">Organizadora</option>
          </Select>
        </label>
        <label>
          Responsabilidades
          <Input
            maxLength={500}
            name="description"
            placeholder="Ex.: organizar horários e pontos de encontro"
          />
        </label>
        <SubmitButton pendingLabel="Salvando..." size="sm">
          Salvar função
        </SubmitButton>
        <FormFeedback compact error={state.error} />
      </form>

      {titles.map((entry) => (
        <div className="responsibilities__assigned" key={entry.title}>
          <div>
            <strong>{responsibilityLabels[entry.title]}</strong>
            {entry.description && <p>{entry.description}</p>}
          </div>
          <RemoveTitle
            memberId={memberId}
            title={entry.title}
            tripId={tripId}
          />
        </div>
      ))}
    </div>
  );
}
