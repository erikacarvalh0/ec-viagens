"use client";

import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Checkbox } from "@/design-system";

import { updateReminderConsent } from "./consent";

export function ConsentForm({ email, initialConsent }: { email: string; initialConsent: boolean }) {
  const [consent, setConsent] = useState(initialConsent);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  return (
    <form className="consent-form" onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => {
        const result = await updateReminderConsent(consent);
        setMessage(result.error || "Preferência atualizada.");
      });
    }}>
      <div className="ec-panel account-card">
        <Checkbox className="consent-option" checked={consent} onChange={(event) => setConsent(event.target.checked)}>
          <span className="consent-option__title">Autorizo lembretes de pagamento por e-mail</span>
          <span className="consent-option__text">
            Quero receber lembretes sobre minhas cobranças no e-mail da minha conta Google. Posso revogar esta autorização quando quiser.
          </span>
        </Checkbox>
        <div className="consent-form__details">
          <p className="account-card__title">E-mail cadastrado: <span>{email}</span></p>
          <p className="account-card__text">
            A autorização é registrada somente quando você salva sua escolha.
            {" "}Desmarque a opção e salve para retirar o consentimento.
          </p>
        </div>
        <FormFeedback success={message} />
        <Button className="account-form__submit" type="submit" disabled={pending}>
          {pending ? "Salvando..." : "Salvar preferência"}
        </Button>
      </div>
    </form>
  );
}
