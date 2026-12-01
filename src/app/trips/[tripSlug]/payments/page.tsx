import Link from "next/link";

import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { CancelChargeButton } from "@/features/payments/CancelChargeButton";
import { ChargeForm } from "@/features/payments/ChargeForm";
import { DeletePlanButton } from "@/features/payments/DeletePlanButton";
import { ChargeReminderSettings } from "@/features/notifications/ChargeReminderSettings";
import { ReminderButton } from "@/features/notifications/ReminderButton";
import { RecoveryButton } from "@/features/payments/RecoveryButton";
import { PaymentPlanForm } from "@/features/payments/PaymentPlanForm";
import { formatBRL } from "@/features/payments/schema";
import { CHARGE_STATUS_LABELS, chargeProgress } from "@/features/payments/status";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

// Issuing charges for a whole group calls Asaas once per participant.
export const maxDuration = 60;

export default async function TripPaymentsPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;

  const plans = await prisma.paymentPlan.findMany({
    where: { tripId },
    orderBy: { name: "asc" },
    include: {
      charges: {
        where: membership.role === "ADMIN"
          ? undefined
          : { memberId: membership.id },
        select: {
          id: true,
          memberId: true,
          status: true,
          amountCents: true,
          asaasPaymentLinkId: true,
          paymentUrl: true,
          dueAt: true,
          reminderDay: true,
          remindersStoppedAt: true,
          member: { select: { user: { select: { name: true } } } },
          installments: {
            select: { id: true, number: true, amountCents: true, status: true, dueAt: true },
            orderBy: { number: "asc" },
          },
        },
      },
    },
  });

  // For the reminders of the signed-in participant's own charges.
  const viewer = await prisma.user.findUniqueOrThrow({
    where: { id: membership.userId },
    select: { paymentReminderConsentAt: true },
  });

  const participants = membership.role === "ADMIN"
    ? await prisma.tripMember.findMany({
        where: { tripId },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  return (
    <main className="members-page">
      <PageHeader backHref="/dashboard" backLabel="Voltar às viagens" eyebrow="FINANCEIRO" title={membership.trip.name} />
      <p>Planos de pagamento da viagem</p>

      {membership.role === "ADMIN" && (
        <>
          <p><Link href={`/trips/${tripSlug}/payments/report`}>Ver relatório financeiro →</Link></p>
          <p><Link href={`/trips/${tripSlug}/payments/notifications`}>Acompanhar lembretes por e-mail →</Link></p>
        </>
      )}

      {membership.role === "ADMIN" && <PaymentPlanForm tripId={tripId} />}

      {membership.role === "ADMIN" && (
        <ChargeForm
          tripId={tripId}
          plans={plans.map((plan) => ({
            id: plan.id,
            name: plan.name,
            maxInstallments: plan.maxInstallments,
            chargedMemberIds: plan.charges
              .filter((charge) => charge.status !== "CANCELLED" && charge.status !== "REFUNDED")
              .map((charge) => charge.memberId),
          }))}
          members={participants.map((member) => ({ id: member.id, name: member.user.name }))}
        />
      )}

      <section className="payment-plans">
        {plans.map((plan) => (
          <Card key={plan.id} padding="lg">
            <h2>{plan.name}</h2>
            <strong>{formatBRL(plan.amountCents)}</strong>
            <p>
              {plan.dueDay
                ? `Vencimento previsto: dia ${plan.dueDay}`
                : "Vencimento a definir"}
            </p>
            <p>{plan.maxInstallments > 1 ? `Parcelamento em até ${plan.maxInstallments}x` : "Pagamento à vista"}</p>
            {membership.role === "ADMIN" && (
              <p>{plan.charges.length} cobranças cadastradas</p>
            )}
            {membership.role === "ADMIN" && (
              plan.charges.some((charge) => charge.installments.length > 0 || charge.status === "PAID" || charge.status === "REFUNDED")
                ? <p><small>Planos com pagamentos não podem ser excluídos.</small></p>
                : <DeletePlanButton tripId={tripId} planId={plan.id} planName={plan.name} chargeCount={plan.charges.length} />
            )}
            {plan.charges.map((charge) => {
              const { status } = chargeProgress(charge);
              const open = status === "PENDING" || status === "OVERDUE";
              const split = charge.installments.length > 1;
              return (
                <div key={charge.id}>
                  <p>
                    {membership.role === "ADMIN" && `${charge.member.user.name} — `}
                    {formatBRL(charge.amountCents)} — {CHARGE_STATUS_LABELS[status]}
                    {" — vence em "}
                    {charge.dueAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                  </p>
                  {split && (
                    <ul className="charge-installments">
                      {charge.installments.map((installment) => (
                        <li key={installment.id}>
                          Parcela {installment.number}/{charge.installments.length} — {formatBRL(installment.amountCents)}
                          {" — "}{CHARGE_STATUS_LABELS[installment.status]} — vence em{" "}
                          {installment.dueAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                        </li>
                      ))}
                    </ul>
                  )}
                  {membership.role === "ADMIN" && open && (
                    <RecoveryButton
                      tripId={tripId}
                      chargeId={charge.id}
                      linked={Boolean(charge.asaasPaymentLinkId) || charge.installments.length > 0}
                    />
                  )}
                  {membership.role === "ADMIN" && open && !charge.installments.length && (
                    <CancelChargeButton tripId={tripId} chargeId={charge.id} />
                  )}
                  {charge.memberId === membership.id && open && (
                    <ChargeReminderSettings
                      chargeId={charge.id}
                      day={charge.reminderDay}
                      stopped={Boolean(charge.remindersStoppedAt)}
                      needsConsent={!viewer.paymentReminderConsentAt}
                    />
                  )}
                  {membership.role === "ADMIN" && charge.memberId !== membership.id && open && charge.remindersStoppedAt && (
                    <p><small>A participante parou os lembretes mensais.</small></p>
                  )}
                  {membership.role === "ADMIN" && charge.paymentUrl && open && !charge.remindersStoppedAt && (
                    <ReminderButton tripId={tripId} chargeId={charge.id} />
                  )}
                  {charge.paymentUrl && open && (
                    <a href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">
                      {split ? "Pagar a próxima parcela" : "Abrir link de pagamento"}
                    </a>
                  )}
                </div>
              );
            })}
            {membership.role !== "ADMIN" && (
              <p>
                {plan.charges.length
                  ? `${plan.charges.filter((charge) => charge.status === "PAID").length} de ${plan.charges.length} cobranças pagas`
                  : "Nenhuma cobrança atribuída a você."}
              </p>
            )}
          </Card>
        ))}
        {!plans.length && (
          <Card padding="md">
            <p>Nenhum plano de pagamento cadastrado ainda.</p>
          </Card>
        )}
      </section>
    </main>
  );
}
