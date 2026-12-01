"use client";

import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Checkbox } from "@/design-system";

import { updateReminderConsent } from "./consent";

export function ConsentForm({ initialConsent }: { initialConsent: boolean }) {
  const [consent, setConsent] = useState(initialConsent);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => {
        const result = await updateReminderConsent(consent);
        setMessage(result.error || "Preferência atualizada.");
      });
    }}>
      <Checkbox checked={consent} onChange={(event) => setConsent(event.target.checked)}>
        Autorizo receber lembretes de pagamento desta aplicação por e-mail.
      </Checkbox>
      <p>Você pode retirar a autorização a qualquer momento.</p>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando..." : "Salvar preferência"}
      </Button>
      <FormFeedback success={message} />
    </form>
  );
}
