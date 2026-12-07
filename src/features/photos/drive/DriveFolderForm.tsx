"use client";

import { useActionState, type ReactNode } from "react";

import { ActionButton } from "@/components/ActionButton";
import { CopyField } from "@/components/CopyField";
import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Input } from "@/design-system";

import { linkDriveFolder, unlinkDriveFolder } from "./actions";

/** How to share a Drive folder with the app, with the app's e-mail ready to copy. */
export function DriveShareSteps({
  serviceAccountEmail,
  children,
}: {
  serviceAccountEmail: string;
  /** Further steps, as list items. */
  children?: ReactNode;
}) {
  return (
    <ol className="drive-share-steps">
      <li>
        Copie o e-mail do app:
        <CopyField
          label="E-mail do app no Google"
          value={serviceAccountEmail}
          buttonLabel="Copiar e-mail"
          copiedMessage="E-mail copiado. Agora compartilhe a pasta com ele no Google Drive."
        />
      </li>
      <li>No Google Drive, abra a pasta de fotos da viagem e clique em <strong>Compartilhar</strong>.</li>
      <li>
        Cole o e-mail, escolha <strong>Leitor</strong>, desmarque <strong>Notificar pessoas</strong> e confirme.
        Quem não é dona da pasta precisa ser Editor dela para compartilhar.
      </li>
      {children}
    </ol>
  );
}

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
        confirm={{
          title: "Desvincular a pasta?",
          description: "As fotos continuam no Google Drive; só deixam de aparecer aqui.",
          label: "Desvincular pasta",
        }}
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
      <p>
        As fotos continuam no Drive. O app só lê a pasta, sem alterar nem apagar nada, e mostra as fotos apenas para
        as participantes desta viagem. O compartilhamento é feito uma vez; as participantes não precisam fazer nada.
      </p>
      <DriveShareSteps serviceAccountEmail={serviceAccountEmail}>
        <li>
          Copie o link da pasta (no botão <strong>Copiar link</strong> do Drive ou na barra de endereço) e cole aqui.
        </li>
      </DriveShareSteps>
      <form action={formAction} className="payment-plan-form">
        <label>
          Link da pasta
          <Input name="folder" required placeholder="https://drive.google.com/drive/folders/..." />
        </label>
        <FormFeedback trigger={state} error={state.error} success={state.success && "Pasta vinculada."} />
        <SubmitButton pendingLabel="Verificando a pasta...">Vincular pasta</SubmitButton>
      </form>
    </Card>
  );
}
