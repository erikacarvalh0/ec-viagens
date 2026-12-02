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
 * Everything one can do with a charge, behind its row's "Detalhes": the
 * payment link, Asaas recovery and cancellation for admins, and reminders
 * (scheduling one for admins, the monthly day for the person charged).
 */
export function ChargeDialog({ tripId, isAdmin, charge }: {
  tripId: string;
  isAdmin: boolean;
  charge: ChargeDetails;
}) {
  const [open, setOpen] = useState(false);
  const { reminders } = charge;
  const label = isAdmin ? `${charge.memberName} · ${charge.planName}` : charge.planName;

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
          <p className="charge-dialog__status">
            Estado: <Badge tone={charge.status.tone}>{charge.status.label}</Badge>
          </p>

          {charge.paymentUrl && charge.open && (
            <a className="ec-button ec-button--primary ec-button--md ec-link-button" href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">
              {charge.split ? "Pagar a próxima parcela" : "Abrir link de pagamento"}
            </a>
          )}

          {isAdmin && charge.open && (
            <div className="charge-dialog__actions">
              <RecoveryButton tripId={tripId} chargeId={charge.id} linked={charge.linked} />
              {charge.cancellable && <CancelChargeButton tripId={tripId} chargeId={charge.id} />}
            </div>
          )}

          {isAdmin && charge.open && !charge.own && reminders.stopped && (
            <p className="charge-dialog__note">A participante parou os lembretes mensais.</p>
          )}
          {isAdmin && charge.open && !reminders.stopped && !reminders.consented && reminders.withdrawn && (
            <Notice tone="warning" role="status" title="O lembrete agendado foi cancelado">
              A participante retirou a autorização de lembretes por e-mail.
            </Notice>
          )}
          {isAdmin && charge.paymentUrl && charge.open && !reminders.stopped && (
            <ReminderButton tripId={tripId} chargeId={charge.id} consented={reminders.consented} />
          )}

          {charge.own && charge.open && (
            <ChargeReminderSettings
              chargeId={charge.id}
              day={reminders.day}
              stopped={reminders.stopped}
              needsConsent={!reminders.consented}
            />
          )}

          {!charge.open && <p className="charge-dialog__note">Nada a fazer: a cobrança não está em aberto.</p>}

          <div className="ec-dialog__actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>Fechar</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
