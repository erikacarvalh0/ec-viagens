"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Select } from "@/design-system";
import type { ActionState } from "@/lib/action-state";

import { setChargeReminderDay, setChargeRemindersStopped } from "./charge-reminders";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

/** The participant's own monthly reminder for one open charge: its day, or stopping it. */
export function ChargeReminderSettings({
  chargeId,
  day,
  stopped,
  needsConsent,
}: {
  chargeId: string;
  day: number;
  stopped: boolean;
  /** Whether the participant still has to allow e-mail reminders to receive this one. */
  needsConsent: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [selectedDay, setSelectedDay] = useState(day);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});

  function run(action: () => Promise<ActionState>, success: string) {
    startTransition(async () => {
      const result = await action();
      setFeedback(result.error ? { error: result.error } : { success });
    });
  }

  if (stopped) {
    return (
      <div className="charge-reminders">
        <p>Você parou os lembretes mensais desta cobrança.</p>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setChargeRemindersStopped(chargeId, false), "Lembretes retomados.")}
        >
          Retomar lembretes
        </Button>
        <FormFeedback compact error={feedback.error} success={feedback.success} />
      </div>
    );
  }

  return (
    <div className="charge-reminders">
      <p>
        Lembrete mensal por e-mail todo dia {day}
        {day > 28 && " (no último dia do mês, quando o mês for mais curto)"}, até a cobrança ser paga.
      </p>
      {needsConsent && (
        <p><small>Para recebê-lo, autorize os lembretes em <Link href="/settings/notifications">Notificações</Link>.</small></p>
      )}
      <div className="charge-reminders__actions">
        <label>
          Dia do lembrete
          <Select value={selectedDay} onChange={(event) => setSelectedDay(Number(event.target.value))}>
            {DAYS.map((option) => <option key={option} value={option}>Dia {option}</option>)}
          </Select>
        </label>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending || selectedDay === day}
          onClick={() => run(() => setChargeReminderDay(chargeId, selectedDay), `Lembrete mudado para o dia ${selectedDay}.`)}
        >
          Mudar dia
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setChargeRemindersStopped(chargeId, true), "Lembretes parados.")}
        >
          Parar lembretes
        </Button>
      </div>
      <FormFeedback compact error={feedback.error} success={feedback.success} />
    </div>
  );
}
