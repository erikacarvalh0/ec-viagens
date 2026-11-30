import Link from "next/link";

import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/design-system";
import { getTripMemberOrNotFound } from "@/features/members/permissions";
import { ChargeForm } from "@/features/payments/ChargeForm";
import { ReminderButton } from "@/features/notifications/ReminderButton";
import { RecoveryButton } from "@/features/payments/RecoveryButton";
import { PaymentPlanForm } from "@/features/payments/PaymentPlanForm";
import { formatBRL } from "@/features/payments/schema";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripId: string }> };

export default async function TripPaymentsPage({ params }: PageProps) {
  const { tripId } = await params;
  const membership = await getTripMemberOrNotFound(tripId);

  const plans = await prisma.paymentPlan.findMany({
    where: { tripId },
    orderBy: { name: "asc" },
    include: {
      charges: {
        where: membership.role === "ADMIN"
          ? undefined
          : { memberId: membership.id },
        select: { id: true, status: true, amountCents: true, asaasPaymentId: true, paymentUrl: true, dueAt: true, member: { select: { user: { select: { name: true } } } } },
      },
    },
  });

  const participants = membership.role === "ADMIN"
    ? await prisma.tripMember.findMany({
        where: { tripId },
        select: { id: true, user: { select: { name: true, cpf: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  return (
    <main className="members-page">
      <PageHeader backHref="/dashboard" backLabel="Voltar às viagens" eyebrow="FINANCEIRO" title={membership.trip.name} />
      <p>Planos de pagamento da viagem</p>

      {membership.role === "ADMIN" && (
        <>
          <p><Link href={`/trips/${tripId}/payments/report`}>Ver relatório financeiro →</Link></p>
          <p><Link href={`/trips/${tripId}/payments/notifications`}>Acompanhar lembretes do WhatsApp →</Link></p>
        </>
      )}

      {membership.role === "ADMIN" && <PaymentPlanForm tripId={tripId} />}

      {membership.role === "ADMIN" && (
        <ChargeForm
          tripId={tripId}
          plans={plans.map((plan) => ({ id: plan.id, name: plan.name }))}
          members={participants.map((member) => ({
            id: member.id,
            name: member.user.name,
            hasCpf: Boolean(member.user.cpf),
          }))}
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
            {membership.role === "ADMIN" && (
              <p>{plan.charges.length} cobranças cadastradas</p>
            )}
            {plan.charges.map((charge) => (
              <div key={charge.id}>
                <p>
                  {membership.role === "ADMIN" && `${charge.member.user.name} — `}
                  {formatBRL(charge.amountCents)} — {charge.status}
                  {" — "}
                  {charge.dueAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                </p>
                {membership.role === "ADMIN" && !charge.asaasPaymentId && charge.status === "PENDING" && (
                  <RecoveryButton tripId={tripId} chargeId={charge.id} />
                )}
                {membership.role === "ADMIN" && charge.paymentUrl && (charge.status === "PENDING" || charge.status === "OVERDUE") && (
                  <ReminderButton tripId={tripId} chargeId={charge.id} />
                )}
                {charge.paymentUrl && (
                  <a href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">
                    Abrir link de pagamento
                  </a>
                )}
              </div>
            ))}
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
