"use client";

import { startTransition, useActionState, useRef, useState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Input, Select } from "@/design-system";

import { createPaymentPlan } from "./actions";
import { MAX_INSTALLMENTS, MIN_INSTALLMENT_CENTS, formatBRL, installmentLimit } from "./schema";

/** Cents of the typed amount, or null while it is not a valid amount. */
function typedCents(amount: string) {
  const value = Number(amount);
  return amount && Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null;
}

export function PaymentPlanForm({ tripId }: { tripId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [amount, setAmount] = useState("");
  const [installments, setInstallments] = useState(1);
  const [state, formAction] = useActionState(
    async (previous: Awaited<ReturnType<typeof createPaymentPlan>>, formData: FormData) => {
      const result = await createPaymentPlan(tripId, previous, formData);
      // A created plan clears the form; a refused one keeps what was typed.
      if (result.success) {
        formRef.current?.reset();
        setAmount("");
        setInstallments(1);
      }
      return result;
    },
    { error: "" },
  );
  const cents = typedCents(amount);
  const limit = cents === null ? MAX_INSTALLMENTS : installmentLimit(cents);

  return (
    <section className="ec-panel payments-form">
      <h2>Novo plano de pagamento</h2>
      <p className="payments-form__intro">
        Defina quanto cada participante vai pagar e em até quantas vezes ela pode parcelar no Pix,
        boleto ou cartão. Ao emitir as cobranças, cada participante escolhida recebe uma cobrança desse valor.
      </p>
      <form
        ref={formRef}
        className="payment-plan-form"
        // React resets a form after its action, which would clear what was
        // typed when the server refuses it. Submitting in a transition keeps it.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
      >
        <label>
          Nome do plano
          <Input
            maxLength={100}
            minLength={3}
            name="name"
            placeholder="Ex.: Hospedagem"
            required
          />
        </label>
        <label>
          Valor por participante (R$)
          <Input
            min="0.01"
            name="amount"
            placeholder="Ex.: 125.50"
            required
            step="0.01"
            type="number"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              const next = typedCents(event.target.value);
              // Keeps the choice valid when a smaller amount allows fewer installments.
              if (next !== null) setInstallments((count) => Math.min(count, installmentLimit(next)));
            }}
          />
        </label>
        <label>
          Dia de vencimento
          <Select defaultValue="" name="dueDay">
            <option value="">Sem vencimento recorrente</option>
            {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => (
              <option key={day} value={day}>
                Dia {day}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Parcelamento
          <Select
            name="maxInstallments"
            value={installments}
            onChange={(event) => setInstallments(Number(event.target.value))}
            aria-describedby="plan-installments-hint"
          >
            {Array.from({ length: MAX_INSTALLMENTS }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count} disabled={count > limit}>
                {count === 1 ? "À vista" : `Em até ${count}x`}
              </option>
            ))}
          </Select>
          <small id="plan-installments-hint" className="muted">
            Cada parcela precisa ser de pelo menos {formatBRL(MIN_INSTALLMENT_CENTS)} (regra do Asaas).
          </small>
        </label>
        <FormFeedback error={state.error} success={state.success && "Plano criado com sucesso!"} />
        <SubmitButton pendingLabel="Criando...">Criar plano</SubmitButton>
      </form>
    </section>
  );
}
