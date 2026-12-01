"use client";

import { useActionState } from "react";

import { ActionButton } from "@/components/ActionButton";
import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Input } from "@/design-system";

import { linkDriveFolder, unlinkDriveFolder } from "./actions";

/** Admin settings: which Google Drive folder the trip's gallery shows. */
export function DriveFolderForm({
  tripId,
  linked,
  serviceAccountEmail,
}: {
  tripId: string;
  /** Whether the trip already shows a Drive folder. */
  linked: boolean;
  serviceAccountEmail: string;
}) {
  const [state, formAction] = useActionState(linkDriveFolder.bind(null, tripId), { error: "" });

  if (linked) {
    return (
      <ActionButton
        action={() => unlinkDriveFolder(tripId)}
        confirmMessage="Desvincular a pasta? As fotos continuam no Google Drive; só deixam de aparecer aqui."
        pendingLabel="Desvinculando..."
        successMessage="Pasta desvinculada."
      >
        Desvincular pasta do Drive
      </ActionButton>
    );
  }

  return (
    <Card padding="lg">
      <h2>Mostrar uma pasta do Google Drive</h2>
      <ol>
        <li>
          No Google Drive, compartilhe a pasta de fotos da viagem com <strong>{serviceAccountEmail}</strong> como
          {" "}<strong>Leitor</strong>. Esse é o acesso do app; ele não altera nem apaga nada.
        </li>
        <li>Cole aqui o link da pasta.</li>
      </ol>
      <form action={formAction} className="payment-plan-form">
        <label>
          Link da pasta
          <Input name="folder" required placeholder="https://drive.google.com/drive/folders/..." />
        </label>
        <FormFeedback error={state.error} success={state.success && "Pasta vinculada."} />
        <SubmitButton pendingLabel="Verificando a pasta...">Vincular pasta</SubmitButton>
      </form>
    </Card>
  );
}
