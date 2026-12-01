"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Input, Select } from "@/design-system";

import { createPaymentPlan } from "./actions";
import { MAX_INSTALLMENTS } from "./schema";

export function PaymentPlanForm({ tripId }: { tripId: string }) {
  const action = createPaymentPlan.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <Card padding="lg">
      <h2>Novo plano de pagamento</h2>
      <p>Defina o valor e em até quantas vezes a participante pode parcelar no Pix, boleto ou cartão.</p>
      <form action={formAction} className="payment-plan-form">
        <label>
          Nome do plano
          <Input
            maxLength={100}
            minLength={3}
            name="name"
            placeholder="Ex.: Parcela mensal"
            required
          />
        </label>
        <label>
          Valor (R$)
          <Input
            min="0.01"
            name="amount"
            placeholder="Ex.: 125.50"
            required
            step="0.01"
            type="number"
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
          <Select defaultValue="1" name="maxInstallments">
            {Array.from({ length: MAX_INSTALLMENTS }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>
                {count === 1 ? "À vista" : `Em até ${count}x`}
              </option>
            ))}
          </Select>
        </label>
        <FormFeedback error={state.error} success={state.success && "Plano criado com sucesso!"} />
        <SubmitButton pendingLabel="Criando...">Criar plano</SubmitButton>
      </form>
    </Card>
  );
}
