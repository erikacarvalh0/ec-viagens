"use client";

import { useId, useRef, useState, type ReactNode } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Input } from "@/design-system";

/** A freshly generated invitation link to copy, with an optional WhatsApp shortcut. */
export function InvitationShareLink({
  url,
  children,
}: {
  url: string;
  children?: ReactNode;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const whatsappText = `Você foi convidada para uma viagem! ${url}`;

  async function copy() {
    setCopied("");
    setError("");
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Link copiado. Envie para a participante pelo canal que preferir.");
    } catch {
      // Clipboard access can be blocked (permissions, insecure context): select it for a manual copy.
      input.current?.select();
      setError("Não foi possível copiar automaticamente. O link está selecionado: copie com Ctrl+C ou ⌘+C.");
    }
  }

  return (
    <div className="member-invitation__link">
      {children}
      <label htmlFor={inputId}>Link do convite</label>
      <div className="member-invitation__copy">
        <Input id={inputId} ref={input} readOnly value={url} onFocus={(event) => event.target.select()} />
        <Button type="button" size="sm" onClick={copy}>Copiar link</Button>
      </div>
      <FormFeedback error={error} success={copied} compact />
      <a
        href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
        rel="noopener noreferrer"
        target="_blank"
      >
        Compartilhar no WhatsApp
      </a>
    </div>
  );
}
