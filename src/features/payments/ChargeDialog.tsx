"use client";

import { useState } from "react";

import { Badge, Button, Dialog, Notice } from "@/design-system";
import { ChargeReminderSettings } from "@/features/notifications/ChargeReminderSettings";
import { ReminderButton } from "@/features/notifications/ReminderButton";

import { CancelChargeButton } from "./CancelChargeButton";
import { RecoveryButton } from "./RecoveryButton";
import type { BadgeTone } from "@/design-system";

export type ChargeDetails = {
  id: string;
  planName: string;
  memberName: string;
  amount: string;
  status: { label: string; tone: BadgeTone };
  /** Pending or overdue: the only states with something to do. */
  open: boolean;
  split: boolean;
  /** A link or installments already exist in Asaas. */
  linked: boolean;
  /** A charge nobody bought yet can be cancelled. */
  cancellable: boolean;
  paymentUrl: string | null;
  dueDate: string;
  /** What Asaas billed once the charge was bought: one entry per installment. */
  invoices: Array<{ id: string; label: string; amount: string; status: { label: string; tone: BadgeTone }; url: string | null }>;
  /** The viewer is the person charged. */
  own: boolean;
  reminders: {
    day: number;
    stopped: boolean;
    /** The person charged allows reminder e-mails. */
    consented: boolean;
    /** The latest reminder was cancelled because consent was withdrawn. */
    withdrawn: boolean;
  };
};

/**
 * Everything one can do with a charge, behind its row's "Detalhes": a
 * summary, the payment link and Asaas invoices, Asaas recovery and
 * cancellation for admins, and reminders (scheduling one for admins, the
 * monthly day for the person charged).
 */
export function ChargeDialog({ tripId, isAdmin, charge }: {
  tripId: string;
  isAdmin: boolean;
  charge: ChargeDetails;
}) {
  const [open, setOpen] = useState(false);
  const { reminders } = charge;
  const label = isAdmin ? `${charge.memberName} · ${charge.planName}` : charge.planName;
  const remindersShown = charge.open && ((isAdmin && Boolean(charge.paymentUrl)) || charge.own);

  return (
    <>
      <button type="button" className="ec-link charge-dialog__open" aria-label={`Detalhes da cobrança: ${label}`} onClick={() => setOpen(true)}>
        Detalhes
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={charge.planName}
        description={isAdmin ? `${charge.memberName} · ${charge.amount}` : charge.amount}
      >
        <div className="charge-dialog">
          <dl className="charge-dialog__summary">
            <div><dt>Estado</dt><dd><Badge tone={charge.status.tone}>{charge.status.label}</Badge></dd></div>
            <div><dt>Valor</dt><dd>{charge.amount}</dd></div>
            <div><dt>Vencimento</dt><dd>{charge.dueDate}</dd></div>
            {isAdmin && <div><dt>Participante</dt><dd>{charge.memberName}</dd></div>}
          </dl>

          {charge.paymentUrl && charge.open && (
            <a className="ec-button ec-button--primary ec-button--md ec-link-button charge-dialog__pay" href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">
              {charge.split ? "Pagar a próxima parcela" : "Abrir link de pagamento"}
            </a>
          )}
          {!charge.open && <p className="charge-dialog__note">Nada a fazer: a cobrança não está em aberto.</p>}

          {charge.invoices.length > 0 && (
            <section className="charge-dialog__section" aria-labelledby={`invoices-${charge.id}`}>
              <h3 id={`invoices-${charge.id}`}>Faturas no Asaas</h3>
              <ul className="charge-dialog__invoices">
                {charge.invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <span className="charge-dialog__invoice-label">{invoice.label}</span>
                    <span>{invoice.amount}</span>
                    <Badge tone={invoice.status.tone}>{invoice.status.label}</Badge>
                    {invoice.url
                      ? <a className="ec-link" href={invoice.url} target="_blank" rel="noopener noreferrer">Ver fatura<span className="ec-visually-hidden">: {invoice.label}</span></a>
                      : <span className="charge-dialog__muted">Sem fatura</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isAdmin && charge.open && (
            <section className="charge-dialog__section" aria-labelledby={`asaas-${charge.id}`}>
              <h3 id={`asaas-${charge.id}`}>Cobrança no Asaas</h3>
              {!charge.paymentUrl && (
                <p className="charge-dialog__note">Sem link de pagamento, a participante não recebe lembretes por e-mail. Gere o link para que voltem a sair.</p>
              )}
              <div className="charge-dialog__actions">
                <RecoveryButton tripId={tripId} chargeId={charge.id} linked={charge.linked} variant="secondary" />
                {charge.cancellable && <CancelChargeButton tripId={tripId} chargeId={charge.id} variant="secondary" />}
              </div>
            </section>
          )}

          {remindersShown && (
            <section className="charge-dialog__section" aria-labelledby={`reminders-${charge.id}`}>
              <h3 id={`reminders-${charge.id}`}>Lembretes por e-mail</h3>
              {isAdmin && !charge.own && reminders.stopped && (
                <p className="charge-dialog__note">A participante parou os lembretes mensais.</p>
              )}
              {isAdmin && !reminders.stopped && !reminders.consented && reminders.withdrawn && (
                <Notice tone="warning" role="status" title="O lembrete agendado foi cancelado">
                  A participante retirou a autorização de lembretes por e-mail.
                </Notice>
              )}
              {isAdmin && charge.paymentUrl && !reminders.stopped && (
                <ReminderButton tripId={tripId} chargeId={charge.id} consented={reminders.consented} />
              )}
              {charge.own && (
                <ChargeReminderSettings
                  chargeId={charge.id}
                  day={reminders.day}
                  stopped={reminders.stopped}
                  needsConsent={!reminders.consented}
                />
              )}
            </section>
          )}

          <div className="ec-dialog__actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>Fechar</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
