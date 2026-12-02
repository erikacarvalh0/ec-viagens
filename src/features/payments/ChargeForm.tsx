"use client";

import { startTransition, useActionState, useRef, useState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Button, Checkbox, Input, Select } from "@/design-system";

import { issueCharges, type IssueChargesState } from "./charges";

type PlanOption = {
  id: string;
  name: string;
  maxInstallments: number;
  /** Participants with an open or paid charge in this plan, flagged to avoid charging twice by accident. */
  chargedMemberIds: string[];
};

export function ChargeForm({
  tripId,
  plans,
  members,
}: {
  tripId: string;
  plans: PlanOption[];
  members: Array<{ id: string; name: string }>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [planId, setPlanId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, formAction] = useActionState(
    async (previous: IssueChargesState, formData: FormData) => {
      const result = await issueCharges(tripId, previous, formData);
      // Cleared only when every link was generated; otherwise the same
      // choices can be sent again to retry the failed links.
      if (result.success && !result.error) {
        formRef.current?.reset();
        setPlanId("");
        setSelected(new Set());
      }
      return result;
    },
    { error: "" },
  );
  const charged = new Set(plans.find((plan) => plan.id === planId)?.chargedMemberIds ?? []);

  function toggle(memberId: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(memberId);
      else next.delete(memberId);
      return next;
    });
  }

  return (
    <section className="ec-panel payments-form">
      <h2>Emitir cobranças</h2>
      <p className="payments-form__intro">
        Gere um link individual no Asaas para cada participante selecionada. Ela
        escolhe Pix, boleto ou cartão e em quantas vezes pagar, até o limite do plano.
      </p>
      <form
        ref={formRef}
        className="payment-plan-form"
        // React resets a form after its action, even a failed one; submitting
        // in a transition keeps the plan, participants and date for a retry.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
      >
        <label>
          Plano de pagamento
          <Select name="planId" required value={planId} onChange={(event) => setPlanId(event.target.value)}>
            <option value="">Selecione o plano</option>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.maxInstallments > 1 ? `${plan.name} (até ${plan.maxInstallments}x)` : plan.name}
              </option>
            ))}
          </Select>
        </label>
        <fieldset className="charge-members">
          <legend>Participantes</legend>
          <div className="charge-members__actions">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSelected(new Set(members.map((member) => member.id)))}
            >
              Selecionar todas
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Limpar seleção
            </Button>
          </div>
          {members.map((member) => (
            <Checkbox
              key={member.id}
              name="memberId"
              value={member.id}
              checked={selected.has(member.id)}
              onChange={(event) => toggle(member.id, event.target.checked)}
            >
              {member.name}
              {charged.has(member.id) && <small>já tem cobrança neste plano</small>}
            </Checkbox>
          ))}
        </fieldset>
        <label>
          Data de vencimento
          <Input name="dueAt" required type="date" />
        </label>
        <FormFeedback
          error={state.error}
          success={Boolean(state.issued) && (state.issued === 1 ? "1 cobrança emitida." : `${state.issued} cobranças emitidas.`)}
        />
        <SubmitButton disabled={!plans.length || !selected.size} pendingLabel="Emitindo...">
          {selected.size > 1 ? `Gerar ${selected.size} cobranças no Asaas` : "Gerar cobrança no Asaas"}
        </SubmitButton>
      </form>
    </section>
  );
}
