"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Input, Select } from "@/design-system";

import { issueCharge } from "./charges";

export function ChargeForm({
  tripId,
  plans,
  members,
}: {
  tripId: string;
  plans: Array<{ id: string; name: string }>;
  members: Array<{ id: string; name: string; hasCpf: boolean }>;
}) {
  const action = issueCharge.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <Card padding="lg">
      <h2>Emitir cobrança</h2>
      <p>Gere um link individual de pagamento no Asaas. A participante precisa ter informado o CPF em Meu perfil.</p>
      <form action={formAction} className="payment-plan-form">
        <label>
          Plano de pagamento
          <Select name="planId" required defaultValue="">
            <option value="">Selecione o plano</option>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>{plan.name}</option>
            ))}
          </Select>
        </label>
        <label>
          Participante
          <Select name="memberId" required defaultValue="">
            <option value="">Selecione a participante</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.hasCpf ? member.name : `${member.name} (CPF pendente)`}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Data de vencimento
          <Input name="dueAt" required type="date" />
        </label>
        <FormFeedback error={state.error} success={state.success && "Cobrança emitida com sucesso!"} />
        <SubmitButton disabled={!plans.length || !members.length} pendingLabel="Emitindo...">
          Gerar cobrança no Asaas
        </SubmitButton>
      </form>
    </Card>
  );
}
