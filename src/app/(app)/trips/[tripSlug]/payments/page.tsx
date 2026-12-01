import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { Badge, Card, Notice } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { CancelChargeButton } from "@/features/payments/CancelChargeButton";
import { ChargeForm } from "@/features/payments/ChargeForm";
import { DeletePlanButton } from "@/features/payments/DeletePlanButton";
import { ChargeReminderSettings } from "@/features/notifications/ChargeReminderSettings";
import { ReminderButton } from "@/features/notifications/ReminderButton";
import { RecoveryButton } from "@/features/payments/RecoveryButton";
import { PaymentPlanForm } from "@/features/payments/PaymentPlanForm";
import { formatBRL, planInstallments } from "@/features/payments/schema";
import { CHARGE_STATUS_LABELS, CHARGE_STATUS_TONES, chargeProgress } from "@/features/payments/status";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

// Issuing charges for a whole group calls Asaas once per participant.
export const maxDuration = 60;

export default async function TripPaymentsPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;
  const isAdmin = membership.role === "ADMIN";

  const allPlans = await prisma.paymentPlan.findMany({
    where: { tripId },
    orderBy: { name: "asc" },
    include: {
      charges: {
        where: isAdmin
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
          member: { select: { user: { select: { name: true, paymentReminderConsentAt: true } } } },
          installments: {
            select: { id: true, number: true, amountCents: true, status: true, dueAt: true, billingType: true },
            orderBy: { number: "asc" },
          },
        },
      },
    },
  });

  // Participants see only the plans that charge them.
  const plans = isAdmin ? allPlans : allPlans.filter((plan) => plan.charges.length > 0);

  // The latest reminder of each charge, to tell admins when one was cancelled.
  const latestReminders = new Map<string, string>();
  if (isAdmin) {
    const reminders = await prisma.notification.findMany({
      where: {
        kind: "PAYMENT_REMINDER",
        referenceId: { in: plans.flatMap((plan) => plan.charges.map((charge) => charge.id)) },
      },
      orderBy: { scheduledFor: "desc" },
      select: { referenceId: true, status: true },
    });
    for (const reminder of reminders) {
      if (!latestReminders.has(reminder.referenceId)) latestReminders.set(reminder.referenceId, reminder.status);
    }
  }

  // For the reminders of the signed-in participant's own charges.
  const viewer = await prisma.user.findUniqueOrThrow({
    where: { id: membership.userId },
    select: { paymentReminderConsentAt: true },
  });

  const participants = isAdmin
    ? await prisma.tripMember.findMany({
        where: { tripId },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  return (
    <main className="members-page">
      <PageHeading
        title={isAdmin ? "Contas organizadas, viagem mais leve." : "Tudo certo com a sua parte."}
        description={`${membership.trip.name} · ${isAdmin ? "Planos de pagamento e cobranças." : "Suas cobranças nesta viagem."}`}
      />
      <p>Planos de pagamento da viagem</p>

      {isAdmin && (
        <>
          <p><Link href={`/trips/${tripSlug}/payments/report`}>Ver relatório financeiro →</Link></p>
          <p><Link href={`/trips/${tripSlug}/payments/notifications`}>Acompanhar lembretes por e-mail →</Link></p>
        </>
      )}

      {isAdmin && <PaymentPlanForm tripId={tripId} />}

      {isAdmin && (
        <ChargeForm
          tripId={tripId}
          plans={plans.map((plan) => ({
            id: plan.id,
            name: plan.name,
            maxInstallments: planInstallments(plan),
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
            <p className="payment-plan__amount">
              <strong>{formatBRL(plan.amountCents)}</strong> <span className="muted">por participante</span>
            </p>
            <p>
              {plan.dueDay
                ? `Vencimento previsto: dia ${plan.dueDay}`
                : "Vencimento a definir"}
            </p>
            <p>{planInstallments(plan) > 1 ? `Parcelamento em até ${planInstallments(plan)}x` : "Pagamento à vista"}</p>
            {isAdmin && (
              <p>{plan.charges.length} cobranças cadastradas</p>
            )}
            {isAdmin && (
              plan.charges.some((charge) => charge.installments.length > 0 || charge.status === "PAID" || charge.status === "REFUNDED")
                ? <p><small>Planos com pagamentos não podem ser excluídos.</small></p>
                : <DeletePlanButton tripId={tripId} planId={plan.id} planName={plan.name} chargeCount={plan.charges.length} />
            )}
            {plan.charges.map((charge) => {
              const { status } = chargeProgress(charge);
              const open = status === "PENDING" || status === "OVERDUE";
              const split = charge.installments.length > 1;
              const onCard = split && charge.installments.every((installment) => installment.billingType === "CREDIT_CARD");
              return (
                <div key={charge.id}>
                  <p>
                    {isAdmin && `${charge.member.user.name} — `}
                    {formatBRL(charge.amountCents)}{" "}
                    <Badge tone={CHARGE_STATUS_TONES[status]}>{CHARGE_STATUS_LABELS[status]}</Badge>
                    {" vence em "}
                    {charge.dueAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                  </p>
                  {split && (
                    <ul className="charge-installments">
                      {charge.installments.map((installment) => (
                        <li key={installment.id}>
                          Parcela {installment.number}/{charge.installments.length} — {formatBRL(installment.amountCents)}
                          {" "}<Badge tone={CHARGE_STATUS_TONES[installment.status]}>{CHARGE_STATUS_LABELS[installment.status]}</Badge>
                          {" vence em "}
                          {installment.dueAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                        </li>
                      ))}
                    </ul>
                  )}
                  {onCard && (
                    <Notice title="Parcelado no cartão de crédito">
                      <p>
                        O cartão aprova o valor total na compra, então todas as parcelas aparecem pagas.
                        A operadora do cartão cobra uma por mês.
                      </p>
                    </Notice>
                  )}
                  {isAdmin && open && (
                    <RecoveryButton
                      tripId={tripId}
                      chargeId={charge.id}
                      linked={Boolean(charge.asaasPaymentLinkId) || charge.installments.length > 0}
                    />
                  )}
                  {isAdmin && open && !charge.installments.length && (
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
                  {isAdmin && charge.memberId !== membership.id && open && charge.remindersStoppedAt && (
                    <p><small>A participante parou os lembretes mensais.</small></p>
                  )}
                  {isAdmin && open && !charge.remindersStoppedAt &&
                    !charge.member.user.paymentReminderConsentAt && latestReminders.get(charge.id) === "CANCELLED" && (
                    <Notice tone="warning" role="status" title="O lembrete agendado foi cancelado">
                      <p>A participante retirou a autorização de lembretes por e-mail.</p>
                    </Notice>
                  )}
                  {isAdmin && charge.paymentUrl && open && !charge.remindersStoppedAt && (
                    <ReminderButton
                      tripId={tripId}
                      chargeId={charge.id}
                      consented={Boolean(charge.member.user.paymentReminderConsentAt)}
                    />
                  )}
                  {charge.paymentUrl && open && (
                    <a href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">
                      {split ? "Pagar a próxima parcela" : "Abrir link de pagamento"}
                    </a>
                  )}
                </div>
              );
            })}
            {!isAdmin && (
              <p>{plan.charges.filter((charge) => charge.status === "PAID").length} de {plan.charges.length} cobranças pagas</p>
            )}
          </Card>
        ))}
        {!plans.length && (
          <Card padding="md">
            <p>{isAdmin ? "Nenhum plano de pagamento cadastrado ainda." : "Nenhuma cobrança para você nesta viagem ainda."}</p>
          </Card>
        )}
      </section>
    </main>
  );
}
