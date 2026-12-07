"use client";

import { MessageCircle, Send } from "lucide-react";
import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button } from "@/design-system";

import { sendTransportReminders, type TransportReminderResult } from "./reminder-actions";
import { transportReminderMessage, whatsappShareUrl } from "./transport-reminder";

/**
 * "Informações pendentes", for admins: an e-mail to each person missing, and
 * the message for WhatsApp. A group's invite link cannot carry a message, so
 * with one the message is copied and the group opens to paste it.
 */
export function TransportReminder({ tripId, names, groupUrl }: { tripId: string; names: string[]; groupUrl?: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<TransportReminderResult | null>(null);
  const [copyError, setCopyError] = useState<{ error: string } | null>(null);
  const message = transportReminderMessage(names);
  const sent = result?.sent ?? 0;

  return (
    <div className="transport-reminder">
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        onClick={() => startTransition(async () => setResult(await sendTransportReminders(tripId)))}
      >
        <Send aria-hidden="true" size={16} />
        Enviar lembrete por e-mail
      </Button>
      <a className="ec-button ec-button--ghost ec-button--sm ec-link-button" href={whatsappShareUrl(message)} target="_blank" rel="noopener noreferrer">
        <MessageCircle aria-hidden="true" size={16} />
        Mensagem no WhatsApp
      </a>
      {groupUrl && (
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(message);
              setCopyError(null);
              window.open(groupUrl, "_blank", "noopener,noreferrer");
            } catch {
              setCopyError({ error: "Não foi possível copiar a mensagem." });
            }
          }}
        >
          Copiar mensagem e abrir o grupo
        </Button>
      )}
      <FormFeedback
        trigger={result}
        error={result?.error}
        success={result !== null && !result.error && (sent === 1 ? "Lembrete enviado para 1 pessoa." : `Lembrete enviado para ${sent} pessoas.`)}
      />
      <FormFeedback trigger={copyError} error={copyError?.error} />
    </div>
  );
}
