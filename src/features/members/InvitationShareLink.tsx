"use client";

import type { ReactNode } from "react";

import { CopyField } from "@/components/CopyField";

/** A freshly generated invitation link to copy, with an optional WhatsApp shortcut. */
export function InvitationShareLink({
  url,
  children,
}: {
  url: string;
  children?: ReactNode;
}) {
  const whatsappText = `Você foi convidada para uma viagem! ${url}`;

  return (
    <div className="invitation-share">
      {children}
      <CopyField
        label="Link do convite"
        value={url}
        buttonLabel="Copiar link"
        copiedMessage="Link copiado. Envie para a participante pelo canal que preferir."
      />
      <a
        className="ec-link"
        href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
        rel="noopener noreferrer"
        target="_blank"
      >
        Compartilhar no WhatsApp
      </a>
    </div>
  );
}
